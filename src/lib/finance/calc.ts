import { ACCOUNTS, CATEGORY_LABELS, REFERENCE_DATE, SAMPLE_START, TRANSACTIONS } from "./data";
import { formatDate, formatMonth } from "./format";
import type { Account, AccountId, CategoryId, Transaction } from "./types";

export { CATEGORY_LABELS };

// ---------- Categorias e marcações ----------

export function categoryLabel(category: CategoryId): string {
  return CATEGORY_LABELS[category] ?? category;
}

/**
 * Gasto: somente o que o snapshot marcou como incluído nos gastos. Pendentes, renda e
 * transferências chegam marcados como não incluídos; nenhuma entrada é subtraída do total.
 */
export function isConsumption(tx: Transaction): boolean {
  return tx.includedInSpending;
}

export const INCOME_CATEGORY: CategoryId = "renda";

export function isIncome(tx: Transaction): boolean {
  return !tx.pending && tx.category === INCOME_CATEGORY;
}

export function isTransfer(tx: Transaction): boolean {
  return tx.category.startsWith("transferencias");
}

/** Categoria que tem ao menos um lançamento incluído nos gastos na amostra. */
export function isSpendingCategory(
  category: CategoryId,
  transactions: readonly Transaction[] = TRANSACTIONS,
): boolean {
  return transactions.some((tx) => tx.category === category && tx.includedInSpending);
}

/** Sinal Plaid: positivo = dinheiro saindo da conta; negativo = dinheiro entrando. */
export function direction(tx: Transaction): "saida" | "entrada" {
  return tx.amountCents > 0 ? "saida" : "entrada";
}

// ---------- Datas e períodos ----------

