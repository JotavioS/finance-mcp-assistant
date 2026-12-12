import { describe, expect, it } from "vitest";

import { answer, detectIntent, detectPeriod, normalize, DEFAULT_FILTERS } from "@/lib/finance/assistant";
import {
  CATEGORY_LABELS,
  PERIOD_IDS,
  filterTransactions,
  frequentCategoryPattern,
  isConsumption,
  latestTransactions,
  repeatedAmountPattern,
  resolvePeriod,
  spendingByAccount,
  spendingByCategory,
  spendingByMonth,
  summarizeBalances,
  topCategoryPattern,
  totalConsumption,
  totalIncome,
} from "@/lib/finance/calc";
import {
  ACCOUNTS,
  CONSULTED_AT,
  DATA_SOURCE_LABEL,
  REFERENCE_DATE,
  SAMPLE_START,
  SNAPSHOT_COMPLETE,
  SNAPSHOT_PAGES,
  TRANSACTIONS,
} from "@/lib/finance/data";
import { formatShare, formatUsd } from "@/lib/finance/format";

// Valores esperados conferidos por um script Python independente sobre o JSON do snapshot.
const all = resolvePeriod("tudo");
const december = resolvePeriod("mes_2026-12");
const november = resolvePeriod("mes_2026-11");
const october = resolvePeriod("mes_2026-10");
const september = resolvePeriod("mes_2026-09");
const inPeriod = (period = all) => filterTransactions(TRANSACTIONS, { period });
const FOOD = "alimentacao_e_bebidas";
const RENT = "aluguel_e_contas_de_consumo";

describe("snapshot importado", () => {
  it("preserva os 95 registros, na ordem original, com IDs locais sequenciais", () => {
    expect(TRANSACTIONS.length).toBe(95);
    expect(TRANSACTIONS.map((tx) => tx.id)).toEqual(
      Array.from({ length: 95 }, (_, i) => `txn_${String(i + 1).padStart(3, "0")}`),
    );
    expect(TRANSACTIONS[0]).toMatchObject({
      date: "2026-12-12",
      category: FOOD,
      description: "Café",
      amountCents: 577,
      pending: true,
      includedInSpending: false,
    });
    expect(TRANSACTIONS[94]).toMatchObject({ date: "2026-09-13", description: "Fast-food", amountCents: 2410 });
  });

  it("declara origem, data da consulta, cobertura e data de referência", () => {
    expect(DATA_SOURCE_LABEL).toContain("Plaid Sandbox");
    expect(DATA_SOURCE_LABEL).toContain("12/12/2026");
    expect(DATA_SOURCE_LABEL).toContain("sem consulta em tempo real nem conexão MCP");
    expect(CONSULTED_AT).toBe("2026-12-12T05:22:49+00:00");
    expect([SAMPLE_START, REFERENCE_DATE]).toEqual(["2026-09-13", "2026-12-12"]);
    expect([SNAPSHOT_COMPLETE, SNAPSHOT_PAGES]).toEqual([true, 2]);
  });

  it("guarda valores em centavos inteiros, datas válidas e 13 categorias", () => {
    expect(TRANSACTIONS.every((tx) => Number.isInteger(tx.amountCents))).toBe(true);
    expect(TRANSACTIONS.every((tx) => tx.date >= SAMPLE_START && tx.date <= REFERENCE_DATE)).toBe(true);
    expect(Object.keys(CATEGORY_LABELS).length).toBe(13);
    expect(CATEGORY_LABELS[RENT]).toBe("Aluguel e contas de consumo");
  });
});

describe("sinal Plaid e marcação de gastos", () => {
  it("gasto é só o que o snapshot marcou: 90 lançamentos, todos saídas", () => {
    const spending = TRANSACTIONS.filter(isConsumption);
    expect(spending.length).toBe(90);
    expect(spending.every((tx) => tx.amountCents > 0 && !tx.pending)).toBe(true);
  });

  it("ficam fora dos gastos o pendente, a renda e a transferência recebida", () => {
    const excluded = TRANSACTIONS.filter((tx) => !isConsumption(tx));
    expect(excluded.map((tx) => [tx.id, tx.category, tx.amountCents, tx.pending])).toEqual([
      ["txn_001", FOOD, 577, true],
      ["txn_003", "renda", -755000, false],
      ["txn_019", "transferencias_recebidas", -25133, false],
      ["txn_033", "renda", -755000, false],
      ["txn_065", "renda", -755000, false],
    ]);
  });

  it("renda recebida aparece como valor positivo e não abate os gastos", () => {
    expect(totalIncome(inPeriod())).toBe(2265000);
    expect(totalConsumption(inPeriod())).toBe(1344127);
  });
});

