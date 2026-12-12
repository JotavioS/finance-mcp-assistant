# OpenSpec — Etapa 2: backend Plaid no Lovable

Base: guia DIO, páginas 27–28. A Etapa 1 permanece acessível como demonstração pública. Esta especificação é proposta; não afirma que a integração está implementada.

## Prompt para o Lovable

Preserve a aplicação existente, as 95 transações sanitizadas e os testes. Implemente uma camada de serviço substituível, snapshot local e provedor Plaid Sandbox do lado servidor. O frontend público não deve possuir acesso ao token nem ao provedor ativo sem autenticação. Não solicite valores de credenciais em mensagens. Se for necessário habilitar Lovable Cloud, autenticação ou serviço com custo, mostre o requisito ao proprietário antes da ativação.

### Fluxo

Usuário autenticado e autorizado -> pergunta e filtros validados -> backend interpreta intenção -> lê contas e transações na API Sandbox -> normaliza, calcula em centavos e retorna apenas dados permitidos -> assistente apresenta resultado com fonte, data, moeda e período. O chat de snapshot continua funcionando sem credenciais. Se desejar LLM, use ferramentas de leitura estritamente limitadas; não delegue cálculos financeiros ao modelo.

### Segredos

Configure exclusivamente no mecanismo de secrets do backend: PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ACCESS_TOKEN. Use um Item de Sandbox existente e não envie nenhum valor a navegador, bundle, log, chat, Git ou mensagem de erro. Não habilite modo ativo até validação. Rotacione os segredos previamente compartilhados.

### Endpoints e segurança

- POST https://sandbox.plaid.com/accounts/get.
- POST https://sandbox.plaid.com/transactions/get: filtro de datas, paginação completa e limite de páginas; /transactions/sync é alternativa com cursor.
- Não aceitar host, endpoint, credenciais ou token vindos do frontend.
- Validar datas, filtros, tamanho dos pedidos e esquema de respostas; timeouts, limite de tentativas para PRODUCT_NOT_READY, erros de autenticação sanitizados.
- Autorizar a sessão no servidor antes de acessar o Item de teste. Não expor dados do Item a visitantes; identidade e autorização não podem depender de flags do cliente. Rate limiting, no-store e logs sem dados sensíveis.
- Distinguir saldos atuais/disponíveis e campos ausentes; separar moedas, entradas, transferências, pagamentos de dívida e pendentes.
- Proibir operações de escrita, sem webhook nesta etapa.

### Aceite

Testes de autenticação/negação, paginação, sinais, moeda, filtros, credenciais ausentes, indisponibilidade, ausência de segredos no bundle, consistência dos totais e estados vazios. Teste da UI em desktop e celular. Valide consulta real antes de marcar modo integrado. Mostre custos ou requisitos antes de ativar serviços adicionais. Gere README e evidências sem segredos. Não publique automaticamente antes da revisão.