export function addDays(iso: string, days: number): string {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

function lastDayOfMonth(yearMonth: string): string {
  const [year = 0, month = 1] = yearMonth.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

export function previousMonth(yearMonth: string): string {
  const [year = 0, month = 1] = yearMonth.split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

/** Meses com ao menos um lançamento, do mais antigo ao mais recente. */
export function sampleMonths(transactions: readonly Transaction[] = TRANSACTIONS): string[] {
  return [...new Set(transactions.map((tx) => monthOf(tx.date)))].sort();
}

/** Mês cujo calendário não está inteiro dentro da cobertura do snapshot. */
export function isPartialMonth(yearMonth: string): boolean {
  return `${yearMonth}-01` < SAMPLE_START || lastDayOfMonth(yearMonth) > REFERENCE_DATE;
}

export type PeriodId = string;
export const MONTH_PREFIX = "mes_";
const RELATIVE_PERIODS = ["ultimos_7_dias", "ultimos_30_dias", "ultimos_90_dias"] as const;

/** Presets derivados do histórico: toda a amostra, janelas relativas e cada mês coberto. */
export const PERIOD_IDS: readonly PeriodId[] = [
  "tudo",
  ...RELATIVE_PERIODS,
  ...sampleMonths()
    .reverse()
    .map((month) => `${MONTH_PREFIX}${month}`),
];
export const DEFAULT_PERIOD: PeriodId = "tudo";

export interface Period {
  id: PeriodId;
  label: string;
  /** Limites inclusivos, em AAAA-MM-DD, sempre dentro da cobertura do snapshot. */
  start: string;
  end: string;
}

/** Resolve um preset; ids desconhecidos voltam para toda a amostra. Limites são cortados na cobertura. */
export function resolvePeriod(id: PeriodId): Period {
  const range = (periodId: PeriodId, start: string, end: string, name: string): Period => {
    const from = start < SAMPLE_START ? SAMPLE_START : start;
    const to = end > REFERENCE_DATE ? REFERENCE_DATE : end;
    return { id: periodId, start: from, end: to, label: `${name} (${formatDate(from)} a ${formatDate(to)})` };
  };
  if (id === "ultimos_7_dias") return range(id, addDays(REFERENCE_DATE, -6), REFERENCE_DATE, "Últimos 7 dias");
  if (id === "ultimos_30_dias") return range(id, addDays(REFERENCE_DATE, -29), REFERENCE_DATE, "Últimos 30 dias");
  if (id === "ultimos_90_dias") return range(id, addDays(REFERENCE_DATE, -89), REFERENCE_DATE, "Últimos 90 dias");
  if (id.startsWith(MONTH_PREFIX) && PERIOD_IDS.includes(id)) {
    const month = id.slice(MONTH_PREFIX.length);
    const name = formatMonth(month);
    const title = name.charAt(0).toUpperCase() + name.slice(1);
    return range(id, `${month}-01`, lastDayOfMonth(month), isPartialMonth(month) ? `${title}, cobertura parcial` : title);
  }
  return range("tudo", SAMPLE_START, REFERENCE_DATE, "Toda a amostra");
}

/** Meses de cobertura parcial que o período toca; vazio quando todos estão completos. */
export function partialMonthsIn(period: Period): string[] {
  return sampleMonths().filter(
    (month) => isPartialMonth(month) && `${month}-01` <= period.end && lastDayOfMonth(month) >= period.start,
  );
}

// ---------- Filtros ----------

export interface TransactionFilter {
  period: Period;
  accountId?: AccountId | "todas";
  category?: CategoryId | "todas";
}

export function filterTransactions(
  transactions: readonly Transaction[],
  filter: TransactionFilter,
): Transaction[] {
  return transactions.filter(
    (tx) =>
      tx.date >= filter.period.start &&
      tx.date <= filter.period.end &&
      (filter.accountId === undefined ||
        filter.accountId === "todas" ||
        tx.accountId === filter.accountId) &&
      (filter.category === undefined ||
        filter.category === "todas" ||
        tx.category === filter.category),
  );
}

/** Mais recentes primeiro; em empate de data vale a ordem original do snapshot (ordenação estável). */
export function latestTransactions(transactions: readonly Transaction[], count: number): Transaction[] {
  return [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, count);
}

// ---------- Saldos ----------

export function accountName(id: AccountId): string {
  return ACCOUNTS.find((account) => account.id === id)?.name ?? id;
}

export interface BalanceSummary {
  /** Soma do saldo atual das contas de depósito, como informado pela Plaid. */
  depositCurrentCents: number;
  /** Soma do saldo disponível das contas de depósito, como informado pela Plaid. */
  depositAvailableCents: number;
  /** Quantidade de contas de crédito no Item. Sem conta de crédito, dívida não se aplica. */
  creditAccounts: number;
}

/** Só soma o que a Plaid informou: não deriva saldo de abertura nem desconta pendências. */
export function summarizeBalances(accounts: readonly Account[] = ACCOUNTS): BalanceSummary {
  const deposits = accounts.filter((a) => a.type === "depository");
  return {
    depositCurrentCents: deposits.reduce((t, a) => t + a.currentCents, 0),
    depositAvailableCents: deposits.reduce((t, a) => t + a.availableCents, 0),
    creditAccounts: accounts.length - deposits.length,
  };
}

// ---------- Gastos ----------

function sum(transactions: readonly Transaction[]): number {
  return transactions.reduce((total, tx) => total + tx.amountCents, 0);
}

export function totalConsumption(transactions: readonly Transaction[]): number {
  return sum(transactions.filter(isConsumption));
}

/** Renda recebida, como valor positivo. */
export function totalIncome(transactions: readonly Transaction[]): number {
  return -sum(transactions.filter(isIncome));
}

/** Parte em pontos-base (10000 = 100%), com divisão arredondada. */
export function shareBasisPoints(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part * 10000) / whole);
}

export interface SpendingRow<K extends string> {
  key: K;
  label: string;
  totalCents: number;
  count: number;
  shareBp: number;
}

function groupSpending<K extends string>(
  transactions: readonly Transaction[],
  keyOf: (tx: Transaction) => K,
  labelOf: (key: K) => string,
): SpendingRow<K>[] {
  const consumption = transactions.filter(isConsumption);
  const total = sum(consumption);
  const groups = new Map<K, { totalCents: number; count: number }>();
  for (const tx of consumption) {
    const key = keyOf(tx);
    const group = groups.get(key) ?? { totalCents: 0, count: 0 };
    group.totalCents += tx.amountCents;
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.entries()].map(([key, group]) => ({
    key,
    label: labelOf(key),
    totalCents: group.totalCents,
    count: group.count,
    shareBp: shareBasisPoints(group.totalCents, total),
  }));
}

export function spendingByCategory(transactions: readonly Transaction[]): SpendingRow<CategoryId>[] {
  return groupSpending(transactions, (tx) => tx.category, categoryLabel).sort(
    (a, b) => b.totalCents - a.totalCents || a.label.localeCompare(b.label),
  );
}

export function spendingByAccount(transactions: readonly Transaction[]): SpendingRow<AccountId>[] {
  return groupSpending(transactions, (tx) => tx.accountId, accountName).sort(
    (a, b) => b.totalCents - a.totalCents,
  );
}

export function spendingByMonth(transactions: readonly Transaction[]): SpendingRow<string>[] {
  return groupSpending(transactions, (tx) => monthOf(tx.date), formatMonth).sort((a, b) =>
    a.key.localeCompare(b.key),
  );
}

// ---------- Padrões de gastos (sempre sobre o recorte recebido) ----------

export interface TopCategoryPattern {
  category: CategoryId;
  label: string;
  totalCents: number;
  /** Lançamentos da categoria incluídos nos gastos. */
  count: number;
  consumptionCents: number;
  shareBp: number;
}

/** Padrão 1: categoria com maior valor de gastos no recorte. */
export function topCategoryPattern(transactions: readonly Transaction[]): TopCategoryPattern | null {
  const [top] = spendingByCategory(transactions);
  if (!top || top.totalCents <= 0) return null;
  return {
    category: top.key,
    label: top.label,
    totalCents: top.totalCents,
    count: top.count,
    consumptionCents: totalConsumption(transactions),
    shareBp: top.shareBp,
  };
}

export interface FrequentCategoryPattern {
  category: CategoryId;
  label: string;
  count: number;
  /** Total de lançamentos incluídos nos gastos no recorte. */
  totalCount: number;
  /** Participação na quantidade de lançamentos, em pontos-base. */
  shareBp: number;
  totalCents: number;
}

/** Padrão 2: categoria com mais lançamentos de gasto no recorte (empate: maior valor). */
export function frequentCategoryPattern(
  transactions: readonly Transaction[],
): FrequentCategoryPattern | null {
  const rows = spendingByCategory(transactions);
  const [top] = [...rows].sort((a, b) => b.count - a.count || b.totalCents - a.totalCents);
  if (!top) return null;
  const totalCount = rows.reduce((t, r) => t + r.count, 0);
  return {
    category: top.key,
    label: top.label,
    count: top.count,
    totalCount,
    shareBp: shareBasisPoints(top.count, totalCount),
    totalCents: top.totalCents,
  };
}

export interface RepeatedAmountPattern {
  category: CategoryId;
  label: string;
  amountCents: number;
  /** Meses distintos (AAAA-MM) em que o valor exato aparece, em ordem cronológica. */
  months: string[];
  count: number;
  totalCents: number;
}

/**
 * Padrão 3: repetição exata de valor. Agrupa os gastos por categoria e valor em centavos e
 * exige o mesmo valor em pelo menos 2 meses distintos; vence o grupo de maior soma. Não afirma
 * recorrência de comerciante: as descrições do snapshot são sanitizadas por categoria.
 */
export function repeatedAmountPattern(
  transactions: readonly Transaction[],
): RepeatedAmountPattern | null {
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions.filter(isConsumption)) {
    const key = `${tx.category}|${tx.amountCents}`;
    groups.set(key, [...(groups.get(key) ?? []), tx]);
  }
  let best: RepeatedAmountPattern | null = null;
  for (const list of groups.values()) {
    const first = list[0];
    const months = [...new Set(list.map((tx) => monthOf(tx.date)))].sort();
    if (!first || months.length < 2) continue;
    const totalCents = sum(list);
    if (
      best === null ||
      totalCents > best.totalCents ||
      (totalCents === best.totalCents && first.amountCents > best.amountCents)
    ) {
      best = {
        category: first.category,
        label: categoryLabel(first.category),
        amountCents: first.amountCents,
        months,
        count: list.length,
        totalCents,
      };
    }
  }
  return best;
}