describe("saldos", () => {
  it("usa os saldos informados pela Plaid, sem derivar nem descontar pendências", () => {
    expect(ACCOUNTS).toEqual([
      {
        id: "conta_1",
        name: "Conta 1",
        type: "depository",
        subtype: "checking",
        currency: "USD",
        currentCents: 50000,
        availableCents: 43300,
      },
    ]);
  });

  it("não tem conta de crédito: dívida não se aplica", () => {
    expect(summarizeBalances()).toEqual({
      depositCurrentCents: 50000,
      depositAvailableCents: 43300,
      creditAccounts: 0,
    });
  });
});

describe("períodos e filtros", () => {
  it("gera presets a partir do histórico e da data de referência", () => {
    expect(PERIOD_IDS).toEqual([
      "tudo",
      "ultimos_7_dias",
      "ultimos_30_dias",
      "ultimos_90_dias",
      "mes_2026-12",
      "mes_2026-11",
      "mes_2026-10",
      "mes_2026-09",
    ]);
    expect(all).toMatchObject({ start: "2026-09-13", end: "2026-12-12" });
    expect(resolvePeriod("ultimos_7_dias")).toMatchObject({ start: "2026-12-06", end: "2026-12-12" });
    expect(resolvePeriod("ultimos_30_dias")).toMatchObject({ start: "2026-11-13", end: "2026-12-12" });
    expect(resolvePeriod("ultimos_90_dias")).toMatchObject({ start: "2026-09-14", end: "2026-12-12" });
    expect(november).toMatchObject({ start: "2026-11-01", end: "2026-11-30" });
  });

  it("corta setembro e dezembro na cobertura e avisa que são parciais", () => {
    expect(september).toMatchObject({ start: "2026-09-13", end: "2026-09-30" });
    expect(december).toMatchObject({ start: "2026-12-01", end: "2026-12-12" });
    expect(september.label).toContain("cobertura parcial");
    expect(december.label).toContain("cobertura parcial");
    expect(october.label).not.toContain("parcial");
    expect(resolvePeriod("periodo_que_nao_existe").id).toBe("tudo");
  });

  it("filtra por período, conta e categoria", () => {
    expect(inPeriod(october).length).toBe(33);
    expect(filterTransactions(TRANSACTIONS, { period: all, accountId: "conta_1" }).length).toBe(95);
    expect(filterTransactions(TRANSACTIONS, { period: all, category: FOOD }).length).toBe(25);
    const food = filterTransactions(TRANSACTIONS, { period: october, accountId: "conta_1", category: FOOD });
    expect(food.map((tx) => tx.amountCents)).toEqual([290, 6520, 1250, 3500, 820, 1860, 475]);
  });

  it("lista as 5 últimas na ordem original do snapshot", () => {
    const latest = latestTransactions(TRANSACTIONS, 5);
    expect(latest.map((tx) => tx.id)).toEqual(["txn_001", "txn_002", "txn_003", "txn_004", "txn_005"]);
    const shuffled = [...TRANSACTIONS].sort((a, b) => a.date.localeCompare(b.date));
    expect(latestTransactions(shuffled, 3).map((tx) => tx.date)).toEqual([
      "2026-12-12",
      "2026-12-12",
      "2026-12-12",
    ]);
  });
});

describe("gastos", () => {
  it("soma os gastos de cada período", () => {
    expect(totalConsumption(inPeriod(resolvePeriod("ultimos_7_dias")))).toBe(385035);
    expect(totalConsumption(inPeriod(resolvePeriod("ultimos_30_dias")))).toBe(429245);
    expect(totalConsumption(inPeriod(resolvePeriod("ultimos_90_dias")))).toBe(1341717);
  });

  it("soma por categoria em toda a amostra", () => {
    const rows = spendingByCategory(inPeriod());
    expect(rows.map((r) => [r.label, r.totalCents, r.count])).toEqual([
      ["Aluguel e contas de consumo", 1044250, 13],
      ["Compras em geral", 83981, 13],
      ["Cuidados pessoais", 57318, 4],
      ["Alimentação e bebidas", 51824, 24],
      ["Transporte", 48227, 10],
      ["Entretenimento", 22086, 17],
      ["Melhorias na casa", 15000, 1],
      ["Viagens", 12000, 1],
      ["Serviços gerais", 3896, 4],
      ["Saúde", 3045, 2],
      ["Governo e organizações sem fins lucrativos", 2500, 1],
    ]);
    expect(rows.reduce((t, r) => t + r.totalCents, 0)).toBe(1344127);
    expect(rows.reduce((t, r) => t + r.count, 0)).toBe(90);
  });

  it("soma por mês e por conta", () => {
    expect(spendingByMonth(inPeriod()).map((r) => [r.key, r.totalCents, r.count])).toEqual([
      ["2026-09", 42393, 13],
      ["2026-10", 469192, 32],
      ["2026-11", 431951, 28],
      ["2026-12", 400591, 17],
    ]);
    expect(spendingByAccount(inPeriod()).map((r) => [r.key, r.totalCents, r.count])).toEqual([
      ["conta_1", 1344127, 90],
    ]);
  });
});

