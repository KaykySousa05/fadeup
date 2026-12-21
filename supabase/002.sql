-- FadeUp 2.0. Executar uma vez sobre a versão 1.0, antes de publicar o novo src.
begin;
alter table public.shops add column settings jsonb not null default
'{"services":[{"service":"Corte","duration":30,"price":45},{"service":"Barba","duration":30,"price":30},{"service":"Corte + barba","duration":60,"price":70}],"days":[0,1,2,3,4,5,6],"opens":540,"closes":1080,"photos":{},"logo":"","address":""}';
grant select(settings) on public.shops to anon,authenticated;
alter table public.bookings alter column price type numeric(10,2);
alter table public.bookings add column commission numeric(10,2) not null default 0;
create table public.rates(
 shop text primary key references public.shops, percentages jsonb not null default '{}'
);
create table public.plans(
 shop text primary key references public.shops, plan text not null check(plan in ('Teste','Mensal','Isento')),
 fee numeric(10,2) not null check(fee>=0 and fee<1000000), due date
);
alter table public.rates enable row level security;
alter table public.plans enable row level security;
revoke all on public.rates,public.plans from public,anon,authenticated;
grant select on public.rates to authenticated;
grant select,insert,update on public.plans to authenticated;
create policy owner_rates on public.rates for select to authenticated using(public.owns(shop));
create policy master_plans on public.plans for all to authenticated
using(exists(select from public.masters where uid=auth.uid()))
with check(exists(select from public.masters where uid=auth.uid()));

create function public.my_shops() returns setof text language sql stable security definer set search_path='' as $$
 select id from public.shops where owner_id=auth.uid()
$$;
create function public.new_shop(slug text,title text,email_address text,team text[])
returns void language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if not exists(select from public.masters where uid=auth.uid()) then raise exception 'Acesso restrito'; end if;
 select id into target from auth.users where lower(email)=lower(trim(email_address)) and email_confirmed_at is not null;
 if target is null then raise exception 'Confirme o e-mail no Supabase Auth'; end if;
 if length(slug) not between 2 and 48 or length(trim(title)) not between 2 and 64
 or coalesce(cardinality(team),0) not between 1 and 30
 or (select count(distinct lower(trim(n))) from unnest(team) n)<>cardinality(team)
 or exists(select from unnest(team) n where length(trim(n)) not between 1 and 48 or n<>trim(n))
 then raise exception 'Confira a unidade e os profissionais'; end if;
 insert into public.shops(id,name,owner_id,staff,active) values(slug,trim(title),target,team,false);
 insert into public.plans values(slug,'Teste',0,(now() at time zone 'America/Fortaleza')::date+14);
end $$;

