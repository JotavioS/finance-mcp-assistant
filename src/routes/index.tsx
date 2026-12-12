import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, MessageSquarePlus, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import { z } from "zod";

import { useChat } from "@/components/chat/ChatProvider";
import { Composer } from "@/components/chat/Composer";
import { FiltersPanel, isDefaultFilters } from "@/components/chat/FiltersPanel";
import { LoadingMessage, MessageItem } from "@/components/chat/MessageList";
import { Logo } from "@/components/layout/Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DEFAULT_FILTERS, SUGGESTIONS, type ChatFilters } from "@/lib/finance/assistant";
import { CATEGORY_LABELS, PERIOD_IDS, accountName, categoryLabel, resolvePeriod } from "@/lib/finance/calc";
import {
  ACCOUNTS,
  CONSULTED_DATE,
  REFERENCE_DATE,
  SAMPLE_START,
  SNAPSHOT_SOURCE,
  TRANSACTIONS,
} from "@/lib/finance/data";
import { formatDate } from "@/lib/finance/format";

const searchSchema = z.object({
  periodo: z.string().optional(),
  conta: z.string().optional(),
  categoria: z.string().optional(),
});

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Finance MCP Assistant — chat financeiro demonstrativo" },
      {
        name: "description",
        content:
          "Pergunte sobre contas, saldos, transações e gastos em um snapshot de dados fictícios da Plaid Sandbox, em USD.",
      },
      { property: "og:title", content: "Finance MCP Assistant — chat financeiro demonstrativo" },
      {
        property: "og:description",
        content:
          "Pergunte sobre contas, saldos, transações e gastos em um snapshot de dados fictícios da Plaid Sandbox, em USD.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/** Valores vindos da URL são texto livre: qualquer coisa fora da lista volta ao padrão. */
function toFilters(search: z.infer<typeof searchSchema>): ChatFilters {
  const period = PERIOD_IDS.find((id) => id === search.periodo) ?? DEFAULT_FILTERS.period;
  const account = ACCOUNTS.find((item) => item.id === search.conta)?.id ?? "todas";
  const category = Object.keys(CATEGORY_LABELS).find((id) => id === search.categoria) ?? "todas";
  return { period, account, category };
}

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = toFilters(search);
  const { messages, loading, send, retry, reset } = useChat();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0 || loading) {
      endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  }, [messages.length, loading]);

  const setFilters = (next: ChatFilters) => {
    void navigate({
      to: ".",
      replace: true,
      search: {
        ...(next.period !== DEFAULT_FILTERS.period ? { periodo: next.period } : {}),
        ...(next.account !== "todas" ? { conta: next.account } : {}),
        ...(next.category !== "todas" ? { categoria: next.category } : {}),
      },
    });
  };

  const ask = (text: string) => send(text, filters);
  const activeFilters = [
    resolvePeriod(filters.period).label,
    filters.account === "todas" ? "Todas as contas" : accountName(filters.account),
    filters.category === "todas" ? "Todas as categorias" : categoryLabel(filters.category),
  ];

  return (
    <div className="mx-auto flex h-full w-full max-w-7xl gap-5 px-3 py-3 sm:px-4 sm:py-4 lg:px-6">
      <aside className="hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto lg:flex">
        <section aria-labelledby="filtros-titulo" className="rounded-2xl border bg-card p-4 shadow-soft">
          <h2 id="filtros-titulo" className="mb-3 flex items-center gap-2 text-sm font-bold">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
            Filtros
          </h2>
          <FiltersPanel idPrefix="lateral" filters={filters} onChange={setFilters} />
        </section>
        <section aria-labelledby="amostra-titulo" className="rounded-2xl border bg-card p-4 text-sm">
          <h2 id="amostra-titulo" className="mb-2 flex items-center gap-2 text-sm font-bold">
            <CalendarDays className="size-4 text-primary" aria-hidden="true" />
            Sobre a amostra
          </h2>
          <dl className="grid gap-1.5 text-muted-foreground">
            <div>
              <dt className="inline font-medium text-foreground">Origem: </dt>
              <dd className="inline">
                {SNAPSHOT_SOURCE}, dados fictícios
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-foreground">Consulta: </dt>
              <dd className="inline">
                feita pelo autor via API em {formatDate(CONSULTED_DATE)}
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-foreground">Cobertura: </dt>
              <dd className="inline">
                {formatDate(SAMPLE_START)} a {formatDate(REFERENCE_DATE)}
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-foreground">Conteúdo: </dt>
              <dd className="inline">
                {ACCOUNTS.length} {ACCOUNTS.length === 1 ? "conta" : "contas"} e {TRANSACTIONS.length}{" "}
                transações em USD
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-foreground">Leitura: </dt>
              <dd className="inline">
                snapshot embutido no app, sem consulta em tempo real
              </dd>
            </div>
          </dl>
        </section>
      </aside>

      <section
        aria-label="Conversa"
        className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold">Assistente financeiro</h1>
            <p className="truncate text-xs text-muted-foreground">{activeFilters.join(" • ")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal aria-hidden="true" />
                  Filtros
                  {isDefaultFilters(filters) ? null : (
                    <span className="size-2 rounded-full bg-success" aria-label="filtros ativos" />
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[min(22rem,90vw)] overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Filtros</SheetTitle>
                  <SheetDescription>
                    Data de referência da amostra: {formatDate(REFERENCE_DATE)}.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4 px-1">
                  <FiltersPanel idPrefix="gaveta" filters={filters} onChange={setFilters} />
                </div>
              </SheetContent>
            </Sheet>
            <Button variant="secondary" size="sm" onClick={reset} disabled={messages.length === 0 && !loading}>
              <MessageSquarePlus aria-hidden="true" />
              <span className="hidden sm:inline">Nova conversa</span>
              <span className="sr-only sm:hidden">Nova conversa</span>
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4">
          {messages.length === 0 && !loading ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-6 text-center">
              <Logo className="size-14" />
              <h2 className="mt-4 text-xl font-extrabold sm:text-2xl">Como posso ajudar hoje?</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Consulto um snapshot de dados fictícios da {SNAPSHOT_SOURCE}, com posição em{" "}
                {formatDate(REFERENCE_DATE)}. Escolha uma sugestão ou escreva sua pergunta.
              </p>
              <ul className="mt-5 grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      onClick={() => ask(suggestion)}
                      className="w-full cursor-pointer rounded-xl border bg-background px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:border-success hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol role="log" aria-live="polite" aria-label="Mensagens" className="mx-auto grid max-w-4xl gap-4">
              {messages.map((message) => (
                <MessageItem key={message.id} message={message} onRetry={retry} />
              ))}
              {loading ? <LoadingMessage /> : null}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        {messages.length > 0 || loading ? (
          <div className="flex items-center gap-2 overflow-x-auto border-t bg-muted/40 px-3 py-2 sm:px-4">
            <Badge variant="outline" className="shrink-0 gap-1 bg-card">
              <Sparkles className="size-3 text-success" aria-hidden="true" />
              Sugestões
            </Badge>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={loading}
                onClick={() => ask(suggestion)}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border bg-card px-3 py-1 text-xs font-medium transition-colors hover:border-success hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}

        <Composer disabled={loading} onSend={ask} />
      </section>
    </div>
  );
}