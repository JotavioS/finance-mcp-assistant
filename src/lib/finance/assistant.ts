import {
  CATEGORY_LABELS,
  DEFAULT_PERIOD,
  INCOME_CATEGORY,
  MONTH_PREFIX,
  PERIOD_IDS,
  accountName,
  categoryLabel,
  direction,
  filterTransactions,
  frequentCategoryPattern,
  isConsumption,
  isSpendingCategory,
  isTransfer,
  latestTransactions,
  monthOf,
  partialMonthsIn,
  previousMonth,
  repeatedAmountPattern,
  resolvePeriod,
  spendingByAccount,
  spendingByCategory,
  spendingByMonth,
  summarizeBalances,
  topCategoryPattern,
  totalConsumption,
  totalIncome,
  type Period,
  type PeriodId,
  type SpendingRow,
} from "./calc";
import {
  ACCOUNTS,
  CONSULTED_DATE,
  DATA_SOURCE_LABEL,
  REFERENCE_DATE,
  SAMPLE_START,
  SNAPSHOT_SOURCE,
  TRANSACTIONS,
} from "./data";
import { MONTH_NAMES, formatDate, formatMonth, formatShare, formatUsd } from "./format";
import type { AccountId, CategoryId, Transaction } from "./types";

export interface ChatFilters {
  period: PeriodId;
  account: AccountId | "todas";
  category: CategoryId | "todas";
}

export const DEFAULT_FILTERS: ChatFilters = {
  period: DEFAULT_PERIOD,
  account: "todas",
  category: "todas",
};

export type Intent =
  | "contas"
  | "saldo"
  | "divida_cartao"
  | "conta_ausente"
  | "transacoes"
  | "gastos_categoria"
  | "gastos_periodo"
  | "gastos_conta"
  | "padroes"
  | "renda"
  | "transferencias"
  | "ajuda"
  | "operacao_recusada"
  | "nao_suportado";

export interface TableBlock {
  type: "table";
  caption: string;
  columns: { header: string; align?: "right" }[];
  rows: string[][];
  footer?: string[];
}
export interface StatsBlock {
  type: "stats";
  items: { label: string; value: string; hint?: string; tone?: "positive" | "debt" | "neutral" }[];
}
export interface PatternsBlock {
  type: "patterns";
  items: { title: string; finding: string; formula: string; scope: string }[];
}
export interface ListBlock {
  type: "list";
  title: string;
  items: string[];
}
export type Block = TableBlock | StatsBlock | PatternsBlock | ListBlock;

export interface Reply {
  intent: Intent;
  /** false quando a pergunta ficou sem resposta (fallback ou operação recusada). */
  supported: boolean;
  text: string;
  blocks: Block[];
  notes: string[];
  source: string;
  period: string;
}

export const SUGGESTIONS: readonly string[] = [
  "Quais são as minhas contas?",
  "Qual é o meu saldo disponível?",
  "Mostre as 5 últimas transações",
  "Quanto gastei por categoria?",
  "Gastos por mês",
  "Gastos por conta",
  "Quanto gastei com alimentação?",
  "Quais são meus padrões de gastos?",
];

const POSITION = `Posição informada pela ${SNAPSHOT_SOURCE} na consulta de ${formatDate(CONSULTED_DATE)}`;

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Leitura de filtros escritos na pergunta ----------

const MONTH_IDS = PERIOD_IDS.filter((id) => id.startsWith(MONTH_PREFIX));
const monthId = (yearMonth: string): PeriodId | null =>
  MONTH_IDS.find((id) => id === `${MONTH_PREFIX}${yearMonth}`) ?? null;

export function detectPeriod(q: string): PeriodId | null {
  if (/\b(7 dias|sete dias|ultima semana|esta semana|essa semana)\b/.test(q)) return "ultimos_7_dias";
  if (/\b(90 dias|noventa dias|tres meses|3 meses|trimestre)\b/.test(q)) return "ultimos_90_dias";
  if (/\b(30 dias|trinta dias)\b/.test(q)) return "ultimos_30_dias";
  const current = monthOf(REFERENCE_DATE);
  if (/\b(mes passado|mes anterior|ultimo mes)\b/.test(q)) return monthId(previousMonth(current));
  if (/\b(este mes|esse mes|mes atual|neste mes|nesse mes)\b/.test(q)) return monthId(current);
  // Meses cobertos pelo snapshot, pelo nome: "em outubro".
  for (const id of MONTH_IDS) {
    const name = MONTH_NAMES[Number(id.slice(-2)) - 1];
    if (name && new RegExp(`\\b${normalize(name)}\\b`).test(q)) return id;
  }
  if (/\b(tudo|toda a amostra|todo o periodo|desde o inicio|historico completo)\b/.test(q)) return "tudo";
  return null;
}

