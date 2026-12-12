import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { ReplyBlocks } from "@/components/chat/ReplyBlocks";
import { Button } from "@/components/ui/button";
import type { Reply } from "@/lib/finance/assistant";
export const Route = createFileRoute("/plaid-sandbox")({ component: PlaidSandbox });
function PlaidSandbox() {
  const [key, setKey] = useState("");
  const [question, setQuestion] = useState("");
  const [days, setDays] = useState<7 | 30 | 90>(90);
  const [messages, setMessages] = useState<{ question: string; reply: Reply }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  function clear() {
    generation.current++;
    controller.current?.abort();
    setKey("");
    setQuestion("");
    setMessages([]);
    setError("");
    setLoading(false);
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (loading || !question.trim() || key.length < 32) return;
    const text = question.trim();
    const g = generation.current;
    const abort = new AbortController();
    controller.current = abort;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/plaid/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify({ question: text, days }),
        cache: "no-store",
        signal: abort.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.reply) {
        if (g === generation.current)
          setError(typeof data.error === "string" ? data.error : "Consulta indisponível.");
        return;
      }
      if (g === generation.current) {
        setMessages((old) => [...old, { question: text, reply: data.reply as Reply }]);
        setQuestion("");
      }
    } catch {
      if (g === generation.current) setError("Não foi possível concluir a consulta.");
    } finally {
      if (g === generation.current) setLoading(false);
    }
  }
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 overflow-y-auto px-4 py-6">
      <div className="space-y-2">
        <Link to="/" className="text-sm font-medium text-primary">
          Voltar ao chat demonstrativo
        </Link>
        <h1 className="text-2xl font-bold">Plaid Sandbox · acesso privado</h1>
        <p className="text-sm text-muted-foreground">
          Consulta sob demanda ao backend. Dados fictícios; a API pode retornar informações da
          última atualização da instituição. Nenhuma chave Plaid é solicitada no navegador.
        </p>
      </div>
      <form onSubmit={send} className="space-y-4 rounded-2xl border bg-card p-4">
        <label className="block text-sm font-medium">
          Chave de acesso privada do laboratório
          <input
            type="password"
            autoComplete="off"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setMessages([]);
              setError("");
            }}
            disabled={loading}
            maxLength={256}
            required
            className="mt-1 block w-full rounded-md border bg-background p-2"
            placeholder="Chave separada, não use o token Plaid"
          />
        </label>
        <label className="block text-sm font-medium">
          Janela de transações
          <select
            value={days}
            disabled={loading}
            onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
            className="ml-2 rounded border bg-background p-2"
          >
            <option value={7}>7 dias</option>
            <option value={30}>30 dias</option>
            <option value={90}>90 dias</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          {[
            "Qual é o meu saldo?",
            "Mostre as 5 últimas transações",
            "Gastos por categoria",
            "Gastos por mês",
            "Quais são meus padrões de gastos?",
          ].map((q) => (
            <Button
              key={q}
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setQuestion(q)}
            >
              {q}
            </Button>
          ))}
        </div>
        <label className="block text-sm font-medium">
          Pergunta
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            rows={2}
            required
            disabled={loading}
            className="mt-1 block w-full rounded border bg-background p-2"
          />
        </label>
        <div className="flex gap-2">
          <Button disabled={loading || key.length < 32 || !question.trim()}>
            {loading ? "Consultando..." : "Consultar"}
          </Button>
          <Button type="button" variant="outline" onClick={clear}>
            Encerrar acesso
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
      <section role="log" aria-live="polite" className="space-y-4">
        {messages.map((m, i) => (
          <article key={i} className="space-y-3 rounded-2xl border bg-card p-4">
            <p className="font-semibold">Você: {m.question}</p>
            <p>{m.reply.text}</p>
            <ReplyBlocks blocks={m.reply.blocks} />
            {m.reply.notes.map((n, j) => (
              <p className="text-xs text-muted-foreground" key={j}>
                {n}
              </p>
            ))}
            <p className="text-xs">Fonte: {m.reply.source}</p>
            <p className="text-xs">Período: {m.reply.period}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
