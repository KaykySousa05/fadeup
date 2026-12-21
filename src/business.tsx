import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  RefreshCw,
  MessageCircle,
  Plus,
  Trash2,
} from "lucide-react";
import {
  type Booking,
  type Shop,
  range,
  rates,
  configure,
  update,
  date,
  time,
  money,
} from "./data";
const br = (d: string) => d.split("-").reverse().join("/");
const sum = (r: Booking[], key: "price" | "commission" = "price") =>
  r.reduce((v, b) => v + (b[key] || 0), 0);
const completed = (r: Booking[]) => r.filter((b) => b.status === "Concluído");
function Whats({ b, s }: { b: Booking; s: Shop }) {
  const [kind, pick] = useState("Lembrete");
  const message =
    "Olá, " +
    b.customer +
    "! Aqui é da " +
    s.name +
    (kind === "Lembrete"
      ? ". Lembramos do seu horário de "
      : ". Confirmamos sua reserva de ") +
    b.service +
    " com " +
    b.barber +
    " em " +
    br(b.day) +
    " às " +
    time(b.start_min) +
    (kind === "Lembrete" ? ". Pode confirmar?" : ". Até lá!");
  return (
    <div className="whats">
      <select
        aria-label="Tipo de mensagem"
        value={kind}
        onChange={(e) => pick(e.target.value)}
      >
        <option>Lembrete</option>
        <option>Confirmação</option>
      </select>
      <a
        className="btn"
        target="_blank"
        rel="noreferrer"
        href={
          "https://wa.me/55" + b.phone + "?text=" + encodeURIComponent(message)
        }
      >
        <MessageCircle />
        WhatsApp
      </a>
    </div>
  );
}
export function Board({ s, refresh }: { s: Shop; refresh: () => void }) {
  const [tab, change] = useState("Agenda"),
    [day, set] = useState(date()),
    [from, start] = useState(date().slice(0, 8) + "01"),
    [to, end] = useState(date()),
    [rows, show] = useState<Booking[]>([]),
    [rev, reload] = useState(0),
    [msg, say] = useState(""),
    [q, search] = useState(""),
    [person, filter] = useState("");
  const isDay = tab === "Agenda",
    a = isDay ? day : from,
    z = isDay ? day : to;
  useEffect(() => {
    let live = true;
    show([]);
    if (!a || !z || a > z) {
      say("Confira o período.");
      return;
    }
    say("Consultando…");
    range(s.id, a, z)
      .then((r) => {
        if (live) {
          show(
            r.sort(
              (x, y) => x.day.localeCompare(y.day) || x.start_min - y.start_min,
            ),
          );
          say("");
        }
      })
      .catch(() => live && say("Erro ao consultar agenda."));
    return () => {
      live = false;
    };
  }, [s.id, a, z, rev]);
  const visible = rows.filter((b) => !person || person === b.barber),
    done = completed(visible),
    total = sum(done),
    count = visible.filter((b) => b.status !== "Cancelado").length;
  const clients = Array.from(new Set(visible.map((b) => b.phone))).map(
    (phone) => visible.filter((b) => b.phone === phone),
  );
  return (
    <>
      <div className="row">
        <p>{s.active ? "Reservas abertas" : "Reservas pausadas"}</p>
        {s.active && (
          <a className="btn" href={"#booking/" + s.id}>
            Página de reservas
            <ArrowUpRight />
          </a>
        )}
      </div>
      <div className="tabs">
        {["Agenda", "Clientes", "Relatórios", "Configurar"].map((t) => (
          <button
            key={t}
            className={tab === t ? "selected" : ""}
            onClick={() => {
              change(t);
              filter("");
              search("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Configurar" ? (
        <Editor s={s} refresh={refresh} />
      ) : (
        <>
          <div className="controls">
            {isDay ? (
              <label>
                Data da agenda
                <input
                  type="date"
                  value={day}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            ) : (
              <>
                <label>
                  De
                  <input
                    type="date"
                    value={from}
                    onChange={(e) => start(e.target.value)}
                  />
                </label>
                <label>
                  Até
                  <input
                    type="date"
                    value={to}
                    onChange={(e) => end(e.target.value)}
                  />
                </label>
              </>
            )}
            <label>
              Profissional
              <select value={person} onChange={(e) => filter(e.target.value)}>
                <option value="">Toda a equipe</option>
                {Array.from(
                  new Set([...s.staff, ...rows.map((b) => b.barber)]),
                ).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button className="btn" onClick={() => reload(rev + 1)}>
              <RefreshCw />
              Atualizar
            </button>
          </div>
          {msg ? (
            <p role="status">{msg}</p>
          ) : (
            <>
              <div className="stats">
                <div>
                  {count === 1 ? "Atendimento" : "Atendimentos"}
                  <strong>{count}</strong>
                </div>
                <div>
                  Total concluído<strong>{money(total)}</strong>
                </div>
                <div>
                  Comissões<strong>{money(sum(done, "commission"))}</strong>
                </div>
              </div>
              {!visible.length ? (
                <section>Nenhum agendamento neste período.</section>
              ) : isDay ? (
                visible.map((b) => (
                  <section key={b.id} className="booking">
                    <strong>{time(b.start_min)}</strong>
                    <div>
                      <h3>{b.customer}</h3>
                      <p>
                        {b.service} com {b.barber} · {money(b.price)} ·{" "}
                        {b.duration} min
                      </p>
                      <a href={"tel:" + b.phone}>{b.phone}</a>
                    </div>
                    <span className={b.status === "Cancelado" ? "tag" : "ok"}>
                      {b.status}
                    </span>
                    {b.status === "Confirmado" && (
                      <div className="actions">
                        <Whats b={b} s={s} />
                        {["Concluído", "Cancelado"].map((v, i) => (
                          <button
                            key={v}
                            className={i ? "" : "primary"}
                            onClick={async () => {
                              if (
                                confirm(
                                  (i ? "Cancelar" : "Concluir") +
                                    " o atendimento de " +
                                    b.customer +
                                    "?",
                                )
                              )
                                try {
                                  await update(b.id, v);
                                  reload(rev + 1);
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
                ))
              ) : tab === "Clientes" ? (
                <>
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                    placeholder="Buscar por nome ou telefone"
                  />
                  {clients
                    .filter((c) =>
                      c.some((b) =>
                        (b.customer + b.phone)
                          .toLowerCase()
                          .includes(q.toLowerCase()),
                      ),
                    )
                    .map((c) => {
                      const last = c[c.length - 1];
                      return (
                        <details className="card" key={last.phone}>
                          <summary>
                            {last.customer} · {last.phone} ·{" "}
                            {money(sum(completed(c)))}
                          </summary>
                          {c.map((b) => (
                            <p key={b.id}>
                              {br(b.day)} às {time(b.start_min)} · {b.service}{" "}
                              com {b.barber} · {b.status} · {money(b.price)}
                            </p>
                          ))}
                        </details>
                      );
                    })}
                </>
              ) : (
                <section>
                  <h3>Resultado por profissional</h3>
                  <p>
                    Valores de serviços concluídos no período. Saldo após
                    comissões de {money(total - sum(done, "commission"))}.
                  </p>
                  {Array.from(new Set(visible.map((b) => b.barber))).map(
                    (n) => {
                      const r = done.filter((b) => b.barber === n);
                      return (
                        <div className="line" key={n}>
                          <div>
                            {n}
                            <p>Concluídos · {r.length}</p>
                          </div>
                          <div>
                            <strong>{money(sum(r))}</strong>
                            <p>Comissão · {money(sum(r, "commission"))}</p>
                          </div>
                        </div>
                      );
                    },
                  )}
                  <p>
                    Cancelados ·{" "}
                    {visible.filter((b) => b.status === "Cancelado").length}{" "}
                    &nbsp; | &nbsp; Ticket médio ·{" "}
                    {money(done.length ? total / done.length : 0)}
                  </p>
                </section>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
function Editor({ s, refresh }: { s: Shop; refresh: () => void }) {
  const [cfg, set] = useState(s.settings),
    [team, staff] = useState(
      s.staff.map((n) => ({ n, url: cfg.photos[n] || "", pct: 0 })),
    ),
    [msg, say] = useState(""),
    [disabled, lock] = useState(true);
  useEffect(() => {
    let live = true;
    rates(s.id)
      .then((v) => {
        if (live) {
          staff((prev) => prev.map((t) => ({ ...t, pct: v[t.n] || 0 })));
          lock(false);
        }
      })
      .catch(() => say("Erro ao carregar comissões. Reabra esta aba."));
    return () => {
      live = false;
    };
  }, [s.id]);
  const updateService = (i: number, x: object) =>
    set({
      ...cfg,
      services: cfg.services.map((v, j) => (j === i ? { ...v, ...x } : v)),
    });
  const member = (i: number, x: object) =>
    staff(team.map((v, j) => (j === i ? { ...v, ...x } : v)));
  return (
    <form
      className="editor"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const names = team.map((x) => x.n.trim()),
          services = cfg.services.map((x) => ({
            ...x,
            service: x.service.trim(),
          }));
        if (
          !cfg.days.length ||
          cfg.opens >= cfg.closes ||
          services.some(
            (x) => !x.service || x.duration > cfg.closes - cfg.opens,
          ) ||
          names.some((n) => !n) ||
          [names, services.map((x) => x.service)].some(
            (l) => new Set(l.map((n) => n.toLowerCase())).size !== l.length,
          )
        )
          return say("Confira dias, duração e nomes duplicados.");
        lock(true);
        say("");
        try {
          await configure(
            {
              ...s,
              name: String(f.get("name")).trim(),
              staff: names,
              settings: {
                ...cfg,
                services,
                photos: Object.fromEntries(
                  team.map((t, i) => [names[i], t.url]),
                ),
              },
            },
            Object.fromEntries(team.map((t, i) => [names[i], t.pct])),
          );
          say("Configurações salvas.");
          refresh();
        } catch (err: any) {
          say(err.message || "Falha ao salvar.");
        } finally {
          lock(false);
        }
      }}
    >
      <fieldset disabled={disabled}>
        <section>
          <h3>Identidade da barbearia</h3>
          <label>
            Nome
            <input
              name="name"
              defaultValue={s.name}
              minLength={2}
              maxLength={64}
              required
            />
          </label>
          <div className="pair">
            <label>
              Endereço público
              <input
                maxLength={160}
                value={cfg.address}
                onChange={(e) => set({ ...cfg, address: e.target.value })}
              />
            </label>
            <label>
              Logo · link HTTPS
              <input
                type="url"
                pattern="https://.+"
                maxLength={500}
                value={cfg.logo}
                onChange={(e) => set({ ...cfg, logo: e.target.value })}
              />
            </label>
          </div>
        </section>
        <section>
          <h3>Funcionamento</h3>
          <p>Horário de Brasília · Mesma faixa nos dias selecionados.</p>
          <div className="tabs">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((n, i) => (
              <button
                type="button"
                key={n}
                aria-pressed={cfg.days.includes(i)}
                className={cfg.days.includes(i) ? "selected" : ""}
                onClick={() =>
                  set({
                    ...cfg,
                    days: cfg.days.includes(i)
                      ? cfg.days.filter((x) => x !== i)
                      : [...cfg.days, i],
                  })
                }
              >
                {n}
              </button>
            ))}
          </div>
          <div className="pair">
            {(["opens", "closes"] as const).map((k) => (
              <label key={k}>
                {k === "opens" ? "Abertura" : "Fechamento"}
                <select
                  value={cfg[k]}
                  onChange={(e) => set({ ...cfg, [k]: +e.target.value })}
                >
                  {Array.from({ length: 48 }, (_, i) => (i + 1) * 30).map(
                    (t) => (
                      <option key={t} value={t}>
                        {time(t)}
                      </option>
                    ),
                  )}
                </select>
              </label>
            ))}
          </div>
        </section>
        <section>
          <h3>Equipe</h3>
          <p>
            As comissões são calculadas para novas reservas e entram no
            relatório ao concluir.
          </p>
          {team.map((t, i) => (
            <div className="editrow" key={i}>
              <label>
                Profissional
                <input
                  required
                  maxLength={48}
                  value={t.n}
                  onChange={(e) => member(i, { n: e.target.value })}
                />
              </label>
              <label>
                Foto · link HTTPS
                <input
                  type="url"
                  pattern="https://.+"
                  maxLength={500}
                  value={t.url}
                  onChange={(e) => member(i, { url: e.target.value })}
                />
              </label>
              <label>
                Comissão (%)
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step=".01"
                  value={t.pct}
                  onChange={(e) => member(i, { pct: +e.target.value })}
                />
              </label>
              <button
                type="button"
                aria-label="Remover profissional"
                disabled={team.length === 1}
                onClick={() => staff(team.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="btn"
            disabled={team.length >= 30}
            type="button"
            onClick={() => staff([...team, { n: "", url: "", pct: 0 }])}
          >
            <Plus />
            Profissional
          </button>
        </section>
        <section>
          <h3>Serviços</h3>
          {cfg.services.map((t, i) => (
            <div className="editrow" key={i}>
              <label>
                Serviço
                <input
                  required
                  maxLength={60}
                  value={t.service}
                  onChange={(e) =>
                    updateService(i, { service: e.target.value })
                  }
                />
              </label>
              <label>
                Preço (R$)
                <input
                  type="number"
                  min={0}
                  step=".01"
                  max={99999}
                  required
                  value={t.price}
                  onChange={(e) => updateService(i, { price: +e.target.value })}
                />
              </label>
              <label>
                Minutos
                <input
                  type="number"
                  min={30}
                  step={30}
                  required
                  value={t.duration}
                  onChange={(e) =>
                    updateService(i, { duration: +e.target.value })
                  }
                />
              </label>
              <button
                type="button"
                aria-label="Remover serviço"
                disabled={cfg.services.length === 1}
                onClick={() =>
                  set({
                    ...cfg,
                    services: cfg.services.filter((_, j) => i !== j),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="btn"
            type="button"
            disabled={cfg.services.length >= 40}
            onClick={() =>
              set({
                ...cfg,
                services: [
                  ...cfg.services,
                  { service: "", price: 0, duration: 30 },
                ],
              })
            }
          >
            <Plus />
            Serviço
          </button>
        </section>
        <button className="primary">Salvar configurações</button>
      </fieldset>
      <p role="status">{msg}</p>
    </form>
  );
}
