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
          ? await Promise.all(
              all.map(async (s) =>
                (await db!.rpc("owns", { sid: s.id }).throwOnError()).data
                  ? s.id
                  : "",
              ),
            )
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
            <Workspace list={business} business />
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
}: {
  list: Shop[];
  slug?: string;
  business?: boolean;
}) {
  const [id, set] = useState(slug || "");
  const s = list.find((x) => x.id === id) || (!slug ? list[0] : undefined);
  return (
    <div className="panel">
      <small>FadeUp {business ? "Business" : "Booking"}</small>
      <h2>{business ? "Agenda da equipe" : "Agendar horário"}</h2>
      {!s ? (
        <p>Nenhuma barbearia disponível para este acesso.</p>
      ) : (
        <>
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
          {business ? <Board key={s.id} s={s} /> : <Book key={s.id} s={s} />}
        </>
      )}
    </div>
  );
}
function Book({ s }: { s: Shop }) {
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
  const hours = Array.from({ length: 18 }, (_, i) => 540 + i * 30).filter(
    (i) =>
      i + item.duration <= 1080 &&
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
          {item.service} com {barber} · R$ {item.price}
        </p>
        <strong>
          {format(day)} às {time(m)}
        </strong>
        <button
          className="btn mt-6"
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
            "Não foi possível confirmar. Confira os horários disponíveis e tente novamente.",
          );
          retry(revision + 1);
        } finally {
          lock(false);
        }
      }}
    >
      <fieldset disabled={saving}>
        <label>Serviço</label>
        <div className="grid grid-cols-3 gap-2">
          {services.map((x) => (
            <button
              type="button"
              key={x.service}
              className={x === item ? "selected" : ""}
              onClick={() => {
                pick(x);
                select(0);
              }}
            >
              {x.service}
              <p>{x.duration} min</p>R$ {x.price}
            </button>
          ))}
        </div>
        <label>
          Profissional
          <select value={barber} onChange={(e) => choose(e.target.value)}>
            {s.staff.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>Data · {format(day)}</label>
        <div className="days">
          {Array.from({ length: 14 }, (_, i) => date(i)).map((d) => (
            <button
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
        {msg && <p role="alert">{msg}</p>}
        <button disabled={!hours.includes(m)} className="primary">
          {saving ? "Confirmando…" : "Confirmar agendamento"} <ChevronRight />
        </button>
      </fieldset>
    </form>
  );
}
function Board({ s }: { s: Shop }) {
  const [day, set] = useState(date()),
    [rows, show] = useState<Booking[]>([]),
    [rev, refresh] = useState(0),
    [msg, say] = useState("");
  useEffect(() => {
    let live = true;
    show([]);
    say("Carregando…");
    agenda(s.id, day)
      .then((r) => {
        if (live) {
          show(r.sort((a, b) => a.start_min - b.start_min));
          say(r.length ? "" : "Nenhum agendamento nesta data.");
        }
      })
      .catch(() => live && say("Erro ao consultar agenda."));
    return () => {
      live = false;
    };
  }, [day, rev, s.id]);
  return (
    <>
      <a className="row" href={"#booking/" + s.id}>
        Abrir página de reservas <ArrowUpRight />
      </a>
      <label>
        Data da agenda
        <input type="date" value={day} onChange={(e) => set(e.target.value)} />
      </label>
      <div className="row">
        <h3>
          {rows.filter((x) => x.status !== "Cancelado").length} atendimentos
        </h3>
        <button onClick={() => refresh(rev + 1)}>
          <RefreshCw className="inline" /> Atualizar
        </button>
      </div>
      <p>
        Total concluído · R${" "}
        {rows.reduce(
          (sum, b) => sum + (b.status === "Concluído" ? b.price : 0),
          0,
        )}
      </p>
      <p>{msg}</p>
      {rows.map((b) => (
        <section key={b.id}>
          <div className="row">
            <strong>
              {time(b.start_min)} · {b.customer}
            </strong>
            {b.status}
          </div>
          <p>
            {b.service} com {b.barber} · R$ {b.price}
          </p>
          <a href={"tel:" + b.phone}>{b.phone}</a>
          {b.status === "Confirmado" && (
            <div className="flex gap-3 mt-4">
              {["Concluído", "Cancelado"].map((v, i) => (
                <button
                  key={v}
                  onClick={async () => {
                    if (
                      confirm(
                        (i ? "Cancelar" : "Concluir") + " este atendimento?",
                      )
                    )
                      try {
                        await update(b.id, v);
                        refresh(rev + 1);
                      } catch {
                        say("Erro ao salvar. Atualize a agenda.");
                      }
                  }}
                >
                  {i ? "Cancelar" : "Concluir"}
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  );
}
function Master({ list, refresh }: { list: Shop[]; refresh: () => void }) {
  return (
    <div className="panel">
      <small>FadeUp Master</small>
      <h2>Barbearias</h2>
      {list.map((s) => (
        <section className="row" key={s.id}>
          <div>
            {s.name}
            <p>
              {s.active ? "Ativa" : "Pausada"} · {s.staff.length} profissionais
            </p>
          </div>
          <button
            onClick={async () => {
              try {
                await toggle(s);
                refresh();
              } catch {
                alert("Não foi possível alterar o acesso.");
              }
            }}
          >
            {s.active ? "Pausar" : "Ativar"}
          </button>
        </section>
      ))}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
