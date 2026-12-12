// Server-only Plaid Sandbox adapter. No credentials are exported to the browser.
import { z } from "zod";
import type { Block, Reply } from "./assistant";

type Env = Record<string, unknown>;
type Requester = typeof fetch;
const schema = z
  .object({
    question: z.string().trim().min(1).max(500),
    days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
  })
  .strict();
type Query = z.infer<typeof schema>;
const balanceSchema = z.object({
  current: z.number().finite().nullable(),
  available: z.number().finite().nullable(),
  limit: z.number().finite().nullable().optional(),
  iso_currency_code: z.literal("USD"),
});
const accountSchema = z.object({
  account_id: z.string().min(1),
  type: z.enum(["depository", "credit", "loan", "investment", "other"]),
  subtype: z.string().nullable().optional(),
  balances: balanceSchema,
});
const transactionSchema = z.object({
  transaction_id: z.string().min(1),
  account_id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().finite(),
  iso_currency_code: z.literal("USD"),
  pending: z.boolean(),
  personal_finance_category: z.object({ primary: z.string() }).nullable().optional(),
});
const accountResponse = z.object({ accounts: z.array(accountSchema).min(1).max(100) });
const pageResponse = z.object({
  transactions: z.array(transactionSchema).max(100),
  total_transactions: z.number().int().min(0).max(3000),
});
const categories: Record<string, string> = {
  INCOME: "Renda",
  TRANSFER_IN: "Transferências recebidas",
  TRANSFER_OUT: "Transferências enviadas",
  LOAN_PAYMENTS: "Pagamento de dívida",
  BANK_FEES: "Tarifas bancárias",
  ENTERTAINMENT: "Entretenimento",
  FOOD_AND_DRINK: "Alimentação e bebidas",
  GENERAL_MERCHANDISE: "Compras em geral",
  HOME_IMPROVEMENT: "Melhorias na casa",
  MEDICAL: "Saúde",
  PERSONAL_CARE: "Cuidados pessoais",
  GENERAL_SERVICES: "Serviços gerais",
  GOVERNMENT_AND_NON_PROFIT: "Governo e organizações sem fins lucrativos",
  TRANSPORTATION: "Transporte",
  TRAVEL: "Viagens",
  RENT_AND_UTILITIES: "Aluguel e contas de consumo",
};
const excluded = new Set(["INCOME", "TRANSFER_IN", "TRANSFER_OUT", "LOAN_PAYMENTS", "UNKNOWN"]);
class PublicError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
function readEnv(env: unknown): Env {
  const runtime = (globalThis as { process?: { env?: Env } }).process?.env ?? {};
  return { ...runtime, ...(env && typeof env === "object" ? env : {}) };
}
const val = (env: Env, name: string) =>
  typeof env[name] === "string" ? (env[name] as string).trim() : "";
const cents = (value: number | null | undefined) => {
  if (value == null) return null;
  const n = Math.round(value * 100);
  if (!Number.isSafeInteger(n) || Math.abs(n) > 1e12)
    throw new PublicError(502, "Valor fora do intervalo suportado.");
  return n;
};
const usd = (n: number | null) =>
  n == null
    ? "Não informado"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" }).format(n / 100);
const date = (d: Date) => d.toISOString().slice(0, 10);
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const pct = (part: number, total: number) =>
  total
    ? new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(
        (100 * part) / total,
      ) + "%"
    : "Não se aplica";
const safeJson = (status: number, data: unknown) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
      Vary: "Authorization",
    },
  });