create function public.configure_shop(sid text,title text,team text[],cfg jsonb,rates_map jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare x jsonb; op int:=(cfg->>'opens')::int; cl int:=(cfg->>'closes')::int; names text[]:='{}'; n text;
begin
 perform 1 from public.shops where id=sid and owner_id=auth.uid() for update;
 if not found then raise exception 'Acesso restrito'; end if;
 if title is null or length(trim(title)) not between 2 and 64 or coalesce(cardinality(team),0) not between 1 and 30
 or (select count(distinct lower(trim(t))) from unnest(team) t)<>cardinality(team)
 or cfg is null or not(cfg ?& array['days','opens','closes','photos','services','logo','address'])
 or length(cfg::text)>30000 or jsonb_typeof(cfg->'photos') is distinct from 'object'
 or jsonb_typeof(rates_map) is distinct from 'object' or length(rates_map::text)>5000
 or coalesce(jsonb_array_length(cfg->'days'),0) not between 1 and 7
 or not (cfg->'days' <@ '[0,1,2,3,4,5,6]'::jsonb)
 or op is null or cl is null or op<30 or cl>1440 or cl<=op or op%30<>0 or cl%30<>0
 or coalesce(jsonb_array_length(cfg->'services'),0) not between 1 and 40
 or coalesce(cfg->>'logo','') !~ '^(https://.+)?$'
 or jsonb_typeof(cfg->'address') is distinct from 'string' or length(cfg->>'address')>160
 then raise exception 'Configuração inválida'; end if;
 foreach n in array team loop
 if n<>trim(n) or length(n) not between 1 and 48 or coalesce((rates_map->>n)::numeric,0) not between 0 and 100
 or coalesce(cfg->'photos'->>n,'') !~ '^(https://.+)?$'
 then raise exception 'Revise os profissionais'; end if;
 end loop;
 for x in select value from jsonb_array_elements(cfg->'services') loop
 n:=trim(x->>'service');
 if jsonb_typeof(x->'service') is distinct from 'string' or length(n) not between 1 and 60 or n<>x->>'service' or lower(n)=any(names)
 or jsonb_typeof(x->'price') is distinct from 'number' or (x->>'price')::numeric not between 0 and 99999
 or round((x->>'price')::numeric,2)<>(x->>'price')::numeric
 or jsonb_typeof(x->'duration') is distinct from 'number' or (x->>'duration')::int not between 30 and cl-op or (x->>'duration')::int%30<>0
 then raise exception 'Revise o catálogo'; end if;
 names:=array_append(names,lower(n));
 end loop;
 if exists(select from public.bookings where shop=sid and status='Confirmado'
 and day+start_min*interval '1 minute'>now() at time zone 'America/Fortaleza'
 and (not(barber=any(team)) or not(cfg->'days' @> jsonb_build_array(extract(dow from day)::int)) or start_min<op or start_min+duration>cl))
 then raise exception 'Há reservas futuras incompatíveis'; end if;
 update public.shops set name=trim(title),staff=team,settings=cfg where id=sid;
 insert into public.rates values(sid,rates_map) on conflict(shop) do update set percentages=excluded.percentages;
end $$;
revoke all on function public.my_shops(),public.new_shop(text,text,text,text[]),public.configure_shop(text,text,text[],jsonb,jsonb) from public,anon;
grant execute on function public.my_shops(),public.new_shop(text,text,text,text[]),public.configure_shop(text,text,text[],jsonb,jsonb) to authenticated;

create or replace function public.reserve(p_shop text,p_day date,p_barber text,p_service text,p_start int,p_customer text,p_phone text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 cfg jsonb; d int; cost numeric; pct numeric; result uuid; local_now timestamp:=now() at time zone 'America/Fortaleza';
begin
 select settings into cfg from public.shops where id=p_shop and active and p_barber=any(staff) for share;
 if not found then raise exception 'Indisponível'; end if;
 select (value->>'duration')::int,(value->>'price')::numeric into d,cost from jsonb_array_elements(cfg->'services') where value->>'service'=p_service;
 if d is null or p_start%30<>0 or p_start<(cfg->>'opens')::int or p_start+d>(cfg->>'closes')::int
 or not(cfg->'days' @> jsonb_build_array(extract(dow from p_day)::int))
 or p_day+p_start*interval '1 minute'<=local_now or p_day>local_now::date+13
 or length(trim(p_customer)) not between 2 and 80 or p_phone !~ '^[0-9]{10,11}$'
 then raise exception 'Dados inválidos'; end if;
 select (percentages->>p_barber)::numeric into pct from public.rates where shop=p_shop;
 insert into public.bookings(shop,barber,day,start_min,duration,service,price,customer,phone,commission)
 values(p_shop,p_barber,p_day,p_start,d,p_service,cost,trim(p_customer),p_phone,round(cost*coalesce(pct,0)/100,2)) returning id into result;
 return result;
end $$;
create table public.receipts(
 shop text references public.shops not null, due date not null, paid date not null, amount numeric(10,2) not null check(amount>0),primary key(shop,due)
);
alter table public.receipts enable row level security;
revoke all on public.receipts from public,anon,authenticated;
grant select on public.receipts to authenticated;
create policy master_read on public.receipts for select to authenticated using(exists(select from public.masters where uid=auth.uid()));
create function public.receive_fee(sid text,expected_due date,expected_amount numeric,next_due date)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.masters where uid=auth.uid()) or next_due is null or next_due<=expected_due then raise exception 'Confira o vencimento'; end if;
 update public.plans set due=next_due where shop=sid and plan='Mensal' and due=expected_due and fee=expected_amount;
 if not found then raise exception 'Atualize o plano'; end if;
 insert into public.receipts(shop,due,paid,amount) values(sid,expected_due,(now() at time zone 'America/Fortaleza')::date,expected_amount);
end $$;
revoke all on function public.receive_fee(text,date,numeric,date) from public,anon;
grant execute on function public.receive_fee(text,date,numeric,date) to authenticated;

-- Pedido com valores conferidos sob bloqueio da configuração da unidade.
create function public.reserve_v2(p_shop text,p_day date,p_barber text,p_service text,p_start int,p_customer text,p_phone text,expected_price numeric,expected_duration int)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.shops where id=p_shop and active and exists(
 select from jsonb_array_elements(settings->'services') as v where v->>'service'=p_service
 and (v->>'price')::numeric=expected_price and (v->>'duration')::int=expected_duration
 ) for share;
 if not found then raise exception 'Catálogo alterado'; end if;
 return public.reserve(p_shop,p_day,p_barber,p_service,p_start,p_customer,p_phone);
end $$;
revoke all on function public.reserve_v2(text,date,text,text,int,text,text,numeric,int) from public;
grant execute on function public.reserve_v2(text,date,text,text,int,text,text,numeric,int) to anon,authenticated;
notify pgrst,'reload schema';
commit;