export function detectAccount(q: string): AccountId | null {
  for (const account of ACCOUNTS) {
    if (q.includes(normalize(account.name))) return account.id;
  }
  if (/\bcorrente\b/.test(q)) return ACCOUNTS.find((a) => a.subtype === "checking")?.id ?? null;
  return null;
}

const CATEGORY_WORDS: readonly [RegExp, CategoryId][] = [
  [/\b(alimentacao|comida|bebidas?|restaurantes?|mercado|supermercado|cafe|fast-food)\b/, "alimentacao_e_bebidas"],
  [/\b(transportes?|combustivel|gasolina|taxi)\b/, "transporte"],
  [/\b(moradia|aluguel|contas de consumo)\b/, "aluguel_e_contas_de_consumo"],
  [/\b(entretenimento|lazer|eventos?)\b/, "entretenimento"],
  [/\b(compras)\b/, "compras_em_geral"],
  [/\b(saude)\b/, "saude"],
  [/\b(viagem|viagens|hospedagem)\b/, "viagens"],
  [/\b(cuidados pessoais)\b/, "cuidados_pessoais"],
  [/\b(servicos)\b/, "servicos_gerais"],
  [/\b(melhorias|reformas?)\b/, "melhorias_na_casa"],
  [/\b(governo|sem fins lucrativos)\b/, "governo_e_organizacoes_sem_fins_lucrativos"],
];

/** Só devolve categorias que existem no snapshot. */
export function detectCategory(q: string): CategoryId | null {
  for (const [pattern, category] of CATEGORY_WORDS) {
    if (category in CATEGORY_LABELS && pattern.test(q)) return category;
  }
  return null;
}

const ASKS = /\b(quanto|quantos|quantas|qual|quais|mostre|mostrar|liste|listar|veja|ver|exiba|exibir|como|historico)\b/;
const OPERATION =
  /\b(transfira|transferir|pague|pagar|envie|enviar|mande|mandar|faca|fazer|bloqueie|bloquear|desbloqueie|cancele|cancelar|invista|investir|saque|sacar|deposite|depositar|contrate|contratar|agende|agendar|pix|emprestimo)\b/;
const CREDIT = /\b(dividas?|faturas?|devo|limite|cartao|cartoes|credito)\b/;
const MISSING_ACCOUNT = /\b(poupanca|investimentos?)\b/;

export function detectIntent(q: string): Intent {
  if (q === "") return "nao_suportado";
  if (OPERATION.test(q) && !ASKS.test(q)) return "operacao_recusada";
  if (CREDIT.test(q)) return "divida_cartao";
  if (MISSING_ACCOUNT.test(q)) return "conta_ausente";
  if (/\b(padrao|padroes|habitos?|insights?|tendencias?)\b/.test(q)) return "padroes";
  if (/\b(ajuda|o que voce (faz|sabe|pode)|como funciona|exemplos?)\b/.test(q)) return "ajuda";
  if (/\b(gast\w*|despesas?|consumo|consumi|categorias?)\b/.test(q)) {
    if (/\b(por conta|cada conta|conta a conta)\b/.test(q)) return "gastos_conta";
    if (/\b(por mes|por periodo|mensal|mensais|mes a mes|cada mes)\b/.test(q)) return "gastos_periodo";
    return "gastos_categoria";
  }
  if (/\b(transac\w*|extrato|lancamentos?|movimentac\w*)\b/.test(q)) return "transacoes";
  if (/\btransferencias?\b/.test(q)) return "transferencias";
  if (/\b(renda|receitas?|salario|entradas?|recebi|ganhei|rendimentos?)\b/.test(q)) return "renda";
  if (/\bcontas?\b/.test(q) && !/\bsaldos?\b/.test(q)) return "contas";
  if (/\b(saldo|saldos|disponivel|quanto tenho|dinheiro)\b/.test(q)) return "saldo";
  return "nao_suportado";
}

// ---------- Blocos reutilizáveis ----------

