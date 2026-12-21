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
const examples: Shop[] = [
  {
    id: "central",
    name: "Barbearia Central",
    staff: ["Lucas", "André"],
    active: true,
  },
  {
    id: "norte",
    name: "Estúdio Norte",
    staff: ["Pedro", "Igor"],
    active: true,
  },
];
function local<T>(key: string, fallback: T): T {
  return (
    JSON.parse(localStorage.getItem("fadeup-" + key) ?? "null") ?? fallback
  );
}
const save = (key: string, value: unknown) =>
  localStorage.setItem("fadeup-" + key, JSON.stringify(value));
const records = () => local<Booking[]>("agenda", []);
export async function shops(): Promise<Shop[]> {
  if (demo) return local("shops", examples);
  return (
    await db!
      .from("shops")
      .select("id,name,staff,active")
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
    return save("agenda", [...records(), b]);
  }
  await db!
    .rpc("reserve", {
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
