import { createClient } from "@supabase/supabase-js";
const env = import.meta.env;
export const demo =
  env.MODE === "demo" ||
  (env.DEV && !env.VITE_SUPABASE_URL && !env.VITE_SUPABASE_PUBLISHABLE_KEY);
export const db =
  !demo && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
    : null;
export type Shop = {
  id: string;
  name: string;
  staff: string[];
  active: boolean;
  settings: Settings;
};
export type Slot = { start_min: number; duration: number };
export type Booking = Slot & {
  shop: string;
  day: string;
  barber: string;
  customer: string;
  phone: string;
  id: string;
  price: number;
  commission?: number;
  service: string;
  status: string;
};
export const services = [
  { service: "Corte", duration: 30, price: 45 },
  { service: "Barba", duration: 30, price: 30 },
  { service: "Corte + barba", duration: 60, price: 70 },
];
export const date = (n = 0) =>
  new Date(Date.now() - 10800000 + n * 86400000).toISOString().slice(0, 10);
export const format = (
  day: string,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "long" },
) => new Date(day + "T12:00").toLocaleDateString("pt-BR", options);
export const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
export const future = (day: string, m: number) =>
  Date.parse(day + "T" + time(m) + ":00-03:00") > Date.now();
export const free = (slots: Slot[], m: number, d: number) =>
  slots.every((x) => m + d <= x.start_min || m >= x.start_min + x.duration);
export type Settings = {
  days: number[];
  opens: number;
  closes: number;
  logo: string;
  address: string;
  photos: Record<string, string>;
  services: typeof services;
};
const defaults: Settings = {
  days: [0, 1, 2, 3, 4, 5, 6],
  opens: 540,
  closes: 1080,
  logo: "",
  address: "",
  photos: {},
  services,
};
const examples: Shop[] = [
  {
    id: "central",
    name: "Barbearia Central",
    staff: ["Lucas", "André"],
    active: true,
    settings: defaults,
  },
  {
    id: "norte",
    name: "Estúdio Norte",
    staff: ["Pedro", "Igor"],
    active: true,
    settings: defaults,
  },
];
function local<T>(key: string, fallback: T): T {
  return (
    JSON.parse(localStorage.getItem("fadeup2-" + key) ?? "null") ?? fallback
  );
}
const save = (key: string, value: unknown) =>
  localStorage.setItem("fadeup2-" + key, JSON.stringify(value));