function transactionRows(transactions: readonly Transaction[]): string[][] {
  return transactions.map((tx) => [
    formatDate(tx.date),
    tx.description,
    categoryLabel(tx.category),
    accountName(tx.accountId),
    direction(tx) === "saida" ? "Saída" : "Entrada",
    formatUsd(tx.amountCents),
    tx.pending ? "Pendente" : "Lançada",
    tx.includedInSpending ? "Sim" : "Não",
  ]);
}

const TRANSACTION_COLUMNS: TableBlock["columns"] = [
  { header: "Data" },
  { header: "Descrição" },
  { header: "Categoria" },
  { header: "Conta" },
  { header: "Sentido" },
  { header: "Valor (sinal Plaid)", align: "right" },
  { header: "Situação" },
  { header: "Entra nos gastos" },
];

const SIGN_NOTE = "Sinal Plaid: valor positivo = saída da conta; valor negativo = entrada.";
const SANITIZED_NOTE =
  "As descrições foram sanitizadas: mostram a categoria ou subcategoria, não o nome de um estabelecimento.";
const INCLUDED_TOTAL = TRANSACTIONS.filter(isConsumption).length;
const CONSUMPTION_NOTE = `Gastos somam só os lançamentos marcados como incluídos nos gastos no snapshot (${INCLUDED_TOTAL} de ${TRANSACTIONS.length}). Lançamento pendente, renda e transferências recebidas ficam fora, e nenhuma entrada é subtraída do total.`;

/** Aviso de cobertura parcial quando o período toca um mês incompleto do snapshot. */
function coverageNotes(period: Period): string[] {
  const parts = partialMonthsIn(period).map((month) => {
    const from = `${month}-01` < SAMPLE_START ? `a partir de ${formatDate(SAMPLE_START)}` : "";
    const to = monthOf(REFERENCE_DATE) === month ? `até ${formatDate(REFERENCE_DATE)}` : "";
    return `${formatMonth(month)} (${[from, to].filter(Boolean).join(" e ")})`;
  });
  return parts.length === 0
    ? []
    : [
        `Cobertura parcial: ${parts.join(" e ")}. Totais desses meses não são comparáveis aos de um mês completo.`,
      ];
}

function spendingTable<K extends string>(
  caption: string,
  header: string,
  rows: readonly SpendingRow<K>[],
  totalCents: number,
): TableBlock {
  return {
    type: "table",
    caption,
    columns: [
      { header },
      { header: "Lançamentos", align: "right" },
      { header: "Total", align: "right" },
      { header: "Participação", align: "right" },
    ],
    rows: rows.map((row) => [
      row.label,
      String(row.count),
      formatUsd(row.totalCents),
      formatShare(row.shareBp),
    ]),
    footer: [
      "Total de gastos",
      String(rows.reduce((t, r) => t + r.count, 0)),
      formatUsd(totalCents),
      rows.length > 0 ? "100,00%" : "—",
    ],
  };
}

function describeFilters(account: AccountId | "todas", category: CategoryId | "todas"): string {
  const parts: string[] = [];
  if (account !== "todas") parts.push(`conta ${accountName(account)}`);
  if (category !== "todas") parts.push(`categoria ${categoryLabel(category)}`);
  return parts.length > 0 ? ` Filtros: ${parts.join(" e ")}.` : "";
}

