/** Identificador local da conta, derivado do rótulo sanitizado (ex.: "conta_1"). Não é ID da Plaid. */
export type AccountId = string;

/** Identificador local da categoria, derivado do rótulo em pt-BR (ex.: "alimentacao_e_bebidas"). */
export type CategoryId = string;

export interface Account {
  id: AccountId;
  name: string;
  type: "depository" | "credit";
  subtype: string;
  currency: string;
  /** Saldo atual informado pela Plaid Sandbox na consulta. Não é recalculado pelo app. */
  currentCents: number;
  /** Saldo disponível informado pela Plaid Sandbox na consulta. Pendências não são deduzidas de novo. */
  availableCents: number;
}

export interface Transaction {
  /** ID local sequencial na ordem original do snapshot (txn_001 é o primeiro registro). */
  id: string;
  accountId: AccountId;
  /** Data ISO (AAAA-MM-DD). */
  date: string;
  category: CategoryId;
  /** Descrição sanitizada: nome de categoria ou subcategoria, nunca de estabelecimento. */
  description: string;
  /** Centavos inteiros em USD. Sinal Plaid: positivo = saída, negativo = entrada. */
  amountCents: number;
  pending: boolean;
  /** Marcação do snapshot: true quando o lançamento entra nos gastos. */
  includedInSpending: boolean;
}