import { describe, it, expect, vi } from "vitest";
import { handlePlaidChat, plaidClient, liveReply } from "../lib/finance/plaid-live.server";

const env = {
  PLAID_CLIENT_ID: "fixture-id",
  PLAID_SECRET: "fixture-secret",
  PLAID_ACCESS_TOKEN: "access-sandbox-fixture",
  PLAID_DEMO_ACCESS_KEY: "fixture-only-key-not-a-real-secret-123456",
};
const now = new Date("2026-12-12T12:00:00Z");
const account = {
  account_id: "private-account-id",
  type: "depository",
  subtype: "checking",
  balances: { current: 500, available: 433, limit: null, iso_currency_code: "USD" },
};
function tx(id: string, amount: number, primary: string, date = "2026-12-12", pending = false) {
  return {
    transaction_id: id,
    account_id: account.account_id,
    date,
    amount,
    iso_currency_code: "USD",
    pending,
    personal_finance_category: { primary },
    name: "private merchant",
  };
}
const rows = [
  tx("private-1", 3200, "RENT_AND_UTILITIES"),
  tx("private-2", 3200, "RENT_AND_UTILITIES", "2026-11-12"),
  tx("private-3", 3200, "RENT_AND_UTILITIES", "2026-10-12"),
  tx("private-4", 5.77, "FOOD_AND_DRINK", "2026-12-12", true),
  tx("private-5", -7550, "INCOME"),
  tx("private-6", 20, "FOOD_AND_DRINK"),
  tx("private-7", 100, "TRANSFER_OUT"),
  tx("private-8", -10, "FOOD_AND_DRINK"),
  tx("private-9", 10, "UNKNOWN"),
];
function mocked(data = rows) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    expect(url.startsWith("https://sandbox.plaid.com/")).toBe(true);
    const body = JSON.parse(String(init?.body));
    expect(body.client_id).toBe(env.PLAID_CLIENT_ID);
    expect(body.secret).toBe(env.PLAID_SECRET);
    expect(body.access_token).toBe(env.PLAID_ACCESS_TOKEN);
    if (url.endsWith("/accounts/get")) return Response.json({ accounts: [account] });
    const offset = body.options.offset;
    expect(url.endsWith("/transactions/get")).toBe(true);
    expect(body.options.count).toBe(100);
    return Response.json({
      total_transactions: data.length,
      transactions: offset === 0 ? data.slice(0, 4) : data.slice(offset),
    });
  });
}
function req(opts: { key?: string; origin?: string; method?: string; body?: unknown } = {}) {
  const {
    key = env.PLAID_DEMO_ACCESS_KEY,
    origin = "https://example.test",
    method = "POST",
    body = { question: "saldo", days: 90 },
  } = opts;
  return new Request("https://example.test/api/plaid/chat", {
    method,
    headers: { "Content-Type": "application/json", Origin: origin, Authorization: "Bearer " + key },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  });
}
describe("Plaid live server", () => {
  it("pagines, sanitizes identifiers, preserves balances and signs", async () => {
    const fetcher = mocked();
    const s = await plaidClient(env, fetcher).read(90, now);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(s.pages).toBe(2);
    expect(s.rows.length).toBe(9);
    expect(s.accounts[0]?.available).toBe(43300);
    expect(s.accounts[0]?.current).toBe(50000);
    expect(s.rows.filter((r) => r.spend).reduce((a, b) => a + b.amount, 0)).toBe(962000);
    expect(JSON.stringify(s)).not.toMatch(/private-|fixture-secret|private merchant/);
    expect(liveReply(s, { question: "padrões de gastos", days: 90 }).blocks[0]?.type).toBe(
      "patterns",
    );
    expect(JSON.stringify(liveReply(s, { question: "padrões de gastos", days: 90 }))).toContain(
      "3 meses",
    );
  });
  it("returns 401 without a valid lab key; no upstream request", async () => {
    const f = mocked();
    const r = await handlePlaidChat(req({ key: "wrong" }), env, f);
    expect(r.status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });
  it("denies cross-origin and unsupported HTTP method", async () => {
    const f = mocked();
    expect((await handlePlaidChat(req({ origin: "https://other.test" }), env, f)).status).toBe(403);
    expect((await handlePlaidChat(req({ method: "GET" }), env, f)).status).toBe(405);
    expect(f).not.toHaveBeenCalled();
  });
  it("fails closed without lab configuration", async () => {
    const f = mocked();
    expect((await handlePlaidChat(req(), { ...env, PLAID_DEMO_ACCESS_KEY: "" }, f)).status).toBe(
      503,
    );
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects arbitrary endpoints, excessive periods and extra fields", async () => {
    const f = mocked();
    expect(
      (await handlePlaidChat(req({ body: { question: "saldo", days: 365 } }), env, f)).status,
    ).toBe(400);
    expect(
      (
        await handlePlaidChat(
          req({ body: { question: "saldo", days: 90, endpoint: "https://other.test" } }),
          env,
          f,
        )
      ).status,
    ).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("refuses banking operations without contacting Plaid", async () => {
    const f = mocked();
    const r = await handlePlaidChat(
      req({ body: { question: "Transfira dinheiro", days: 90 } }),
      env,
      f,
    );
    expect(r.status).toBe(200);
    expect((await r.json()).reply.intent).toBe("operacao_recusada");
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects non-Sandbox token and inconsistent pagination", async () => {
    expect(() => plaidClient({ ...env, PLAID_ACCESS_TOKEN: "not-sandbox" }, mocked())).toThrow();
    const f = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith("/accounts/get")
        ? Response.json({ accounts: [account] })
        : Response.json({ total_transactions: 2, transactions: [] }),
    );
    await expect(plaidClient(env, f).read(90, now)).rejects.toThrow("Página incompleta");
  });
  it("rejects unsupported currency instead of mixing it with USD", async () => {
    const f = mocked([{ ...rows[0]!, iso_currency_code: "EUR" }]);
    await expect(plaidClient(env, f).read(90, now)).rejects.toThrow();
  });
  it("redacts errors, never leaks upstream payload", async () => {
    const f = vi.fn(async () =>
      Response.json(
        { error_code: "INVALID_ACCESS_TOKEN", secret: "private error payload" },
        { status: 400 },
      ),
    );
    const r = await handlePlaidChat(req(), env, f);
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain("private error payload");
    expect(r.headers.get("cache-control")).toContain("no-store");
  });
});

describe("Cloudflare redirect compatibility", () => {
  it("uses manual redirects and refuses to forward credentials", async () => {
    const f = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.redirect).toBe("manual");
      return new Response(null, { status: 302, headers: { Location: "https://example.test" } });
    });
    await expect(plaidClient(env, f).read(90, now)).rejects.toThrow("PLD_REDIRECT");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("distinguishes non-JSON upstream responses", async () => {
    const f = vi.fn(async () => new Response("not JSON", { status: 502 }));
    await expect(plaidClient(env, f).read(90, now)).rejects.toThrow("PLD_RESPONSE_502");
  });
});