describe("padrões de gastos", () => {
  it("padrão 1: aluguel e contas concentram 77,69% do valor em 13 lançamentos", () => {
    expect(topCategoryPattern(inPeriod())).toEqual({
      category: RENT,
      label: "Aluguel e contas de consumo",
      totalCents: 1044250,
      count: 13,
      consumptionCents: 1344127,
      shareBp: 7769,
    });
  });

  it("padrão 2: alimentação e bebidas tem 24 de 90 lançamentos (26,67%)", () => {
    expect(frequentCategoryPattern(inPeriod())).toEqual({
      category: FOOD,
      label: "Alimentação e bebidas",
      count: 24,
      totalCount: 90,
      shareBp: 2667,
      totalCents: 51824,
    });
  });

  it("padrão 3: US$ 3.200,00 se repete em outubro, novembro e dezembro", () => {
    expect(repeatedAmountPattern(inPeriod())).toEqual({
      category: RENT,
      label: "Aluguel e contas de consumo",
      amountCents: 320000,
      months: ["2026-10", "2026-11", "2026-12"],
      count: 3,
      totalCents: 960000,
    });
  });

  it("recalcula sobre o recorte e devolve null quando não há suporte", () => {
    expect(topCategoryPattern(inPeriod(november))).toMatchObject({ totalCents: 345810, count: 4, shareBp: 8006 });
    expect(frequentCategoryPattern(inPeriod(november))).toMatchObject({
      category: FOOD,
      count: 12,
      totalCount: 28,
      shareBp: 4286,
      totalCents: 30129,
    });
    expect(repeatedAmountPattern(inPeriod(november))).toBeNull();
    expect(repeatedAmountPattern(inPeriod(resolvePeriod("ultimos_30_dias")))).toBeNull();
    const income = filterTransactions(TRANSACTIONS, { period: all, category: "renda" });
    expect(topCategoryPattern(income)).toBeNull();
    expect(frequentCategoryPattern(income)).toBeNull();
  });
});

describe("formatação", () => {
  it("formata centavos e participações sem ponto flutuante", () => {
    expect(formatUsd(1344127)).toBe("US$ 13.441,27");
    expect(formatUsd(-755000)).toBe("-US$ 7.550,00");
    expect(formatUsd(5)).toBe("US$ 0,05");
    expect(() => formatUsd(10.5)).toThrow();
    expect(formatShare(7769)).toBe("77,69%");
    expect(formatShare(29)).toBe("0,29%");
  });
});