const records = () => local<Booking[]>("agenda", []);
export async function shops(): Promise<Shop[]> {
  if (demo) return local("shops", examples);
  return (
    await db!
      .from("shops")
      .select("id,name,staff,active,settings")
      .order("name")
      .throwOnError()
  ).data!;
}
export async function toggle(s: Shop) {
  if (demo)
    return save(
      "shops",
      (await shops()).map((x) =>
        x.id === s.id ? { ...s, active: !s.active } : x,
      ),
    );
  await db!
    .from("shops")
    .update({ active: !s.active })
    .eq("id", s.id)
    .select("id")
    .single()
    .throwOnError();
}
export async function agenda(shop: string, day: string): Promise<Booking[]> {
  if (demo) return records().filter((x) => x.shop === shop && x.day === day);
  return (
    await db!
      .from("bookings")
      .select("*")
      .eq("shop", shop)
      .eq("day", day)
      .throwOnError()
  ).data!;
}
export async function busy(
  shop: string,
  day: string,
  barber: string,
): Promise<Slot[]> {
  if (demo)
    return (await agenda(shop, day)).filter(
      (x) => x.barber === barber && x.status !== "Cancelado",
    );
  return (
    await db!
      .rpc("busy", { p_shop: shop, p_day: day, p_barber: barber })
      .throwOnError()
  ).data;
}
export async function reserve(b: Booking) {
  if (demo) {
    if (
      !future(b.day, b.start_min) ||
      !(await shops()).some((s) => s.active && s.id === b.shop) ||
      !free(await busy(b.shop, b.day, b.barber), b.start_min, b.duration)
    )
      throw Error();
    b.commission =
      Math.round(b.price * ((await rates(b.shop))[b.barber] || 0)) / 100;
    return save("agenda", [...records(), b]);
  }
  await db!
    .rpc("reserve_v2", {
      expected_price: b.price,
      expected_duration: b.duration,
      p_shop: b.shop,
      p_barber: b.barber,
      p_day: b.day,
      p_start: b.start_min,
      p_service: b.service,
      p_customer: b.customer,
      p_phone: b.phone,
    })
    .throwOnError();
}
export async function update(id: string, status: string) {
  if (demo)
    return save(
      "agenda",
      records().map((x) => (x.id === id ? { ...x, status } : x)),
    );
  await db!
    .from("bookings")
    .update({ status })
    .eq("id", id)
    .select("id")
    .single()
    .throwOnError();
}
export const money = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export type Plan = {
  shop: string;
  plan: string;
  fee: number;
  due: string | null;
};
export async function plans(): Promise<Plan[]> {
  if (demo)
    return local("plans", [
      { shop: "central", plan: "Mensal", fee: 89, due: date(7) },
      { shop: "norte", plan: "Teste", fee: 0, due: date(2) },
    ]);
  return (await db!.from("plans").select("*").throwOnError()).data!;
}
export async function setPlan(p: Plan) {
  if (demo)
    return save("plans", [
      ...(await plans()).filter((x) => x.shop !== p.shop),
      p,
    ]);
  await db!.from("plans").upsert(p).throwOnError();
}
export async function createShop(
  slug: string,
  title: string,
  email_address: string,
  team: string[],
) {
  if (demo) {
    const list = await shops();
    if (list.some((s) => s.id === slug)) throw Error("Este link já existe.");
    save("shops", [
      ...list,
      { id: slug, name: title, active: false, staff: team, settings: defaults },
    ]);
    return setPlan({ shop: slug, plan: "Teste", fee: 0, due: date(14) });
  }
  await db!
    .rpc("new_shop", { slug, title, email_address, team })
    .throwOnError();
}
export async function rates(shop: string): Promise<Record<string, number>> {
  if (demo) return local("rates" + shop, {});
  return (
    (
      await db!
        .from("rates")
        .select("percentages")
        .eq("shop", shop)
        .maybeSingle()
        .throwOnError()
    ).data?.percentages ?? {}
  );
}
export async function configure(s: Shop, rates_map: Record<string, number>) {
  if (demo) {
    if (
      records().some(
        (b) =>
          b.shop === s.id &&
          b.status === "Confirmado" &&
          future(b.day, b.start_min) &&
          (!s.staff.includes(b.barber) ||
            !isOpen(s, b.day) ||
            b.start_min < s.settings.opens ||
            b.start_min + b.duration > s.settings.closes),
      )
    )
      throw Error("Há reservas futuras incompatíveis.");
    save(
      "shops",
      (await shops()).map((x) => (x.id === s.id ? s : x)),
    );
    return save("rates" + s.id, rates_map);
  }
  await db!
    .rpc("configure_shop", {
      sid: s.id,
      title: s.name,
      team: s.staff,
      cfg: s.settings,
      rates_map,
    })
    .throwOnError();
}
export const isOpen = (s: Shop, d: string) =>
  s.settings.days.includes(new Date(d + "T12:00").getDay());
export async function range(
  shop: string,
  from: string,
  to: string,
): Promise<Booking[]> {
  if (demo)
    return records().filter(
      (b) => b.shop === shop && b.day >= from && b.day <= to,
    );
  const out: Booking[] = [];
  for (;;) {
    const rows = (
      await db!
        .from("bookings")
        .select("*")
        .eq("shop", shop)
        .gte("day", from)
        .lte("day", to)
        .order("id")
        .range(out.length, out.length + 499)
        .throwOnError()
    ).data!;
    out.push(...rows);
    if (rows.length < 500) return out;
  }
}
export type Receipt = {
  shop: string;
  due: string;
  paid: string;
  amount: number;
};
export async function receipts(): Promise<Receipt[]> {
  if (demo) return local("receipts", []);
  const data: Receipt[] = [];
  for (;;) {
    const r = (
      await db!
        .from("receipts")
        .select("*")
        .order("paid", { ascending: false })
        .order("shop")
        .order("due")
        .range(data.length, data.length + 499)
        .throwOnError()
    ).data!;
    data.push(...r);
    if (r.length < 500) return data;
  }
}
export async function receive(p: Plan, next: string) {
  if (!p.due || p.due >= next || p.fee <= 0)
    throw Error("Confira o valor e a próxima data.");
  if (demo) {
    const all = await receipts();
    if (all.some((x) => x.shop === p.shop && x.due === p.due))
      throw Error("Vencimento registrado.");
    save("receipts", [
      { shop: p.shop, amount: p.fee, due: p.due, paid: date() },
      ...all,
    ]);
    return setPlan({ ...p, due: next });
  }
  await db!
    .rpc("receive_fee", {
      sid: p.shop,
      expected_due: p.due,
      expected_amount: p.fee,
      next_due: next,
    })
    .throwOnError();
}
