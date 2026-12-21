import { useEffect, useState } from "react";
import {
  type Shop,
  type Plan,
  type Receipt,
  receipts,
  receive,
  date,
  plans,
  setPlan,
  toggle,
  createShop,
  money,
  demo,
} from "./data";
import { Plus, Store } from "lucide-react";
export function Master({
  list,
  refresh,
}: {
  list: Shop[];
  refresh: () => void;
}) {
  const [payments, paid] = useState<Receipt[]>([]);
  const [rows, set] = useState<Plan[]>([]),
    [adding, open] = useState(false),
    [q, search] = useState(""),
    [msg, say] = useState(""),
    [saving, lock] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([plans(), receipts()])
      .then(([p, r]) => {
        if (live) {
          set(p);
          paid(r);
        }
      })
      .catch(() => live && say("Erro ao carregar planos."));
    return () => {
      live = false;
    };
  }, [list]);
  async function run(fn: () => Promise<void>, success: string) {
    lock(true);
    say("");
    try {
      await fn();
      say(success);
      refresh();
    } catch (e: any) {
      say(
        e.code === "23505"
          ? "Link ou vencimento já registrado."
          : e.message || "Não foi possível salvar.",
      );
    } finally {
      lock(false);
    }
  }
  const monthly = rows.filter(
    (p) => p.plan === "Mensal" && list.some((x) => x.active && x.id === p.shop),
  );
  return (
    <div className="desk">
      <small>FadeUp Master</small>
      <div className="row">
        <h2>Barbearias</h2>
        <button className="primary" onClick={() => open(!adding)}>
          <Plus />
          {adding ? "Fechar" : "Nova barbearia"}
        </button>
      </div>
      <div className="stats">
        <div>
          Unidades ativas
          <strong>
            {list.filter((x) => x.active).length} de {list.length}
          </strong>
        </div>
        <div>
          Mensalidades previstas
          <strong>{money(monthly.reduce((a, x) => a + x.fee, 0))}</strong>
        </div>
        <div>
          Vencimentos em atraso
          <strong>{rows.filter((p) => p.due && p.due < date()).length}</strong>
        </div>
      </div>
      <p>
        Recebido neste mês ·{" "}
        <b>
          {money(
            payments
              .filter((x) => x.paid.slice(0, 7) === date().slice(0, 7))
              .reduce((a, x) => a + x.amount, 0),
          )}
        </b>
      </p>
      {msg && <p role="status">{msg}</p>}
      {adding && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              get = (k: string) => String(f.get(k)).trim();
            const team = get("staff")
              .split(",")
              .map((n) => n.trim())
              .filter(Boolean);
            if (
              !team.length ||
              new Set(team.map((n) => n.toLowerCase())).size !== team.length
            )
              return say("Use nomes distintos.");
            run(async () => {
              await createShop(get("slug"), get("name"), get("email"), team);
              open(false);
              search("");
            }, "Unidade criada e pausada. Confira o cadastro antes de ativar.");
          }}
        >
          <h3>Cadastrar barbearia</h3>
          <p>
            {demo
              ? "Na demonstração, use um e-mail fictício."
              : "Use o e-mail confirmado do proprietário no Supabase Auth."}{" "}
            O teste inicial dura 14 dias.
          </p>
          <div className="pair">
            <label>
              Nome
              <input required name="name" minLength={2} maxLength={64} />
            </label>
            <label>
              Identificador do link
              <input
                required
                name="slug"
                pattern="[a-z0-9\-]{2,48}"
                placeholder="barbearia-central"
              />
            </label>
            <label>
              E-mail do proprietário
              <input type="email" required name="email" />
            </label>
            <label>
              Profissionais separados por vírgula
              <input required name="staff" placeholder="Lucas, Gabriel" />
            </label>
          </div>
          <button className="primary" disabled={saving}>
            Cadastrar
          </button>
        </form>
      )}
      <input
        type="search"
        placeholder="Buscar por barbearia ou identificador"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {list.length === 0 && <p>Nenhuma unidade cadastrada.</p>}
      {list
        .filter((s) =>
          (s.name + " " + s.id).toLowerCase().includes(q.toLowerCase()),
        )
        .map((s) => {
          const p = rows.find((x) => x.shop === s.id);
          return (
            <section key={s.id}>
              <div className="row">
                <div className="identity">
                  <Store />
                  <div>
                    <h3>{s.name}</h3>
                    <p>
                      /{s.id} · {s.staff.length}{" "}
                      {s.staff.length === 1 ? "profissional" : "profissionais"}
                    </p>
                  </div>
                </div>
                <div className="row">
                  <span className={s.active ? "ok" : "tag"}>
                    {s.active ? "Ativa" : "Pausada"}
                  </span>
                  <button
                    disabled={saving}
                    onClick={() =>
                      run(
                        () => toggle(s),
                        s.name + (s.active ? " pausada." : " ativada."),
                      )
                    }
                  >
                    {s.active ? "Pausar" : "Ativar"}
                  </button>
                </div>
              </div>
              <details>
                <summary>
                  {p
                    ? p.plan +
                      " · " +
                      money(p.fee) +
                      (p.due
                        ? " · " +
                          (p.due < date() ? "Vencido em " : "Vence em ") +
                          p.due.split("-").reverse().join("/")
                        : "")
                    : "Definir plano"}
                </summary>
                <form
                  key={JSON.stringify(p)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget),
                      plan = String(f.get("plan"));
                    run(
                      () =>
                        setPlan({
                          shop: s.id,
                          plan,
                          fee: plan === "Mensal" ? Number(f.get("fee")) : 0,
                          due:
                            plan === "Isento"
                              ? null
                              : String(f.get("due")) || null,
                        }),
                      "Plano atualizado.",
                    );
                  }}
                >
                  <div className="trio">
                    <label>
                      Plano
                      <select name="plan" defaultValue={p?.plan}>
                        <option>Teste</option>
                        <option>Mensal</option>
                        <option>Isento</option>
                      </select>
                    </label>
                    <label>
                      Mensalidade (R$)
                      <input
                        name="fee"
                        type="number"
                        min="0"
                        step=".01"
                        defaultValue={p?.fee || 0}
                      />
                    </label>
                    <label>
                      Vencimento
                      <input
                        name="due"
                        type="date"
                        defaultValue={p?.due || ""}
                      />
                    </label>
                  </div>
                  <p>
                    Controle manual. O vencimento não cobra nem suspende o
                    acesso.
                  </p>
                  <button disabled={saving}>Salvar plano</button>
                </form>
                {p?.plan === "Mensal" && p.due && p.fee > 0 && (
                  <form
                    className="controls"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const next = String(
                        new FormData(e.currentTarget).get("next"),
                      );
                      if (
                        confirm(
                          "Registrar recebimento de " +
                            money(p.fee) +
                            " para " +
                            s.name +
                            "?",
                        )
                      )
                        run(() => receive(p, next), "Recebimento registrado.");
                    }}
                  >
                    <label>
                      Próximo vencimento
                      <input type="date" name="next" required min={p.due} />
                    </label>
                    <button disabled={saving}>Registrar recebimento</button>
                  </form>
                )}
                {payments
                  .filter((x) => x.shop === s.id)
                  .map((x) => (
                    <p key={x.due}>
                      Recebido em {x.paid.split("-").reverse().join("/")} ·{" "}
                      {money(x.amount)} · vencimento{" "}
                      {x.due.split("-").reverse().join("/")}
                    </p>
                  ))}
              </details>
            </section>
          );
        })}
    </div>
  );
}