describe("assistente", () => {
  const intent = (text: string) => detectIntent(normalize(text));

  it("reconhece as perguntas suportadas", () => {
    expect(intent("Quais são as minhas contas?")).toBe("contas");
    expect(intent("Qual é o meu saldo disponível?")).toBe("saldo");
    expect(intent("Mostre as 5 últimas transações")).toBe("transacoes");
    expect(intent("Quanto gastei por categoria?")).toBe("gastos_categoria");
    expect(intent("Quanto gastei com alimentação?")).toBe("gastos_categoria");
    expect(intent("Gastos por conta")).toBe("gastos_conta");
    expect(intent("Gastos por mês")).toBe("gastos_periodo");
    expect(intent("Quais são meus padrões de gastos?")).toBe("padroes");
  });

  it("lê o período escrito na pergunta", () => {
    const period = (text: string) => detectPeriod(normalize(text));
    expect(period("gastos em outubro")).toBe("mes_2026-10");
    expect(period("gastos neste mês")).toBe("mes_2026-12");
    expect(period("gastos do mês passado")).toBe("mes_2026-11");
    expect(period("últimos 30 dias")).toBe("ultimos_30_dias");
    expect(period("gastos por mês")).toBeNull();
  });

  it("diz que não há conta de crédito quando perguntam de dívida ou cartão", () => {
    for (const question of ["Quanto devo no cartão de crédito?", "Qual a minha dívida?", "Quanto gastei no cartão?"]) {
      const reply = answer(question);
      expect(reply.intent).toBe("divida_cartao");
      expect(reply.text).toContain("Não há conta de crédito no Item consultado");
      expect(reply.text).not.toMatch(/US\$/);
    }
    expect(answer("Qual o saldo da poupança?").intent).toBe("conta_ausente");
  });

  it("recusa operações bancárias e admite quando não sabe", () => {
    const refused = answer("Transfira 100 dólares para a poupança");
    expect(refused.intent).toBe("operacao_recusada");
    expect(refused.supported).toBe(false);
    expect(answer("Pague a fatura").intent).toBe("operacao_recusada");
    const unknown = answer("Qual a previsão do tempo?");
    expect(unknown.intent).toBe("nao_suportado");
    expect(unknown.blocks.every((b) => b.type === "list")).toBe(true);
  });

  it("identifica fonte e período em toda resposta", () => {
    for (const question of ["minhas contas", "saldo", "gastos por categoria", "xyz", "pague a fatura", "dívida"]) {
      const reply = answer(question);
      expect(reply.source).toBe(DATA_SOURCE_LABEL);
      expect(reply.period.length).toBeGreaterThan(0);
    }
  });

  it("responde saldo com os valores informados e dívida como não aplicável", () => {
    const reply = answer("Qual é o meu saldo disponível?");
    expect(reply.text).toContain("US$ 433,00 disponíveis em Conta 1 (saldo atual de US$ 500,00)");
    expect(reply.text).toContain("Dívida de cartão: não se aplica");
  });

  it("é determinístico e respeita período escrito na pergunta e filtros", () => {
    const total = answer("Quanto gastei por categoria?");
    expect(total).toEqual(answer("Quanto gastei por categoria?"));
    expect(total.text).toContain("US$ 13.441,27 em 90 lançamentos");
    expect(answer("Quanto gastei com alimentação em outubro?").text).toContain("US$ 147,15 em 7 lançamentos");
    const filtered = answer("Quanto gastei por categoria?", {
      ...DEFAULT_FILTERS,
      period: "mes_2026-11",
      category: FOOD,
    });
    expect(filtered.text).toContain("US$ 301,29 em 12 lançamentos");
    expect(answer("Gastos por mês").notes.join(" ")).toContain(
      "Cobertura parcial: setembro de 2026 (a partir de 13/09/2026) e dezembro de 2026 (até 12/12/2026)",
    );
    expect(answer("Gastos por categoria em outubro").notes.join(" ")).not.toContain("Cobertura parcial");
  });

  it("lista as 5 últimas transações com a pendente fora dos gastos", () => {
    const [table] = answer("Mostre as 5 últimas transações").blocks;
    expect(table?.type === "table" ? table.rows.map((row) => [row[1], row[5], row[6], row[7]]) : []).toEqual([
      ["Café", "US$ 5,77", "Pendente", "Não"],
      ["Serviços gerais", "US$ 2,99", "Lançada", "Sim"],
      ["Renda", "-US$ 7.550,00", "Lançada", "Não"],
      ["Aluguel e contas de consumo", "US$ 3.200,00", "Lançada", "Sim"],
      ["Entretenimento", "US$ 9,99", "Lançada", "Sim"],
    ]);
  });

  it("mostra os três padrões da amostra e avisa quando o recorte não dá suporte", () => {
    const findings = (reply: ReturnType<typeof answer>) =>
      reply.blocks.flatMap((b) => (b.type === "patterns" ? b.items.map((i) => i.finding) : []));
    const [value, frequency, repetition] = findings(answer("Quais são meus padrões de gastos?"));
    expect(value).toContain("US$ 10.442,50 em 13 lançamentos: 77,69% dos US$ 13.441,27");
    expect(frequency).toContain("24 de 90 lançamentos de gasto (26,67%), somando US$ 518,24");
    expect(repetition).toContain("US$ 3.200,00");
    expect(repetition).toContain("outubro de 2026, novembro de 2026 e dezembro de 2026: 3 lançamentos, US$ 9.600,00");
    expect(repetition).toContain("não de comerciante");

    const single = findings(answer("padrões de gastos em novembro"));
    expect(single[2]).toContain("Sem suporte neste recorte");
    const none = findings(answer("padrões", { ...DEFAULT_FILTERS, category: "renda" }));
    expect(none.every((finding) => finding.startsWith("Sem suporte neste recorte"))).toBe(true);
  });

  it("avisa quando os filtros não encontram transações", () => {
    const reply = answer("últimas transações", {
      period: "mes_2026-09",
      account: "conta_1",
      category: "melhorias_na_casa",
    });
    expect(reply.blocks).toEqual([]);
    expect(reply.text).toContain("Não encontrei transações");
  });
});