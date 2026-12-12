# OpenSpec — Finance MCP Assistant

## Escopo e identidade

Banco Aurora Digital fictício, chat em português, responsivo, verde petróleo e branco. Criado pelo Lovable com React, TypeScript, Tailwind, shadcn/ui e TanStack Start. Aviso de dados fictícios permanente.

## Prompt enviado inicialmente (resumo fiel)

Construir do zero um chat de consultas de contas, saldos, dívida e limite, cinco últimas transações, gastos por categoria/período/conta e três padrões quantitativos. Enviar por Enter, Shift+Enter para quebra de linha, sugestões clicáveis, nova conversa, estados vazios, loading e erro. Calcular em centavos, preservar USD e sinais da Plaid. Não inventar resultados, não executar operações de escrita, identificar origem e período. Página Como funciona explica o papel dos MCPs e a arquitetura futura. Sem serviços pagos ou credenciais na Etapa 1.

## Ajuste posterior solicitado ao Lovable

Trocar a amostra inventada pelo snapshot sanitizado da Plaid Sandbox consultado pelo autor em 12/12/2026: uma conta corrente, saldo atual US$ 500,00 e disponível US$ 433,00, 95 transações em duas páginas, cobertura de 13/09 a 12/12. Preservar ordem, categorias, flags, sinais e descrições sanitizadas; IDs locais, sem segredos. Gastos somente registros marcados como incluídos, total US$ 13.441,27 em 90 lançamentos. Calcular três padrões no recorte; maior categoria em valor, mais frequente em quantidade, repetição exata de valor em meses distintos. Não afirmar identificação de comerciante quando descrição é sanitizada. Informar cobertura parcial e ausência de cartão. Manter o visual.

## Aceite

Consultas locais determinísticas corretas, filtros combináveis, fonte e período explícitos, sem respostas inventadas, desktop e mobile, dados fictícios visíveis, nenhum segredo. A Etapa 2 consta em [backend-plaid.md](backend-plaid.md).
