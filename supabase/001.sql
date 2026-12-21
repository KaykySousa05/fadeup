begin;
create extension if not exists btree_gist;
create table public.shops (
 id text primary key check(id ~ '^[a-z0-9-]+$'),
 name text not null, owner_id uuid not null references auth.users,
 staff text[] not null, active boolean not null default true
);
create table public.masters (uid uuid primary key references auth.users);
create table public.bookings (
 id uuid primary key default gen_random_uuid(),
 shop text not null references public.shops,
 barber text not null, service text not null, price int not null,
 day date not null, start_min int not null, duration int not null,
 customer text not null, phone text not null,
 status text not null default 'Confirmado' check(status in ('Confirmado','Cancelado','Concluído')),
 exclude using gist (shop with =, barber with =, day with =,
 int4range(start_min,start_min+duration) with &&) where (status <> 'Cancelado')
);
alter table public.shops enable row level security;
alter table public.masters enable row level security;
alter table public.bookings enable row level security;
revoke all on public.shops,public.masters,public.bookings from public,anon,authenticated;
grant select(id,name,staff,active) on public.shops to anon,authenticated;
grant select on public.masters,public.bookings to authenticated;
grant update(status) on public.bookings to authenticated;
grant update(active) on public.shops to authenticated;
create policy self on public.masters for select to authenticated using(uid=auth.uid());
create policy directory on public.shops for select using(active);
create policy management on public.shops for select to authenticated using(owner_id=auth.uid() or exists(select from public.masters));
create policy toggle on public.shops for update to authenticated using(exists(select from public.masters));
create function public.owns(sid text) returns boolean language sql security definer set search_path='' as $$ select exists(select from public.shops where id=sid and owner_id=auth.uid()) $$;
create policy own on public.bookings for select to authenticated using(public.owns(shop));
create policy finish on public.bookings for update to authenticated using(status='Confirmado' and public.owns(shop)) with check(status in ('Cancelado','Concluído') and public.owns(shop));

create function public.busy(p_shop text,p_day date,p_barber text)
returns table(start_min int,duration int) language sql security definer set search_path='' as $$
 select b.start_min,b.duration from public.bookings b join public.shops s on s.id=b.shop
 where s.active and b.shop=p_shop and b.day=p_day and b.barber=p_barber and b.status<>'Cancelado'
 and p_day between (now() at time zone 'America/Fortaleza')::date and (now() at time zone 'America/Fortaleza')::date+13
$$;
create function public.reserve(p_shop text,p_day date,p_barber text,p_service text,p_start int,p_customer text,p_phone text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 d int; cost int; result uuid; local_now timestamp:=now() at time zone 'America/Fortaleza';
begin
 select minutes,amount into d,cost from (values ('Corte',30,45),('Barba',30,30),('Corte + barba',60,70)) as catalog(label,minutes,amount) where label=p_service;
 perform 1 from public.shops where id=p_shop and active and p_barber=any(staff) for share;
 if not found or d is null or p_start%30<>0 or p_start<540 or p_start+d>1080
 or p_day+p_start*interval '1 minute'<=local_now or p_day>local_now::date+13
 or length(trim(p_customer)) not between 2 and 80 or p_phone !~ '^[0-9]{10,11}$'
 then raise exception 'Dados inválidos'; end if;
 insert into public.bookings(shop,barber,day,start_min,duration,service,price,customer,phone)
 values(p_shop,p_barber,p_day,p_start,d,p_service,cost,trim(p_customer),p_phone) returning id into result;
 return result;
end $$;
revoke execute on function public.busy(text,date,text),public.reserve(text,date,text,text,int,text,text) from public;
grant execute on function public.busy(text,date,text),public.reserve(text,date,text,text,int,text,text) to anon,authenticated;
commit;
