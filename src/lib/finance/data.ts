import snapshot from "./finance-mcp-assistant-plaid-sandbox.json";
import type { Account, Transaction } from "./types";

/**
 * Snapshot sanitizado de dados FICTÍCIOS da Plaid Sandbox, consultado pelo autor via API e
 * exportado localmente. O app só lê este arquivo embutido: não consulta a Plaid em tempo real
 * e não tem conexão MCP. O arquivo não contém segredo, token nem ID da Plaid.
 */

/** Remove acentos e troca o que não é letra ou número por "_": "Conta 1" -> "conta_1". */
export function slugify(label: string): string {
  return label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function fail(message: string): never {
  throw new Error(`Snapshot inválido: ${message}`);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const SNAPSHOT_SOURCE: string = snapshot.source;
/** Instante da consulta à Plaid Sandbox, como veio no snapshot (ISO 8601, UTC). */
export const CONSULTED_AT: string = snapshot.consulted_at;
export const CONSULTED_DATE = CONSULTED_AT.slice(0, 10);
/** Primeiro e último dia cobertos pelo histórico do snapshot. */
export const SAMPLE_START: string = snapshot.coverage.inicio;
/** Data de referência explícita: "hoje" para todos os períodos relativos. */
export const REFERENCE_DATE: string = snapshot.coverage.fim;
/** O snapshot declara que o histórico veio completo e em quantas páginas. */
export const SNAPSHOT_COMPLETE: boolean = snapshot.complete;
export const SNAPSHOT_PAGES: number = snapshot.pages;

const [refYear = "", refMonth = "", refDay = ""] = CONSULTED_DATE.split("-");
export const DATA_SOURCE_LABEL = `Snapshot sanitizado da ${SNAPSHOT_SOURCE} (dados fictícios), consultado pelo autor via API em ${refDay}/${refMonth}/${refYear} e embutido no app — sem consulta em tempo real nem conexão MCP`;

export const ACCOUNTS: readonly Account[] = snapshot.accounts.map((account) => {
  if (!Number.isInteger(account.current_cents) || !Number.isInteger(account.available_cents)) {
    fail(`saldo da conta "${account.label}" não está em centavos inteiros`);
  }
  return {
    id: slugify(account.label),
    name: account.label,
    type: account.type === "credit" ? "credit" : "depository",
    subtype: account.type,
    currency: account.currency,
    currentCents: account.current_cents,
    availableCents: account.available_cents,
  };
});

const onlyAccount = ACCOUNTS[0] ?? fail("nenhuma conta");
if (ACCOUNTS.length !== 1) {
  // As linhas do snapshot não trazem conta; só é possível atribuí-las quando há uma única conta.
  fail("as transações não indicam conta e há mais de uma conta");
}

/** Rótulos pt-BR das categorias, na ordem em que aparecem no snapshot. */
export const CATEGORY_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  (snapshot.rows as unknown[][]).map((row) => [slugify(String(row[1])), String(row[1])]),
);

export const TRANSACTIONS: readonly Transaction[] = (snapshot.rows as unknown[][]).map(
  (row, index) => {
    const [date, category, description, amountCents, pending, included] = row;
    if (typeof date !== "string" || !ISO_DATE.test(date)) fail(`data na linha ${index + 1}`);
    if (typeof category !== "string" || typeof description !== "string") {
      fail(`texto na linha ${index + 1}`);
    }
    if (typeof amountCents !== "number" || !Number.isInteger(amountCents)) {
      fail(`valor na linha ${index + 1} não está em centavos inteiros`);
    }
    if (typeof pending !== "boolean" || typeof included !== "boolean") {
      fail(`marcação na linha ${index + 1}`);
    }
    return {
      id: `txn_${String(index + 1).padStart(3, "0")}`,
      accountId: onlyAccount.id,
      date,
      category: slugify(category),
      description,
      amountCents,
      pending,
      includedInSpending: included,
    };
  },
);