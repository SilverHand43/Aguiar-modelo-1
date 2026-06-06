# WhatsApp AI Agent

Agente de IA para WhatsApp com arquitetura modular e foco em producao.

## Stack

- Node.js + TypeScript
- Express
- PostgreSQL
- Prisma ORM
- OpenAI (chat, whisper e visao)
- Baileys (WhatsApp Web API)
- Docker

## Principais funcionalidades

- Mensagens de texto com memoria conversacional por usuario
- Audio: download, normalizacao, transcricao Whisper e resposta em texto
- PDF: extracao de texto, armazenamento e perguntas sobre documento
- Imagem: descricao e interpretacao com modelo multimodal
- Resumo automatico de conversas longas
- Contexto ativo com ultimas 50 mensagens por usuario
- Rate limit por usuario e tratamento global de erros

## Estrutura de pastas

src/
- controllers/
- services/
- routes/
- database/
- prisma/
- middlewares/
- utils/
- modules/
- whatsapp/
- openai/
- audio/
- pdf/
- image/
- memory/
- config/

## Modelagem de dados (Prisma)

- Users
- Messages
- Documents
- ConversationSummary

Schema completo em prisma/schema.prisma.

## Requisitos

- Node.js 20+
- Docker e Docker Compose (opcional)
- Conta OpenAI com API key

## Configuracao local

1. Copie o ambiente:

   cp .env.example .env

2. Ajuste variaveis no .env:

- DATABASE_URL
- OPENAI_API_KEY
- OPENAI_CHAT_MODEL
- OPENAI_VISION_MODEL
- OPENAI_WHISPER_MODEL

3. Instale dependencias:

   npm install

4. Gere client Prisma e rode migracoes:

   npm run prisma:generate
   npm run prisma:migrate

5. Rode em desenvolvimento:

   npm run dev

6. Escaneie o QR code exibido no terminal para autenticar o WhatsApp.

## Execucao com Docker

1. Copie o ambiente:

   cp .env.example .env

2. Ajuste DATABASE_URL no .env para apontar ao servico postgres do compose:

   DATABASE_URL=postgresql://postgres:postgres@postgres:5432/whatsapp_ai

3. Suba os servicos:

   docker compose up --build

4. Em outro terminal, rode as migracoes:

   docker compose exec api npm run prisma:deploy

## Endpoints HTTP

- GET /api/health
- POST /api/webhook/inbound

Exemplo de payload para teste:

{
  "whatsapp": "5511999999999",
  "name": "Cliente",
  "message": "Oi, me ajuda a resumir meu documento?"
}

## Fluxo principal

1. Mensagem chega via Baileys
2. Sistema identifica tipo (texto, audio, pdf, imagem)
3. Pre-processamento por tipo
4. Memoria e contexto sao montados
5. OpenAI gera resposta
6. Historico e resumo sao atualizados
7. Resposta e enviada ao WhatsApp

## Scripts npm

- npm run dev
- npm run build
- npm run start
- npm run prisma:generate
- npm run prisma:migrate
- npm run prisma:deploy
- npm run prisma:studio
- npm run typecheck

## Observacoes de producao

- Persista volume auth para manter sessao do WhatsApp
- Use segredo seguro para OPENAI_API_KEY
- Configure monitoramento de logs (Pino)
- Configure backup e politicas de retencao no Postgres
- Adicione fila (BullMQ/RabbitMQ) para alto volume de mensagens
