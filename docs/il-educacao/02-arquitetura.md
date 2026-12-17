# IL Educação — Arquitetura

## Princípios

1. **Integrada, não paralela**: mesmo app Next.js, mesmo Supabase (Auth, Postgres, Storage),
   mesmos componentes visuais e padrões de código. Nada de sistema independente.
2. **Separação de privilégios**: o mundo educacional tem tabelas, funções SQL e papéis próprios.
   Uma conta educacional nunca concede acesso ao painel; um usuário interno pode ter também
   um perfil educacional, mas os dois conjuntos de permissões não se misturam.
3. **Dados, não páginas**: experiências são dados (versões + blocos tipados) renderizados por
   um motor com registro central de tipos de bloco (Fase 4).
4. **Servidor decide**: autorização, correção de respostas, pontuação, progresso e acesso são
   calculados no servidor; o navegador recebe somente o que pode ver.
5. **Aditivo e reversível**: migrações apenas criam objetos; o rollback é remover os objetos
   `education*` (ver `docs/il-educacao/03-banco-de-dados.md`).

## Camadas

```
app/(public)/educacao/**            landing, demonstração, entrar, cadastro, convite, termos (Fase 3)
app/(education)/educacao/**         área do aluno autenticada (Fase 3+)
app/(internal)/painel/educacao/**   painel educacional (Fase 5+)
app/actions/education-*.ts          Server Actions (validam sessão + papel + Zod)
app/educacao/auth/confirmar/route.ts  confirmação de e-mail / recuperação (Supabase verifyOtp)
lib/education/
  permissions.ts   papéis e permissões educacionais (puro, testado)
  access.ts        avaliação de acesso por benefícios (puro, espelha a função SQL)
  editorial.ts     máquina de estados editorial (pura, espelha a função SQL)
  invitations.ts   geração e hash de tokens de convite
  schemas.ts       contratos Zod (cadastro, perfil, preferências, convites)
  auth.ts          sessão educacional no servidor (getUser + educationProfiles + staff roles)
supabase/migrations/007_education_foundation.sql
supabase/tests/                      stub local do Supabase + testes SQL de RLS
```

## Fluxo de dados

- Leitura do aluno: cliente Supabase **do usuário** (RLS) para o que é dele (perfil, progresso,
  favoritos, acessos) e para conteúdo publicado autorizado.
- Escrita sensível (progresso, respostas, pontuação, eventos): Server Action valida a sessão com
  `auth.getUser()`, confere o perfil educacional ativo e o acesso, calcula no servidor e grava
  com o cliente *service role*. Alunos não têm grant de escrita nessas tabelas.
- Mudanças de estado editorial, resgate de convites, aceite de termos e criação de versões:
  funções SQL `security definer` que conferem `auth.uid()` e o papel educacional.
- Gabaritos (`educationBlockSecrets`) são lidos somente pelo servidor (service role) ou equipe.

## Decisões registradas

| Decisão | Motivo |
| --- | --- |
| `educationStaffRoles` separado de `profiles.role` | revisores externos não podem herdar acesso a inscrições; admin interno não vira editor educacional automaticamente |
| Admin interno pode **conceder** papéis educacionais | resolve o *bootstrap* sem dar poder editorial implícito |
| `educationCategories` própria | não misturar taxonomia do catálogo de workshops |
| `educationAuditLogs` própria | `auditLogs.actorId` referencia `profiles`, inviável para revisores externos |
| Gabaritos em tabela separada | evita depender de "não selecionar a coluna" |
| Progresso fixado em `versionId` | regra de não substituir silenciosamente experiências em andamento |
| Vídeos fora do Storage por ora | decisão de infraestrutura de vídeo pendente (Fase 7); só campos para URL externa |
| Publicação agendada adiada | exige job agendado; por ora a publicação é imediata via função |
