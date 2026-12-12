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
- Publicação inicial: HTTP 200 verificado. A revisão atual precisa ser republicada e conferida.
- Exportação manual do código gerado no Lovable para GitHub; não é sincronização nativa.

## Pendências

- Confirmar build e teste local da exportação.
- Capturar chat da versão com snapshot e Codex (sem segredos).
- Republicar snapshot no Lovable.
- Ativar Etapa 2, configurar segredos no backend e testar API.
- Se desejado, conectar a sincronização nativa GitHub pelo editor do Lovable.
