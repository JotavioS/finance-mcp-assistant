# Finance MCP Assistant

Chat financeiro educacional do Banco Aurora Digital (fictício), criado e hospedado pelo Lovable para o desafio DIO de Open Finance, MCP e IA.

**Autor:** João Otávio Gurgel Souto  
**Aplicativo publicado:** https://finance-mcp-assistant.lovable.app/  
**Projeto Lovable:** https://lovable.dev/projects/9a13b30f-05d4-4326-86ed-127451d048cc

> Dados fictícios. A revisão deste repositório usa um snapshot sanitizado da Plaid Sandbox obtido em 12/12/2026, e não consulta em tempo real. A revisão com o snapshot foi republicada e validada em produção.

## Objetivo e cenário

O cliente já está no aplicativo do banco digital. Em português, o assistente permite consultar contas, saldos, últimas transações, gastos por período/conta/categoria e padrões quantitativos. Não executa operações bancárias. Respostas do chat demonstrativo são determinísticas; o Codex foi usado para coordenar a prática MCP e interpretar os dados.

## Prática no Codex e origem

1. Pluggy Docs MCP (Streamable HTTP) fornece documentação, não dados bancários.
2. Plaid MCP (STDIO) prepara o acesso ao laboratório Sandbox. A inicialização do servidor e descoberta de ferramentas foram testadas anteriormente com placeholders; depois as credenciais foram configuradas localmente.
3. O autor executou a consulta autenticada de um Item existente via Codex/API Plaid Sandbox. Foram reportadas 1 conta, 95 transações em 2 páginas e histórico completo.
4. O JSON sanitizado foi inspecionado independentemente e enviado ao Lovable. O app usa o snapshot local, sem tokens ou identificadores originais.

### Resultados da amostra

| Indicador | Resultado |
|---|---:|
| Período | 13/09/2026 a 12/12/2026 |
| Conta corrente | Conta 1 |
| Saldo atual | US$ 500,00 |
| Saldo disponível | US$ 433,00 |
| Transações | 95 |
| Gastos confirmados | 90 |
| Entradas | 4 |
| Pendentes | 1 |
| Gastos totais | US$ 13.441,27 |

Padrões: aluguel e contas de consumo (US$ 10.442,50, 77,69%); alimentação e bebidas (24 de 90 gastos, 26,67%); três saídas de US$ 3.200 em outubro, novembro e dezembro (US$ 9.600). Setembro e dezembro têm cobertura parcial. Positivo = saída; negativo = entrada. Não somar crédito ao saldo disponível nem tratar transferências ou pendências como consumo.

## Configuração dos MCPs no Windows

Instale uv com `winget install --id astral-sh.uv --exact` e confira `Get-Command uvx`. No Codex:

```powershell
codex mcp add pluggy --url https://mcp.pluggy.ai/mcp
```

No arquivo pessoal de configuração do Codex, fora do Git:

```toml
[mcp_servers.pluggy]
url = "https://mcp.pluggy.ai/mcp"

[mcp_servers.plaid]
command = "C:/CAMINHO/ABSOLUTO/uvx.exe"
args = ["--python", "3.13", "--with", "plaid-python==35.0.0", "mcp-server-plaid==0.1.1"]
env_vars = ["PLAID_CLIENT_ID", "PLAID_SECRET"]
```

Configure as variáveis do ambiente local pelo mecanismo seguro de sua escolha. Reinicie Codex e use /mcp. Se a versão do pacote exigir argumentos explícitos, siga a documentação do pacote sem gravar valores em código ou capturas. Para ler a API Sandbox também é necessário PLAID_ACCESS_TOKEN. Nunca mostre esses três valores em prints.

## Lovable, especificação e melhorias

- [OpenSpec e roteiro da Etapa 1](docs/openspec.md)
- [Especificação da Etapa 2](docs/backend-plaid.md)
- [Evidências e status](docs/evidencias.md)
- [Tabelas originais da sessão Codex, sanitizadas](docs/evidencias/codex-sandbox.md)
- [Validação independente dos dados](docs/validacao-sandbox.md)
- [Snapshot sanitizado](src/lib/finance/finance-mcp-assistant-plaid-sandbox.json)

Melhoria escolhida: filtros de período, conta e categoria, três padrões verificáveis, importação do snapshot consultado na Plaid. Após a primeira geração, foram ajustados o cabeçalho móvel, as fontes dos dados, as categorias, os filtros, o tratamento de pendentes, os saldos informados e os testes.

O código da aplicação foi desenvolvido pelo Lovable. Este repositório é uma exportação manual dos arquivos do commit Lovable `29cab80057764333dcedb0b92d278f22baa48945`, com documentação complementar. A sincronização nativa Lovable-GitHub não foi estabelecida; alterações futuras precisam ser sincronizadas pelo editor ou exportadas novamente.

## Executar

```sh
bun install --frozen-lockfile
bun run dev
bun run test
bun run build
```

Alternativa: npm install, npm run dev, npm test e npm run build. A versão gerada usa React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui e Vitest.

## Etapa 2 — pendente

A integração ativa será implementada no backend do Lovable, com os três segredos no servidor: PLAID_CLIENT_ID, PLAID_SECRET e PLAID_ACCESS_TOKEN. O frontend público manterá o modo snapshot; o modo ativo exigirá autenticação e autorização. A API estará restrita a https://sandbox.plaid.com e operações de leitura, sem webhooks ou pagamentos. Não foram habilitados serviços pagos nem enviados segredos ao Lovable. A execução da Etapa 2 depende dos créditos do workspace e da configuração segura pelo autor. Consulte a [especificação](docs/backend-plaid.md).

## Materiais

- [Apresentação DIO](https://hermes.dio.me/files/assets/e0d3f15d-6418-4ca0-98a7-4130b7832c43.pdf), slides 12–19.
- [Guia prático DIO](https://hermes.dio.me/files/assets/0e56ff91-f2bd-4f37-bd37-a330f5a844f2.pdf), páginas 25–28.
- [Pluggy MCP](https://docs.pluggy.ai/pt/docs/developer-tools/mcp)
- [Plaid Sandbox](https://plaid.com/docs/sandbox/)
- [API de transações](https://plaid.com/docs/api/products/transactions/)

## Branch de evolução: backend Plaid

Nesta branch, o modo privado /plaid-sandbox e POST /api/plaid/chat foram implementados manualmente no código exportado do Lovable. Testes com mocks: 40/40; build e TypeScript aprovados. Não publicado nem conectado ao runtime do Lovable. A versão de produção continua no snapshot da Etapa 1. Consulte docs/backend-plaid.md para sincronização, quatro secrets e limites do laboratório.