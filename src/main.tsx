import { Master } from "./master";
import { Board } from "./business";
import { isOpen, money } from "./data";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Check,
  Scissors,
  Store,
  ShieldCheck,
  Clock3,
  ChevronRight,
  CalendarCheck,
  RefreshCw,
} from "lucide-react";
import logo from "./logo.webp";
import icon from "./icon.svg?inline";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "./style.css";
import {
  type Shop,
  type Booking,
  type Slot,
  services,
  date,
  format,
  time,
  free,
  future,
  shops,
  agenda,
  busy,
  reserve,
  update,
  toggle,
  db,
  demo,
} from "./data";
document.head.insertAdjacentHTML(
  "beforeend",
  '<link rel="icon" href="' + icon + '">',
);
const route = () => location.hash.slice(1).split("/");
function App() {
  const [[page, slug], go] = useState(route),
    [list, set] = useState<Shop[]>([]),
    [error, fail] = useState(""),
    [auth, session] = useState(demo),
    [admin, master] = useState(demo),
    [mine, own] = useState<string[]>([]),
    [rev, reload] = useState(0);
  useEffect(() => {
    const change = () => {
      go(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const sub = db?.auth.onAuthStateChange((_, s) => {
      session(!!s);
      master(false);
      own([]);
      reload((n) => n + 1);
    });
    return () => {
      window.removeEventListener("hashchange", change);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let live = true;
    fail("");
    async function load() {
      if (!demo && !db) throw Error();
      const all = await shops();
      const isMaster =
        demo ||
        (auth &&
          (await db!.from("masters").select("uid").throwOnError()).data!
            .length > 0);
      const ids = demo
        ? all.map((s) => s.id)
        : auth
          ? (await db!.rpc("my_shops").throwOnError()).data
          : [];
      if (live) {
        set(all);
        master(isMaster);
        own(ids);
      }
    }
    load().catch(
      () =>
        live &&
        fail(
          "Falha ao carregar os dados. Confira a conexão e a configuração do Supabase.",
        ),
    );
    return () => {
      live = false;
    };
  }, [auth, rev, page]);
  const active = list.filter((x) => x.active),
    business = list.filter((x) => mine.includes(x.id));
  return (
    <>
      <header>
        <nav>
          <a href="#" className="logo">
            <img src={logo} alt="FadeUp" />
          </a>
          <div className="flex gap-5 items-center">
            <a href="#booking">Agendar</a>
            <a href="#business">Business</a>
            {admin && <a href="#master">Master</a>}
            {auth && !demo && (
              <button onClick={() => db?.auth.signOut()}>Sair</button>
            )}
          </div>
        </nav>
      </header>
      <main>
        {demo && (
          <small className="demo">
            Demonstração local · Use dados fictícios
          </small>
        )}
        {error ? (
          <p>{error}</p>
        ) : page === "booking" ? (
          <Workspace key={slug} list={active} slug={slug} />
        ) : ["business", "master"].includes(page) ? (
          !auth ? (
            <Login />
          ) : page === "master" ? (
            admin ? (
              <Master list={list} refresh={() => reload(rev + 1)} />
            ) : (
              <p>Acesso restrito à administração.</p>
            )
          ) : (
            <Workspace
              list={business}
              business
              refresh={() => reload((v) => v + 1)}
            />
          )
        ) : (
          <Home />
        )}
      </main>
    </>
  );
}
function Home() {
  return (
    <>
      <div className="hero">
        <div>
          <small>
            <span className="dot" /> Gestão para barbearias
          </small>
          <h1>
            Sua agenda.
            <br />
            <em>Seu ritmo.</em>
          </h1>
          <p>
            Deixe seus clientes escolherem o horário e acompanhe cada
            atendimento em um só lugar.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <a className="primary" href="#business">
              {demo ? "Explorar painel" : "Acessar painel"} <ArrowUpRight />
            </a>
            <a className="btn" href="#booking">
              Agendar horário <ArrowRight />
            </a>
          </div>
        </div>
        <section className="preview">
          <div className="row">
            <small>Agenda do dia</small>
            <CalendarDays />
          </div>
          <h2>Barbearia Central</h2>
          <p>Exemplo · {format(date())}</p>
          {["Rafael Lima", "Diego Martins", "Bruno Alves"].map((n, i) => (
            <div
              className={"appointment " + (i === 1 ? "highlight" : "")}
              key={n}
            >
              <strong>{["09:00", "09:30", "10:30"][i]}</strong>
              <div className="flex-1">
                {n}
                <p>{services[[0, 2, 1][i]].service}</p>
              </div>
              {i === 1 ? <Scissors /> : <Check />}
            </div>
          ))}
        </section>
      </div>
      <div className="tiles">
        {[
          [
            CalendarCheck,
            "Booking",
            "Escolha serviço, profissional e horário.",
          ],
          [Store, "Business", "Organize a agenda da sua equipe."],
          [ShieldCheck, "Master", "Gerencie as barbearias da plataforma."],
        ].map(([Icon, title, copy]: any) => (
          <a key={title} href={"#" + title.toLowerCase()}>
            <div className="row">
              <Icon />
              <ArrowUpRight />
            </div>
            <h3>FadeUp {title}</h3>
            <p>{copy}</p>
          </a>
        ))}
      </div>
    </>
  );
}
function Login() {
  const [msg, set] = useState("");
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        set("Entrando…");
        const r = await db!.auth.signInWithPassword({
          email: String(f.get("email")),
          password: String(f.get("password")),
        });
        if (r.error)
          set("Não foi possível entrar. Verifique os dados e a conexão.");
      }}
    >
      <h2>Entrar na FadeUp</h2>
      <label>
        E-mail
        <input type="email" name="email" required />
      </label>
      <label>
        Senha
        <input name="password" type="password" required />
      </label>
      <button className="primary">
        Entrar <ArrowRight />
      </button>
      {msg}
    </form>
  );
}
function Workspace({
  list,
  slug,
  business = false,
  refresh,
}: {
  list: Shop[];
  slug?: string;
  business?: boolean;
  refresh?: () => void;
}) {
  const [id, set] = useState(slug || "");
  const s = list.find((x) => x.id === id) || (!slug ? list[0] : undefined);
  return (
    <div className={business ? "desk" : "panel book"}>
      <small>FadeUp {business ? "Business" : "Booking"}</small>
      <h2>{business ? "Agenda da equipe" : "Agendar horário"}</h2>
      {!s ? (
        <p>Nenhuma barbearia disponível para este acesso.</p>
      ) : (
        <>
          {slug ? (
            <div className="identity branding">
              {s.settings.logo && (
                <img
                  src={s.settings.logo}
                  referrerPolicy="no-referrer"
                  alt=""
                />
              )}
              <div>
                <h3>{s.name}</h3>
                <p>{s.settings.address}</p>
              </div>
            </div>
          ) : (
            <label>
              Barbearia
              <select value={s.id} onChange={(e) => set(e.target.value)}>
                {list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {business ? (
            <Board key={s.id} s={s} refresh={refresh!} />
          ) : (
            <Book
              key={s.id + JSON.stringify(s.settings) + s.staff.join()}
              s={s}
            />
          )}
        </>
      )}
    </div>
  );
}
function Book({ s }: { s: Shop }) {
  const { services, opens, closes, photos } = s.settings;
  const [item, pick] = useState(services[0]),
    [barber, choose] = useState(s.staff[0]),
    [day, change] = useState(date()),
    [m, select] = useState(0),
    [slots, set] = useState<Slot[] | null>(null),
    [msg, say] = useState(""),
    [done, finish] = useState(false),
    [saving, lock] = useState(false),
    [revision, retry] = useState(0);
  useEffect(() => {
    let live = true;
    select(0);
    set(null);
    busy(s.id, day, barber)
      .then((v) => live && set(v))
      .catch(() => live && say("Erro ao consultar horários. Tente novamente."));
    return () => {
      live = false;
    };
  }, [day, barber, revision]);
  const hours = Array.from(
    { length: (closes - opens) / 30 },
    (_, i) => opens + i * 30,
  ).filter(
    (i) =>
      isOpen(s, day) &&
      i + item.duration <= closes &&
      future(day, i) &&
      slots &&
      free(slots, i, item.duration),
  );
  if (done)
    return (
      <section>
        <Check />
        <h2>Horário confirmado!</h2>
        <p>
          {item.service} com {barber} · {money(item.price)}
        </p>
        <strong className="block">
          {format(day)} às {time(m)}
        </strong>
        <button
          className="btn mt-6 block"
          onClick={() => {
            finish(false);
            retry(revision + 1);
          }}
        >
          Novo agendamento
        </button>
      </section>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          customer = String(f.get("customer")).trim(),
          phone = String(f.get("phone")).replace(/\D/g, "");
        if (customer.length < 2 || !/^\d{10,11}$/.test(phone))
          return say("Informe o nome e o telefone com DDD.");
        lock(true);
        say("");
        try {
          await reserve({
            ...item,
            id: crypto.randomUUID(),
            shop: s.id,
            day,
            barber,
            start_min: m,
            phone,
            customer,
            status: "Confirmado",
          });
          finish(true);
        } catch {
          say(
            "Não foi possível confirmar. Atualize a página e confira os valores e horários.",
          );
          retry(revision + 1);
        } finally {
          lock(false);
        }
      }}
    >
      <fieldset disabled={saving}>
        <label>Serviço</label>
        <div className="catalog">
          {services.map((x) => (
            <button
              type="button"
              key={x.service}
              className={x.service === item.service ? "selected" : ""}
              onClick={() => {
                pick(x);
                select(0);
              }}
            >
              {x.service}
              <p>{x.duration} min</p>
              {money(x.price)}
            </button>
          ))}
        </div>
        <label>Profissional</label>
        <div className="people">
          {s.staff.map((n) => (
            <button
              type="button"
              className={n === barber ? "selected" : ""}
              key={n}
              onClick={() => {
                choose(n);
                say("");
              }}
            >
              {photos[n] ? (
                <img src={photos[n]} referrerPolicy="no-referrer" alt="" />
              ) : (
                <b aria-hidden="true">{n.slice(0, 1)}</b>
              )}
              {n}
            </button>
          ))}
        </div>
        <label>Data · {format(day)}</label>
        <div className="calendar">
          {Array.from({ length: 14 }, (_, i) => date(i)).map((d) => (
            <button
              disabled={!isOpen(s, d)}
              key={d}
              type="button"
              className={day === d ? "selected" : ""}
              onClick={() => {
                change(d);
                say("");
              }}
            >
              {format(d, { weekday: "short" })}
              <br />
              {d.slice(-2)}
            </button>
          ))}
        </div>
        <label>Horários disponíveis · Brasília</label>
        <div className="grid grid-cols-4 gap-2">
          {hours.map((i) => (
            <button
              type="button"
              className={i === m ? "selected" : ""}
              key={i}
              onClick={() => select(i)}
            >
              {time(i)}
            </button>
          ))}
        </div>
        {!hours.length && (
          <p>
            {slots
              ? "Sem horários. Escolha outra data ou profissional."
              : "Consultando…"}
          </p>
        )}
        <label>
          Nome
          <input name="customer" required maxLength={80} autoComplete="name" />
        </label>
        <label>
          Telefone com DDD
          <input
            type="tel"
            name="phone"
            required
            maxLength={18}
            autoComplete="tel"
          />
        </label>
        {m > 0 && (
          <div className="summary">
            {item.service} · {barber} · {format(day)} às {time(m)} ·{" "}
            {money(item.price)}
          </div>
        )}
        {msg && <p role="alert">{msg}</p>}
        <button disabled={!hours.includes(m)} className="primary">
          {saving ? "Confirmando…" : "Confirmar agendamento"} <ChevronRight />
        </button>
      </fieldset>
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
