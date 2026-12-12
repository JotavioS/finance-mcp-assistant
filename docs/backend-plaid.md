# OpenSpec — Etapa 2: backend Plaid no Lovable

Base: guia DIO, páginas 27–28. A Etapa 1 permanece acessível como demonstração pública. A implementação manual está na branch feature/plaid-live-backend; ainda não está sincronizada, configurada ou publicada no Lovable. O texto abaixo conserva o roteiro original.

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

## Implementação manual (branch feature/plaid-live-backend)

- src/lib/finance/plaid-live.server.ts: adaptador exclusivo do servidor; POST /accounts/get e /transactions/get; paginação count=100 e offset; limite de 30 páginas; somente USD; categorias sanitizadas; centavos inteiros; tratamento de erros, PRODUCT_NOT_READY e timeout.
- src/server.ts: POST /api/plaid/chat interceptado no entry SSR; pergunta e janela 7/30/90 dias; retorno estruturado e sanitizado.
- src/routes/plaid-sandbox.tsx: chat privado, separado do snapshot público; chave de autorização mantida somente em memória; sem credenciais Plaid no navegador.
- src/test/plaid-live.test.ts: nove testes com API simulada; conjunto completo 40/40, build e tsc aprovados. Nenhuma chamada autenticada foi feita nesta rodada.
- .env.example: nomes das variáveis, sem valores.

### Instalação no Lovable (pendente)

O projeto Free não permite salvar edições no Code editor. Git sync está disponível em todos os planos; no editor, More > Developer > Git, conecte a conta GitHub e o repositório criado pela integração. Se o Lovable criar um novo repositório, transfira o código da branch feature/plaid-live-backend para o repositório sincronizado, preservando o histórico e conferindo o diff antes de mesclar; não exclua o repositório de entrega. Não presuma que um repositório exportado manualmente esteja sincronizado.

Em More > Secrets > Add secret, configure os valores diretamente no formulário seguro:
PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ACCESS_TOKEN, PLAID_DEMO_ACCESS_KEY. A quarta variável é uma chave aleatória independente (32 caracteres no mínimo; recomenda-se 32 bytes aleatórios codificados em hexadecimal), destinada ao único operador do laboratório. Nunca utilize as credenciais Plaid como chave de acesso. No Windows, gere a chave em um terminal privado com um gerador criptográfico; armazene em gerenciador de senhas e não publique o valor. Rotacione os segredos expostos anteriormente.

O adaptador lê os bindings/env do servidor em tempo de requisição. Confirme a disponibilidade dos secrets no runtime SSR do Lovable em Preview antes de publicar. Sem a chave de acesso válida, o endpoint não chama a Plaid. Sem configuração de secrets, retorna 503. Acesse /plaid-sandbox, informe somente a chave privada do laboratório e consulte saldo e transações. A API pode retornar dados da última atualização da instituição; não promete tempo real.

Este é um laboratório de um único Item e proprietário, não autenticação multiusuário. O limite de 12 consultas/minuto é local por instância, não distribuído. Para acesso compartilhado/produção, use identidade, autorização por Item/sessão e rate limiting persistente, antes de habilitar dados reais. Não há LLM no modo privado; intenções e cálculos são determinísticos. Não confundir integração REST com MCP ativo no app. Não há serviços pagos habilitados.

Referências:
https://docs.lovable.dev/features/code-mode
https://docs.lovable.dev/integrations/github
https://docs.lovable.dev/features/secrets
https://plaid.com/docs/api/products/transactions/
https://tanstack.com/start/latest/docs/framework/react/guide/environment-variables