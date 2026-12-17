# Portal de Workshops da IL Distribuidora

Aplicação web em Next.js para substituir o fluxo de Google Forms e planilhas na divulgação, inscrição, confirmação via WhatsApp e gestão interna de workshops da IL Distribuidora.

## O que está incluído

- Área pública com página inicial, catálogo, filtros, detalhe do workshop, inscrição dinâmica, sucesso por protocolo, política de privacidade, sitemap e robots.
- Painel interno com login Supabase Auth, dashboard, criação de workshop, listagem, inscrições, abertura de WhatsApp com mensagem preenchida e alteração de situação com histórico.
- IL Educação: área educacional com cadastro de alunos, experiências interativas, editor e revisão técnica no painel (ver `docs/il-educacao/`).
- Integração real com Supabase: tabelas, índices, restrição de duplicidade ativa, RLS, políticas, storage e seeds mínimos.
- Regras críticas em TypeScript com testes unitários.
- Configuração compatível com Vercel.

## Requisitos

- Node.js compatível com Next.js 16.
- Projeto Supabase.
- Variáveis em `.env.local` baseadas em `.env.example`.

## Instalação local

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Preencha:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
APP_TIMEZONE=America/Bahia
# Audiência do portal (opcionais; ver docs/audiencia-do-portal.md)
AUDIENCE_HASH_SECRET=
AUDIENCE_COLLECTION_ENABLED=
AUDIENCE_ENVIRONMENT=
```

Em desenvolvimento a coleta de audiência fica desligada por padrão. Em produção, defina
`AUDIENCE_HASH_SECRET` com um valor longo e aleatório.

Use a publishable key do Supabase também em `NEXT_PUBLIC_SUPABASE_ANON_KEY` se o projeto estiver no padrão novo de chaves. Nunca exponha `SUPABASE_SERVICE_ROLE_KEY` no navegador. Ela é usada apenas em Server Actions e consultas internas do servidor.

## Supabase

1. Crie um projeto no Supabase.
2. Aplique as migrações de `supabase/migrations/` em ordem (001 a 008; 007 e 008 são da IL Educação). Em um banco já em uso, aplique
   apenas as que faltam, depois de confirmar o backup (ver `docs/audiencia-do-portal.md`).
3. Aplique `supabase/storage.sql`.
4. Opcionalmente aplique `supabase/seed.sql` para dados mínimos de desenvolvimento.
5. Crie o primeiro usuário em Supabase Auth.
6. Copie o ID do usuário e edite `supabase/create-first-admin.sql`.
7. Execute `supabase/create-first-admin.sql`.

As tabelas usam nomes técnicos em inglês e camelCase conforme pedido. Todas têm RLS habilitado. Visitantes leem apenas dados públicos e não consultam inscrições diretamente.

## Publicação na Vercel

1. Crie o projeto na Vercel a partir do repositório.
2. Configure as mesmas variáveis de ambiente da produção.
3. Em Supabase Auth, adicione a URL da Vercel em Site URL e Redirect URLs.
4. Execute o deploy.

## Decisões técnicas

- Next.js App Router com Server Components e Server Actions para manter operações sensíveis no servidor.
- Supabase Auth para equipe interna e Service Role apenas no servidor para operações públicas controladas.
- RLS em todas as tabelas, mesmo onde o servidor usa Service Role, para manter defesa em profundidade.
- Formulário público baseado em `formFields`, permitindo perguntas por workshop sem fixar todas as perguntas no código.
- Duplicidade bloqueada por validação de servidor e índice único parcial em `workshopId + normalizedWhatsapp`.
- WhatsApp abre conversa e registra apenas a ação de abertura, sem afirmar envio ou leitura.
- Confirmação acima da capacidade bloqueada em regra de domínio, com espaço para override administrativo justificado.
- Identidade visual derivada da referência disponível da IL: uso de vermelho institucional, preto, branco, fundos claros e UI direta.

## Testes

```bash
pnpm test       # testes unitários
pnpm lint       # ESLint (Next.js 16)
pnpm test:db    # migrações + testes de RLS em PostgreSQL local descartável
```

Os testes cobrem inscrição válida, campos obrigatórios, normalização de WhatsApp, prazo, lista de espera, capacidade, permissões, transição de status e link do WhatsApp.

## Próximos incrementos recomendados

- Tela completa de edição do construtor de formulários com regras condicionais visuais.
- Exportação CSV com seleção de colunas e registro em `auditLogs`.
- Check-in dedicado com busca em tempo real para celular/tablet.
- Notificações internas persistentes e relatórios com gráficos.
- Integração futura oficial com WhatsApp e pagamento, sem alterar o fluxo atual de confirmação humana.
