import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, CircleDashed, Database, FileSearch, ServerCog, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ACCOUNTS,
  CONSULTED_DATE,
  REFERENCE_DATE,
  SAMPLE_START,
  SNAPSHOT_PAGES,
  SNAPSHOT_SOURCE,
  TRANSACTIONS,
} from "@/lib/finance/data";
import { formatDate } from "@/lib/finance/format";

const DESCRIPTION =
  "Como o Finance MCP Assistant responde: snapshot de dados fictícios da Plaid Sandbox na Etapa 1, Pluggy MCP como documentação, Plaid MCP como preparação e a arquitetura-alvo da Etapa 2.";

export const Route = createFileRoute("/como-funciona")({
  head: () => ({
    meta: [
      { title: "Como funciona — Finance MCP Assistant" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Como funciona — Finance MCP Assistant" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ComoFunciona,
});

function Section({ id, icon, title, children }: { id: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
      <h2 id={id} className="flex items-center gap-2.5 text-lg font-bold">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground [&_svg]:size-4">
          {icon}
        </span>
        {title}
      </h2>
      <div className="mt-3 grid gap-3 text-sm leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

const code = "rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8em] text-foreground break-all";

function ComoFunciona() {
  const included = TRANSACTIONS.filter((tx) => tx.includedInSpending).length;
  const consulted = formatDate(CONSULTED_DATE);
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5 px-4 py-8 sm:py-10">
      <header>
        <Badge className="bg-accent text-accent-foreground hover:bg-accent">
          Etapa 1 • snapshot da {SNAPSHOT_SOURCE}
        </Badge>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Como funciona</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          O chat responde com um snapshot sanitizado de dados fictícios, consultado pelo autor na{" "}
          {SNAPSHOT_SOURCE} em {consulted} e guardado no próprio aplicativo. Quando você pergunta
          algo, nenhuma instituição financeira, API ou servidor MCP é consultado: não é uma consulta
          em tempo real.
        </p>
      </header>

      <Section id="etapa-1" icon={<Database />} title="O que roda na Etapa 1">
        <p>
          O assistente lê <strong>{TRANSACTIONS.length} lançamentos fictícios</strong> em dólares
          (USD), de {formatDate(SAMPLE_START)} a {formatDate(REFERENCE_DATE)}, de{" "}
          <strong>
            {ACCOUNTS.length} {ACCOUNTS.length === 1 ? "conta" : "contas"}
          </strong>{" "}
          ({ACCOUNTS.map((account) => account.name).join(", ")}, corrente). A{" "}
          <strong>data de referência</strong> é {formatDate(REFERENCE_DATE)}: "últimos 30 dias" é
          contado a partir dela, não do dia de hoje. Setembro e dezembro de 2026 têm{" "}
          <strong>cobertura parcial</strong>.
        </p>
        <p>
          As respostas são <strong>determinísticas</strong>: a mesma pergunta com os mesmos filtros
          gera sempre o mesmo texto e os mesmos números. Não há modelo de linguagem, login, banco de
          dados nem serviço pago. Quando a pergunta foge do que está previsto, o assistente diz que não
          sabe em vez de estimar.
        </p>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {[
            "Valores em centavos inteiros, sem ponto flutuante",
            "Sinal Plaid: positivo = saída, negativo = entrada",
            `Gastos somam só os ${included} lançamentos marcados no snapshot`,
            "Pendente, renda e transferências ficam fora dos gastos",
            "Saldos exibidos como a Plaid informou, sem recálculo",
            "Sem conta de crédito: dívida de cartão não se aplica",
            "Toda resposta informa fonte e período",
            "Somente consulta: nenhuma operação é executada",
          ].map((rule) => (
            <li key={rule} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              {rule}
            </li>
          ))}
        </ul>
        <p>
          As descrições foram <strong>sanitizadas</strong>: mostram a categoria ou a subcategoria do
          lançamento, nunca o nome de um estabelecimento. Por isso os padrões de gastos falam de
          categorias e de valores repetidos, não de comerciantes. O snapshot não guarda segredo,
          token nem identificador da Plaid.
        </p>
      </Section>

      <Section id="local-x-consultado" icon={<FileSearch />} title="Snapshot importado × consulta em tempo real">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-success/30 bg-success-soft p-4">
            <h3 className="text-sm font-bold text-foreground">Snapshot importado (o que você vê aqui)</h3>
            <p className="mt-1.5">
              Dados de teste da {SNAPSHOT_SOURCE}, <strong>fictícios</strong>, que o autor consultou
              pela API da Plaid em {consulted}, exportou para um arquivo local, sanitizou e embutiu
              no aplicativo. O histórico veio em {SNAPSHOT_PAGES} páginas e foi reportado como
              completo. São uma fotografia daquele momento.
            </p>
          </div>
          <div className="rounded-xl border bg-muted/50 p-4">
            <h3 className="text-sm font-bold text-foreground">Consulta em tempo real (Etapa 2)</h3>
            <p className="mt-1.5">
              Seria feita por um servidor do aplicativo a cada pergunta, com credenciais guardadas
              só nele. <strong>Isso não acontece hoje</strong>: o aplicativo publicado não chama a
              Plaid, não tem credenciais e não tem conexão MCP.
            </p>
          </div>
        </div>
      </Section>

      <Section id="pluggy" icon={<FileSearch />} title="Pluggy MCP: servidor de documentação">
        <p>
          O Pluggy MCP é um servidor MCP <strong>documental</strong>, acessado por{" "}
          <strong>Streamable HTTP</strong> em <span className={code}>https://mcp.pluggy.ai/mcp</span>.
          Um cliente MCP se conecta a esse endereço para pesquisar a documentação da Pluggy. Ele
          entrega texto de documentação, não saldos nem transações de clientes.
        </p>
        <p>
          <strong>Situação:</strong> a listagem de ferramentas (<span className={code}>tools/list</span>)
          e uma consulta de documentação foram testadas fora deste aplicativo. Nenhum dado do chat
          veio da Pluggy, e o chat não se conecta a esse servidor.
        </p>
      </Section>

      <Section id="plaid" icon={<ServerCog />} title="Plaid: MCP na preparação, API na origem dos dados">
        <p>
          O Plaid MCP roda <strong>localmente por STDIO</strong>: o cliente MCP inicia o processo{" "}
          <span className={code}>mcp-server-plaid</span> (via <span className={code}>uvx</span>) na
          máquina do desenvolvedor. Ele serviu de <strong>preparação</strong> do ambiente de{" "}
          <strong>sandbox</strong>, que exige as credenciais{" "}
          <span className={code}>PLAID_CLIENT_ID</span> e <span className={code}>PLAID_SECRET</span>.
        </p>
        <p>
          <strong>Origem da amostra:</strong> o autor relatou consultas autenticadas à{" "}
          <strong>API da Plaid</strong>, no ambiente Sandbox, usando um Item de teste já existente.
          O resultado é o snapshot deste aplicativo. As consultas foram feitas na máquina do autor,
          fora do aplicativo; as credenciais nunca passaram por aqui.
        </p>
      </Section>

      <Section id="etapa-2" icon={<ShieldCheck />} title="Arquitetura-alvo da Etapa 2">
        <p>
          No modo privado, o snapshot dá lugar a dados de sandbox buscados por um servidor a cada
          pergunta. As credenciais ficam <strong>somente no servidor</strong>: o navegador nunca
          recebe <span className={code}>PLAID_CLIENT_ID</span>,{" "}
          <span className={code}>PLAID_SECRET</span> nem tokens de acesso.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-brand-deep p-4 font-mono text-xs leading-relaxed text-brand-deep-foreground">
          {`Navegador (chat)
   |  pergunta + filtros, sem credenciais
   v
Servidor do aplicativo
   |  guarda PLAID_CLIENT_ID e PLAID_SECRET como segredos
   |  troca public_token por access_token e o mantém no servidor
   v
Plaid Sandbox
   /sandbox/public_token/create
   /item/public_token/exchange
   /accounts/get
   /accounts/balance/get
   /transactions/sync
   |
   v
Servidor normaliza para centavos inteiros e sinal Plaid
   v
Mesmos cálculos e mesmas respostas do chat, com dados do momento da pergunta`}
        </pre>
        <p>
          Os endpoints acima são <strong>referências de projeto</strong> para a Etapa 2. Este
          projeto não registra quais endpoints específicos o autor chamou para gerar o snapshot, e
          o modo demonstrativo não chama nenhum deles. O modo privado utiliza accounts/get e transactions/get quando configurado.
        </p>
      </Section>

      <Section id="evidencias" icon={<CircleDashed />} title="O que já foi verificado">
        <ul className="grid gap-2">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              <strong>Pluggy MCP:</strong> <span className={code}>tools/list</span> e uma consulta
              de documentação testados externamente.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              <strong>Plaid MCP (STDIO):</strong> <span className={code}>tools/list</span> inicializou
              com placeholders.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              <strong>API da Plaid, Sandbox:</strong> consultas autenticadas feitas pelo autor em{" "}
              {consulted}, com {SNAPSHOT_PAGES} páginas de histórico; o arquivo exportado foi
              conferido e sanitizado antes de entrar no aplicativo.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CircleDashed className="mt-0.5 size-4 shrink-0 text-debt" aria-hidden="true" />
            <span>
              <strong>No modo demonstrativo não existe:</strong> consulta sob demanda ou conexão MCP a partir do
              aplicativo, nem dados reais de qualquer pessoa.
            </span>
          </li>
        </ul>
      </Section>

      <footer className="flex flex-col items-start justify-between gap-3 border-t pt-5 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <p>
          Projeto do desafio DIO de chat financeiro. Autor:{" "}
          <strong className="font-semibold text-foreground">João Otávio Gurgel Souto</strong>.
        </p>
        <Button asChild>
          <Link to="/">Voltar ao chat</Link>
        </Button>
      </footer>
    </div>
  );
}