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
console.log("OK");
await pg.close();