async function equal(a: string, b: string) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all(
    [a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  const aa = new Uint8Array(x!),
    bb = new Uint8Array(y!);
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i]! ^ bb[i]!;
  return diff === 0;
}
let quota = { started: 0, count: 0 };
function limit() {
  const now = Date.now();
  if (now - quota.started >= 60000) quota = { started: now, count: 0 };
  if (quota.count >= 12)
    throw new PublicError(
      429,
      "Limite de consultas deste servidor atingido. Tente novamente em um minuto.",
    );
  quota.count++;
}
export function plaidClient(env: Env, request: Requester = fetch) {
  const client_id = val(env, "PLAID_CLIENT_ID"),
    secret = val(env, "PLAID_SECRET"),
    access_token = val(env, "PLAID_ACCESS_TOKEN");
  if (!client_id || !secret || !access_token.startsWith("access-sandbox-"))
    throw new PublicError(503, "Plaid Sandbox não configurada no servidor.");
  async function call(path: "/accounts/get" | "/transactions/get", body: object) {
    for (let i = 0; i < 3; i++) {
      let res: Response;
      let payload: unknown;
      try {
        res = await request("https://sandbox.plaid.com" + path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, client_id, secret, access_token }),
          signal: AbortSignal.timeout(10000),
          // Older Cloudflare compatibility dates do not support redirect: "error".
          redirect: "manual",
        });

      } catch {
        throw new PublicError(502, "Falha de transporte para a Plaid Sandbox (PLD_TRANSPORT).");
      }
      // Do not follow redirects: credentials must never be forwarded to a different host.
      if (res.status >= 300 && res.status < 400)
        throw new PublicError(502, "Redirecionamento inesperado da Plaid Sandbox (PLD_REDIRECT).");
      try {
        payload = await res.json();
      } catch {
        throw new PublicError(502, "Resposta nao JSON da Plaid Sandbox (PLD_RESPONSE_" + res.status + ").");
      }
      if (res.ok) return payload;
      const error = (payload as { error_code?: unknown } | null)?.error_code;
      if (error === "PRODUCT_NOT_READY" && i < 2) {
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
        continue;
      }
      if (error === "PRODUCT_NOT_READY")
        throw new PublicError(503, "O histórico ainda está sendo preparado pela Plaid.");
      if (res.status === 429)
        throw new PublicError(503, "Limite de requisições da Plaid atingido.");
      throw new PublicError(
        502,
        "Consulta Sandbox rejeitada ou indisponível. Verifique as credenciais no servidor.",
      );
    }
    throw new PublicError(503, "Consulta temporariamente indisponível.");
  }
  return {
    async read(days: Query["days"], now = new Date()) {
      const end = date(now),
        start = date(new Date(now.getTime() - (days - 1) * 86400000));
      const accounts = accountResponse.parse(await call("/accounts/get", {})).accounts;
      if (accounts.some((a) => !["depository", "credit", "loan"].includes(a.type)))
        throw new PublicError(422, "A amostra contém tipo de conta não suportado.");
      const labels = new Map(accounts.map((a, i) => [a.account_id, "Conta " + (i + 1)]));
      if (labels.size !== accounts.length)
        throw new PublicError(502, "Contas duplicadas na resposta.");
      const tx: z.infer<typeof transactionSchema>[] = [];
      let total: number | undefined;
      let pages = 0;
      do {
        const page = pageResponse.parse(
          await call("/transactions/get", {
            start_date: start,
            end_date: end,
            options: { count: 100, offset: tx.length },
          }),
        );
        pages++;
        if (total !== undefined && total !== page.total_transactions)
          throw new PublicError(502, "Histórico alterado durante a paginação. Repita a consulta.");
        total = page.total_transactions;
        if (page.transactions.length === 0 && tx.length < total)
          throw new PublicError(502, "Página incompleta.");
        tx.push(...page.transactions);
        if (pages > 30 || tx.length > total) throw new PublicError(502, "Paginação inconsistente.");
      } while (tx.length < total);
      if (new Set(tx.map((t) => t.transaction_id)).size !== tx.length)
        throw new PublicError(502, "Transações duplicadas; repita a consulta.");
      const rows = tx.map((t) => {
        const account = labels.get(t.account_id);
        if (!account || t.date < start || t.date > end)
          throw new PublicError(502, "Transação fora do recorte autorizado.");
        const primary = t.personal_finance_category?.primary ?? "UNKNOWN";
        const category = Object.hasOwn(categories, primary)
          ? categories[primary]!
          : "Não classificado";
        const amount = cents(t.amount)!;
        return {
          account,
          date: t.date,
          category,
          amount,
          pending: t.pending,
          spend:
            amount > 0 &&
            !t.pending &&
            Object.hasOwn(categories, primary) &&
            !excluded.has(primary),
        };
      });
      return {
        start,
        end,
        consultedAt: now.toISOString(),
        pages,
        accounts: accounts.map((a) => ({
          name: labels.get(a.account_id)!,
          type: a.type,
          current: cents(a.balances.current),
          available: cents(a.balances.available),
          limit: cents(a.balances.limit),
        })),
        rows,
      };
    },
  };
}
type Snapshot = Awaited<ReturnType<ReturnType<typeof plaidClient>["read"]>>;
type SpendingRow = Snapshot["rows"][number];
function group(rows: SpendingRow[], key: (t: SpendingRow) => string) {
  const m = new Map<string, { name: string; total: number; count: number }>();
  for (const r of rows) {
    const k = key(r);
    const a = m.get(k) ?? { name: k, total: 0, count: 0 };
    a.total += r.amount;
    a.count++;
    m.set(k, a);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
export function liveReply(snapshot: Snapshot, query: Query): Reply {
  const q = norm(query.question);
  const match = q.match(/\bconta\s+(\d+)\b/);
  const account = match ? "Conta " + match[1] : undefined;
  const rows = snapshot.rows.filter((t) => !account || t.account === account);
  const selected = snapshot.accounts.filter((a) => !account || a.name === account);
  const category =
    Object.values(categories).find((c) => norm(c).length > 5 && q.includes(norm(c))) ??
    (/alimenta|comida|restaurante/.test(q) ? categories["FOOD_AND_DRINK"] : undefined);
  const spend = rows.filter((t) => t.spend && (!category || t.category === category));
  const total = spend.reduce((s, t) => s + t.amount, 0);
  const period =
    snapshot.start +
    " a " +
    snapshot.end +
    " (janela solicitada; cobertura efetiva pode ser menor)";
  const base = {
    source:
      "Plaid Sandbox — API consultada pelo backend em " +
      snapshot.consultedAt +
      "; dados fictícios; transações disponíveis na última atualização da Plaid.",
    period,
    notes: [
      "Valores em USD; saídas positivas. Gastos: saídas confirmadas classificadas, sem transferências, dívidas, entradas ou estornos. " +
        snapshot.pages +
        " página(s) consultada(s).",
    ],
  };
  const reply = (
    intent: Reply["intent"],
    text: string,
    blocks: Block[] = [],
    supported = true,
  ): Reply => ({ ...base, intent, text, blocks, supported });
  const table = (caption: string, heads: string[], rows: string[][]): Block => ({
    type: "table",
    caption,
    columns: heads.map((header) => ({ header })),
    rows,
  });
  if (/\b(pague|transfira|transfere|pix|pagar|transferir|bloqueie|contrate)\b/.test(q))
    return reply("operacao_recusada", "Somente consultas são permitidas.", [], false);
  if (account && !selected.length)
    return reply("conta_ausente", "A conta solicitada não está disponível.", [], false);
  if (/saldo|contas|divida|cartao|limite/.test(q) && !/gast|despes|transa|extrato|padro/.test(q)) {
    const acc = /divida|cartao|limite/.test(q)
      ? selected.filter((a) => a.type === "credit" || a.type === "loan")
      : selected;
    if (!acc.length)
      return reply("divida_cartao", "Não há conta de crédito ou dívida no Item consultado.");
    return {
      ...reply(
        "saldo",
        "Saldos informados pela Plaid; crédito e dívida não representam dinheiro disponível.",
        [
          table(
            "Contas e saldos",
            ["Conta", "Tipo", "Saldo atual / dívida", "Disponível / crédito", "Limite"],
            acc.map((a) => [
              a.name,
              a.type === "depository" ? "Depósito" : a.type === "credit" ? "Crédito" : "Empréstimo",
              usd(a.current),
              usd(a.available),
              usd(a.limit),
            ]),
          ),
        ],
      ),
      period: "Posição informada na consulta, não filtrada por período.",
    };
  }
  if (/padro/.test(q)) {
    const cats = group(spend, (r) => r.category),
      freq = [...cats].sort((a, b) => b.count - a.count)[0];
    const repeated = new Map<string, SpendingRow[]>();
    for (const r of spend) {
      const k = r.category + "|" + r.amount;
      repeated.set(k, [...(repeated.get(k) ?? []), r]);
    }
    const rec = [...repeated.values()]
      .filter((x) => new Set(x.map((r) => r.date.slice(0, 7))).size >= 3)
      .sort((a, b) => b.length - a.length || b[0]!.amount - a[0]!.amount)[0];
    return reply(
      "padroes",
      "Padrões calculados sobre " + spend.length + " gastos, total " + usd(total) + ".",
      [
        {
          type: "patterns",
          items: [
            {
              title: "Maior categoria por valor",
              finding: cats[0]
                ? cats[0].name + " — " + usd(cats[0].total) + " (" + pct(cats[0].total, total) + ")"
                : "Sem gastos.",
              formula: "total da categoria / total",
              scope: period,
            },
            {
              title: "Categoria mais frequente",
              finding: freq
                ? freq.name +
                  " — " +
                  freq.count +
                  " lançamentos (" +
                  pct(freq.count, spend.length) +
                  ")"
                : "Sem gastos.",
              formula: "quantidade / total de gastos",
              scope: period,
            },
            {
              title: "Repetição de valor",
              finding: rec
                ? rec[0]!.category +
                  " — " +
                  usd(rec[0]!.amount) +
                  " em " +
                  new Set(rec.map((r) => r.date.slice(0, 7))).size +
                  " meses; não identifica comerciante."
                : "Sem evidência de repetição em pelo menos três meses.",
              formula: "mesma categoria e valor em 3 meses distintos",
              scope: period,
            },
          ],
        },
      ],
    );
  }
  if (/transa|extrato|movimenta/.test(q)) {
    const latest = [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return reply(
      "transacoes",
      latest.length
        ? "Até cinco transações mais recentes no recorte."
        : "Nenhuma transação no recorte.",
      [
        table(
          "Últimas transações",
          ["Data", "Conta", "Categoria", "Valor", "Estado"],
          latest.map((t) => [
            t.date,
            t.account,
            t.category,
            usd(t.amount),
            t.pending ? "Pendente" : "Confirmada",
          ]),
        ),
      ],
    );
  }
  if (/renda|entrada/.test(q) && !/gast|despes/.test(q)) {
    const inc = rows.filter(
      (t) => !t.pending && t.amount < 0 && t.category === categories["INCOME"],
    );
    return reply(
      "renda",
      "Renda confirmada classificada: " + usd(-inc.reduce((s, t) => s + t.amount, 0)) + ".",
    );
  }
  if (/gast|despes|consumo|categoria|alimenta|compr/.test(q)) {
    const by = /mes|mensal/.test(q)
      ? (t: SpendingRow) => t.date.slice(0, 7)
      : /por conta/.test(q)
        ? (t: SpendingRow) => t.account
        : (t: SpendingRow) => t.category;
    return reply(
      "gastos_categoria",
      "Gastos confirmados: " + usd(total) + " (" + spend.length + " lançamentos).",
      [
        table(
          "Distribuição",
          ["Grupo", "Quantidade", "Valor"],
          group(spend, by).map((r) => [r.name, String(r.count), usd(r.total)]),
        ),
      ],
    );
  }
  return reply(
    "nao_suportado",
    "Posso consultar contas, saldos, transações recentes, renda, gastos e padrões. Selecione a janela de consulta.",
    [],
    false,
  );
}
export async function handlePlaidChat(
  request: Request,
  bindings: unknown,
  requester: Requester = fetch,
): Promise<Response> {
  try {
    if (request.method !== "POST") return safeJson(405, { error: "Método não permitido." });
    if (request.headers.get("origin") !== new URL(request.url).origin)
      return safeJson(403, { error: "Origem não permitida." });
    const env = readEnv(bindings),
      key = val(env, "PLAID_DEMO_ACCESS_KEY");
    // Shared owner-only lab key: never use Plaid credentials as browser authorization.
    if (key.length < 32) return safeJson(503, { error: "Modo privado não configurado." });
    const provided = request.headers.get("authorization") ?? "";
    if (
      provided.length > 512 ||
      !provided.startsWith("Bearer ") ||
      !(await equal(provided.slice(7), key))
    )
      return safeJson(401, { error: "Acesso não autorizado." });
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return safeJson(415, { error: "Formato não permitido." });
    const length = Number(request.headers.get("content-length") ?? 0);
    if (!Number.isFinite(length) || length > 4096)
      return safeJson(413, { error: "Mensagem muito longa." });
    // Read a bounded stream instead of buffering an unbounded body.
    const reader = request.body?.getReader();
    if (!reader) return safeJson(400, { error: "Mensagem ausente." });
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        size += r.value.byteLength;
        if (size > 4096) {
          await reader.cancel();
          return safeJson(413, { error: "Mensagem muito longa." });
        }
        chunks.push(r.value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return safeJson(400, { error: "JSON inválido." });
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) return safeJson(400, { error: "Pergunta ou período inválido." });
    limit();
    const query = parsed.data;
    // Reject operation requests without contacting the upstream.
    if (
      /\b(pague|transfira|transfere|pix|pagar|transferir|bloqueie|contrate)\b/.test(
        norm(query.question),
      )
    )
      return safeJson(200, {
        reply: {
          intent: "operacao_recusada",
          supported: false,
          text: "Somente consultas são permitidas.",
          blocks: [],
          notes: [],
          source: "Política local; nenhuma consulta realizada.",
          period: "Não se aplica.",
        } satisfies Reply,
      });
    const snapshot = await plaidClient(env, requester).read(query.days);
    return safeJson(200, { reply: liveReply(snapshot, query) });
  } catch (e) {
    return e instanceof PublicError
      ? safeJson(e.status, { error: e.message })
      : safeJson(502, { error: "Dados inválidos ou indisponíveis na Plaid Sandbox." });
  }
}
