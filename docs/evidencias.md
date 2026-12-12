# Evidências e estado da entrega

## Codex / MCP / API

- Pluggy MCP: registro Streamable HTTP no Codex; descoberta de ferramentas e consulta documental sobre Item executadas previamente via SDK MCP. As respostas de documentação não representam dados bancários.
- Plaid MCP: instalação uv, Python 3.13, mcp-server-plaid 0.1.1 e plaid-python 35.0.0; inicialização STDIO e tools/list testadas com placeholders. Registro no Codex por caminho absoluto e env_vars.
- Consulta autenticada: o autor reportou que utilizou o Item existente no Codex/API Sandbox; 95 transações, 2 páginas, 1 conta. O JSON resultante foi conferido localmente; não foi repetida uma consulta autenticada por esta assistência. Não se afirma criação de um novo Item nem instituição específica.
- [Validação independente da amostra](validacao-sandbox.md).
- Capturas do Codex com credenciais visíveis não são publicáveis.

## Lovable

- Primeira geração: 24 testes e build aprovados conforme relatório do Lovable; testes de navegador desktop/mobile.
- Revisão com snapshot: commit Lovable 29cab80057764333dcedb0b92d278f22baa48945; 31 testes aprovados conforme relatório do agente e verificação automática sem erros. O Lovable informou esgotamento de créditos antes de concluir documentação, build completo, testes de navegador ou capturas desta revisão.
- Revisão com snapshot republicada no Lovable: HTTP 200 e valores confirmados no navegador.
- Exportação manual do código gerado no Lovable para GitHub; não é sincronização nativa.

## Pendências

- Concluído: exportação local, 31/31 testes Vitest e build de produção (exit 0).
- [Tabelas originais da sessão Codex (extração sanitizada)](evidencias/codex-sandbox.md). Captura de tela original do Codex ainda pendente; cinco capturas do aplicativo em produção disponíveis abaixo.
- Concluído: republicação do snapshot no Lovable.
- Ativar Etapa 2, configurar segredos no backend e testar API.
- Se desejado, conectar a sincronização nativa GitHub pelo editor do Lovable.

## Validação independente em produção

- [Saldo](evidencias/01-saldo.png)
- [Transações recentes](evidencias/02-transacoes.png)
- [Categorias](evidencias/03-categorias.png)
- [Padrões de gastos](evidencias/04-padroes.png)
- [Mobile](evidencias/05-mobile.png)
- [Resultado Playwright](evidencias/teste-navegador.json)

Cinco verificações aprovadas; as imagens foram coletadas da aplicação pública, não simuladas.

## Registro da sessão Codex recuperado

O log local da sessão de 12/12/2026 confirma as rotas accounts/get, accounts/balance/get e transactions/sync na rotina de consulta e HISTORICAL_UPDATE_COMPLETE no resultado da ferramenta. As tabelas da resposta final foram extraídas para [codex-sandbox.md](evidencias/codex-sandbox.md), sem comandos, credenciais ou identificadores. Não é captura de tela. A consulta usou um Item existente; criação pelo MCP não confirmada.
