import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite({ extensions: { btree_gist } });
const sql = (q) => pg.exec(q);
const id = "00000000-0000-4000-8000-000000000001",
  other = id.replace(/1$/, "2");
await sql(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon,authenticated;
create table auth.users(id uuid primary key);insert into auth.users values ('${id}'),('${other}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;`);
await sql(readFileSync("supabase/001.sql", "utf8"));
await sql(
  `insert into shops(id,name,owner_id,staff) values ('a','A','${id}',array['Bob']),('b','B','${other}',array['Bob']);insert into masters values ('${other}');set role anon;`,
);
const book = (shop = "a", m = 540) =>
  sql(
    `select reserve('${shop}',current_date+1,'Bob','Corte + barba',${m},'Teste','11999999999')`,
  );
await book();
await assert.rejects(book("a", 570), { code: "23P01" });
await assert.rejects(book("a", 1050));
await assert.rejects(sql("select * from bookings"));
await book("b");
await sql(`set role authenticated;set test.uid='${id}'`);
const count = async (q) => (await pg.query(q)).rows.length;
assert.equal(await count("select * from bookings"), 1);
assert.equal(await count("update shops set active=false returning id"), 0);
assert.equal(
  await count("update bookings set status='Cancelado' returning id"),
  1,
);
await book("a", 570);
await sql(`set test.uid='${other}'`);
assert.equal(await count("select * from bookings"), 1);
assert.equal(
  await count("update shops set active=false where id='a' returning id"),
  1,
);
await assert.rejects(book("a", 720));
await sql(
  `reset role;alter table auth.users add column email text,add column email_confirmed_at timestamp default now();update auth.users set email='test@example.org' where id='${id}'`,
);
await sql(readFileSync("supabase/002.sql", "utf8"));
assert.equal(await count("select * from bookings"), 3);
await sql(
  `set role authenticated;select new_shop('unit','Unidade','test@example.org',array['Bob']);update shops set active=true where id='unit';set test.uid='${id}'`,
);
await assert.rejects(
  sql("select new_shop('evil','Unidade','test@example.org',array['Bob'])"),
);
assert.equal(await count("select * from plans"), 0);
const cfg = (shop, opens = 600) =>
  sql(
    `select configure_shop('${shop}','Unidade',array['Bob'],jsonb_set(settings,'{opens}','${opens}'), '{"Bob":30}') from shops where id='${shop}'`,
  );
await assert.rejects(cfg("b"));
await cfg("unit");
await sql("set role anon");
await assert.rejects(sql("select * from rates"));
await assert.rejects(book("unit", 540));
await book("unit", 600);
await assert.rejects(book("unit", 630), { code: "23P01" });
await sql("set role authenticated");
await assert.rejects(cfg("unit", 660));
assert.equal(
  await count("select * from bookings where shop='unit' and commission=21"),
  1,
);
assert.equal(
  await count("select * from bookings where shop='a' and commission=0"),
  2,
);
console.log("OK: migração, permissões, reservas, horários e comissões");
const receive = "select receive_fee('unit',current_date,89,current_date+30)";
await assert.rejects(sql(receive));
await sql(
  `set test.uid='${other}';update plans set plan='Mensal',fee=89,due=current_date where shop='unit'`,
);
await sql(receive);
await assert.rejects(sql(receive));
assert.equal(await count("select * from receipts"), 1);
await sql("set role anon");
const ask = (price) =>
  sql(
    `select reserve_v2('unit',current_date+1,'Bob','Corte',750,'Teste','11999999999',${price},30)`,
  );
await assert.rejects(ask(40));
await ask(45);
await assert.rejects(sql("select * from receipts"));
console.log("OK: mensalidade, duplicidade e controle de preço");
await pg.close();