function joinNames(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

const SUBTYPE_LABELS: Record<string, string> = { checking: "corrente", savings: "poupança" };
const accountKind = (subtype: string) => SUBTYPE_LABELS[subtype] ?? subtype;
const ACCOUNT_LIST = joinNames(ACCOUNTS.map((a) => `${a.name} (${accountKind(a.subtype)})`));

// ---------- Resposta ----------

export function answer(question: string, filters: ChatFilters = DEFAULT_FILTERS): Reply {
  const q = normalize(question);
  const intent = detectIntent(q);
  const period = resolvePeriod(detectPeriod(q) ?? filters.period);
  const account = detectAccount(q) ?? filters.account;
  const category = detectCategory(q) ?? filters.category;

  const base: Omit<Reply, "text" | "period"> = {
    intent,
    source: DATA_SOURCE_LABEL,
    supported: true,
    blocks: [],
    notes: [],
  };
  const scoped = filterTransactions(TRANSACTIONS, { period, accountId: account, category });
  const empty = (): Reply => ({
    ...base,
    period: period.label,
    text: `Não encontrei transações no snapshot para ${period.label}.${describeFilters(account, category)} Ajuste os filtros ou escolha outro período.`,
  });

  switch (intent) {
    case "contas":
      return { ...base, ...accountsReply() };
    case "saldo":
      return { ...base, ...balanceReply() };
    case "divida_cartao":
      return {
        ...base,
        period: POSITION,
        text: `Não há conta de crédito no Item consultado na ${SNAPSHOT_SOURCE}: ele tem apenas ${ACCOUNT_LIST}. Por isso dívida, fatura e limite de cartão não se aplicam, e não vou estimar nenhum valor.`,
        notes: ["Sem conta de crédito, nenhum valor de cartão é somado nem descontado do saldo disponível."],
      };
    case "conta_ausente":
      return {
        ...base,
        period: POSITION,
        text: `Não há conta de poupança nem de investimento no Item consultado na ${SNAPSHOT_SOURCE}: ele tem apenas ${ACCOUNT_LIST}. Não vou estimar nenhum valor para contas que não existem no snapshot.`,
      };
    case "transacoes": {
      if (scoped.length === 0) return empty();
      const latest = latestTransactions(scoped, 5);
      return {
        ...base,
        period: period.label,
        text: `Estas são as ${latest.length === 5 ? "5 últimas transações" : `${latest.length} transações encontradas`} em ${period.label}, da mais recente para a mais antiga.${describeFilters(account, category)}`,
        blocks: [
          {
            type: "table",
            caption: `Últimas transações (${latest.length} de ${scoped.length} no período)`,
            columns: TRANSACTION_COLUMNS,
            rows: transactionRows(latest),
          },
        ],
        notes: [
          SIGN_NOTE,
          "Em datas iguais, vale a ordem original do snapshot.",
          "Transações pendentes aparecem na lista, mas não entram nos totais de gastos.",
          SANITIZED_NOTE,
        ],
      };
    }
    case "gastos_categoria":
    case "gastos_conta":
    case "gastos_periodo": {
      if (category !== "todas" && !isSpendingCategory(category)) {
        return {
          ...base,
          period: period.label,
          text: `${categoryLabel(category)} não tem lançamentos incluídos nos gastos no snapshot, por isso não entra em gastos. Pergunte por "renda" ou "transferências" para ver esses valores.`,
        };
      }
      const total = totalConsumption(scoped);
      const rows =
        intent === "gastos_conta"
          ? spendingByAccount(scoped)
          : intent === "gastos_periodo"
            ? spendingByMonth(scoped)
            : spendingByCategory(scoped);
      if (rows.length === 0) return empty();
      const dimension =
        intent === "gastos_conta" ? "conta" : intent === "gastos_periodo" ? "mês" : "categoria";
      const [top] = intent === "gastos_periodo" ? [...rows].sort((a, b) => b.totalCents - a.totalCents) : rows;
      const highlight =
        top && rows.length > 1
          ? ` O maior valor é ${top.label}, com ${formatUsd(top.totalCents)} (${formatShare(top.shareBp)}).`
          : "";
      const count = rows.reduce((t, r) => t + r.count, 0);
      return {
        ...base,
        period: period.label,
        text: `Seus gastos em ${period.label} foram de ${formatUsd(total)} em ${count} ${count === 1 ? "lançamento" : "lançamentos"}, divididos por ${dimension} abaixo.${highlight}${describeFilters(account, category)}`,
        blocks: [
          spendingTable(
            `Gastos por ${dimension}`,
            dimension.charAt(0).toUpperCase() + dimension.slice(1),
            rows,
            total,
          ),
        ],
        notes: [CONSUMPTION_NOTE, ...coverageNotes(period)],
      };
    }
    case "padroes":
      return { ...base, ...patternsReply(period, account, category) };
    case "renda": {
      const incomeTxs = filterTransactions(TRANSACTIONS, { period, accountId: account }).filter(
        (tx) => tx.category === INCOME_CATEGORY,
      );
      if (incomeTxs.length === 0) return empty();
      return {
        ...base,
        period: period.label,
        text: `Você recebeu ${formatUsd(totalIncome(incomeTxs))} de renda em ${period.label}.${describeFilters(account, "todas")}`,
        blocks: [
          {
            type: "table",
            caption: "Entradas de renda",
            columns: TRANSACTION_COLUMNS,
            rows: transactionRows(latestTransactions(incomeTxs, incomeTxs.length)),
          },
        ],
        notes: [SIGN_NOTE, "Renda não é subtraída dos gastos; transferências recebidas não contam como renda.", ...coverageNotes(period)],
      };
    }
    case "transferencias": {
      const moves = filterTransactions(TRANSACTIONS, { period, accountId: account }).filter(isTransfer);
      if (moves.length === 0) return empty();
      const received = -moves.filter((tx) => tx.amountCents < 0).reduce((t, tx) => t + tx.amountCents, 0);
      const sent = moves.filter((tx) => tx.amountCents > 0).reduce((t, tx) => t + tx.amountCents, 0);
      return {
        ...base,
        period: period.label,
        text: `Em ${period.label}, as transferências recebidas somam ${formatUsd(received)} e as enviadas somam ${formatUsd(sent)}. Transferências não são gasto nem renda.${describeFilters(account, "todas")}`,
        blocks: [
          {
            type: "table",
            caption: "Transferências",
            columns: TRANSACTION_COLUMNS,
            rows: transactionRows(latestTransactions(moves, moves.length)),
          },
        ],
        notes: [SIGN_NOTE, "O snapshot não traz pagamentos de dívida: não há conta de crédito no Item consultado."],
      };
    }
    case "ajuda":
      return {
        ...base,
        period: "Não se aplica",
        text: `Respondo perguntas de consulta sobre o snapshot fictício da ${SNAPSHOT_SOURCE}: contas, saldos, transações, gastos e padrões. Só leio dados já importados; não consulto a Plaid em tempo real e não movimento dinheiro.`,
        blocks: [{ type: "list", title: "Perguntas que eu entendo", items: [...SUGGESTIONS] }],
        notes: ["Você pode escrever o período na pergunta, como \"em outubro\" ou \"nos últimos 30 dias\"."],
      };
    case "operacao_recusada":
      return {
        ...base,
        supported: false,
        period: "Não se aplica",
        text: "Não executo operações bancárias. Este ambiente é demonstrativo e só lê um snapshot de dados fictícios: não transfiro, pago, bloqueio nem contrato nada. Posso mostrar saldos, transações e gastos.",
      };
    case "nao_suportado":
      return {
        ...base,
        supported: false,
        period: "Não se aplica",
        text: "Ainda não sei responder a essa pergunta e prefiro não inventar um valor. Nesta etapa eu respondo sobre contas, saldos, últimas transações, gastos por categoria, período ou conta, renda, transferências e padrões de gastos.",
        blocks: [{ type: "list", title: "Tente uma destas", items: SUGGESTIONS.slice(0, 5) }],
      };
  }
}

type ReplyBody = Pick<Reply, "text" | "blocks" | "notes" | "period">;

const BALANCE_NOTE =
  "Saldos exibidos como a Plaid informou na consulta: o aplicativo não deriva saldo de abertura nem desconta pendências de novo.";

function accountsReply(): ReplyBody {
  const credit = summarizeBalances().creditAccounts;
  return {
    period: POSITION,
    text: `O Item consultado na ${SNAPSHOT_SOURCE} tem ${ACCOUNTS.length} ${ACCOUNTS.length === 1 ? "conta" : "contas"}: ${ACCOUNT_LIST}.${credit === 0 ? " Não há conta de crédito, então dívida e limite de cartão não se aplicam." : ""}`,
    blocks: [
      {
        type: "table",
        caption: "Contas",
        columns: [
          { header: "Conta" },
          { header: "Tipo" },
          { header: "Moeda" },
          { header: "Saldo atual", align: "right" },
          { header: "Disponível", align: "right" },
        ],
        rows: ACCOUNTS.map((a) => [
          a.name,
          a.type === "credit" ? "Crédito" : `Depósito (${accountKind(a.subtype)})`,
          a.currency,
          formatUsd(a.currentCents),
          formatUsd(a.availableCents),
        ]),
      },
    ],
    notes: [BALANCE_NOTE, "O rótulo da conta é local e sanitizado; nenhum identificador da Plaid é exibido."],
  };
}

function balanceReply(): ReplyBody {
  const s = summarizeBalances();
  const deposits = ACCOUNTS.filter((a) => a.type === "depository");
  const where = joinNames(deposits.map((a) => a.name));
  return {
    period: POSITION,
    text: `Você tem ${formatUsd(s.depositAvailableCents)} disponíveis em ${where} (saldo atual de ${formatUsd(s.depositCurrentCents)}). Dívida de cartão: não se aplica, porque não há conta de crédito no Item consultado.`,
    blocks: [
      {
        type: "stats",
        items: [
          { label: "Saldo disponível", value: formatUsd(s.depositAvailableCents), hint: where, tone: "positive" },
          { label: "Saldo atual", value: formatUsd(s.depositCurrentCents), hint: where, tone: "neutral" },
          { label: "Dívida do cartão", value: "Não se aplica", hint: "Sem conta de crédito no Item", tone: "neutral" },
        ],
      },
      {
        type: "table",
        caption: "Saldo por conta",
        columns: [
          { header: "Conta" },
          { header: "Saldo atual", align: "right" },
          { header: "Disponível", align: "right" },
        ],
        rows: deposits.map((a) => [a.name, formatUsd(a.currentCents), formatUsd(a.availableCents)]),
        footer: ["Total", formatUsd(s.depositCurrentCents), formatUsd(s.depositAvailableCents)],
      },
    ],
    notes: [BALANCE_NOTE],
  };
}

function patternsReply(
  period: Period,
  account: AccountId | "todas",
  category: CategoryId | "todas",
): ReplyBody {
  const scoped = filterTransactions(TRANSACTIONS, { period, accountId: account, category });
  const top = topCategoryPattern(scoped);
  const frequent = frequentCategoryPattern(scoped);
  const repeated = repeatedAmountPattern(scoped);
  const months = [...new Set(scoped.filter(isConsumption).map((tx) => monthOf(tx.date)))];
  const scope = `${period.label}, ${account === "todas" ? "todas as contas" : accountName(account)}, ${category === "todas" ? "todas as categorias" : `categoria ${categoryLabel(category)}`}`;
  const noSpending = "Sem suporte neste recorte: não há lançamentos incluídos nos gastos.";
  const filtered = account !== "todas" || category !== "todas" || period.id !== "tudo";

  return {
    period: period.label,
    text: `Calculei três padrões de gastos sobre ${filtered ? "o recorte dos filtros" : "toda a amostra"}. Cada um mostra a regra usada, para que você possa refazer a conta.${describeFilters(account, category)}`,
    blocks: [
      {
        type: "patterns",
        items: [
          {
            title: "1. Categoria que concentra o valor",
            finding: top
              ? `${top.label} soma ${formatUsd(top.totalCents)} em ${top.count} ${top.count === 1 ? "lançamento" : "lançamentos"}: ${formatShare(top.shareBp)} dos ${formatUsd(top.consumptionCents)} gastos no recorte.`
              : noSpending,
            formula: "total da categoria ÷ total de gastos do recorte",
            scope,
          },
          {
            title: "2. Categoria mais frequente",
            finding: frequent
              ? `${frequent.label} aparece em ${frequent.count} de ${frequent.totalCount} lançamentos de gasto (${formatShare(frequent.shareBp)}), somando ${formatUsd(frequent.totalCents)}.`
              : noSpending,
            formula: "lançamentos da categoria ÷ lançamentos de gasto do recorte",
            scope,
          },
          {
            title: "3. Repetição exata de valor",
            finding: repeated
              ? `O valor exato de ${formatUsd(repeated.amountCents)} em ${repeated.label} aparece em ${joinNames(repeated.months.map(formatMonth))}: ${repeated.count} lançamentos, ${formatUsd(repeated.totalCents)} no total. Isso mostra repetição de valor, não de comerciante: as descrições são sanitizadas por categoria.`
              : scoped.some(isConsumption)
                ? months.length < 2
                  ? "Sem suporte neste recorte: ele cobre gastos de um único mês, e a regra exige o mesmo valor em pelo menos 2 meses."
                  : "Sem suporte neste recorte: nenhum valor exato se repete na mesma categoria em 2 meses distintos."
                : noSpending,
            formula:
              "mesmo valor em centavos, na mesma categoria, em pelo menos 2 meses distintos; vence a maior soma",
            scope,
          },
        ],
      },
    ],
    notes: [CONSUMPTION_NOTE, ...coverageNotes(period)],
  };
}

export const FILTER_OPTIONS = {
  accounts: ACCOUNTS.map((account) => ({ value: account.id, label: account.name })),
};