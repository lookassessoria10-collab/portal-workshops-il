# IL Educação — Autenticação e permissões

## Princípios

- Mesmo Supabase Auth do portal; **nenhuma** escrita ou leitura em `profiles`.
- Autorização sempre por tabelas com RLS (`educationProfiles`, `educationStaffRoles`,
  `educationAccessGrants`). `user_metadata` não é usado (é editável pelo próprio usuário).
- No servidor, a identidade vem de `supabase.auth.getUser()` (validado pelo Auth), não de `getSession()`.
- Mensagens genéricas em cadastro, login, recuperação e convites (não revelam se um e-mail
  está cadastrado ou se um convite pertence a outra pessoa).

## Fluxos

```
Cadastro      /educacao/cadastro  → educationSignUpAction (e-mail + senha)
              → e-mail do Supabase → /educacao/confirmar (?code= PKCE ou ?token_hash=&type=)
              → /educacao/boas-vindas → completeEducationProfileAction
                 (nome, profissão, UF/cidade opcionais, interesses, aceite dos termos vigentes)
              → /educacao/inicio
Login         /educacao/entrar    → educationSignInAction → next seguro (só /educacao/*)
Recuperação   educationRecoverAction → e-mail → /educacao/confirmar?next=/educacao/nova-senha
              → educationUpdatePasswordAction
Convite       /educacao/convite?token=… → redeemEducationInvitationAction
              sem sessão: guarda token em cookie httpOnly (1 h, path /educacao) → entrar/cadastro
              → após perfil, resgate automático via education_redeem_invitation()
Suspensão     educationProfiles.status = suspended|revoked (somente servidor/admin)
              → requireEducationStudent redireciona para /educacao/acesso-suspenso
Exclusão      requestEducationAccountDeletionAction → deletionRequestedAt (processo manual)
```

Confirmação de identidade: a confirmação de e-mail do Supabase Auth comprova a posse do
e-mail da conta; o convite comprova a posse do canal (WhatsApp/e-mail) pelo qual a equipe o
enviou. Não há vínculo automático por coincidência de dados.

Um usuário interno pode entrar em `/educacao/entrar` com as mesmas credenciais e completar um
perfil educacional; continua com as mesmas permissões no painel, e o perfil educacional não
acrescenta nada lá.

Configuração necessária no Supabase (**pendente, não verificada**): "Confirm email" ligado;
`Site URL`/`Redirect URLs` incluindo `https://<domínio>/educacao/confirmar`; opcionalmente,
modelos de e-mail com `{{ .SiteURL }}/educacao/confirmar?token_hash={{ .TokenHash }}&type=...`
para funcionar entre dispositivos. Atenção: os modelos de e-mail são compartilhados com o
login do painel.

## Helpers de servidor (`lib/education/auth.ts`)

- `getEducationContext()` → `{ userId, email, profile, staffRoles, acceptedCurrentTerms }`.
- `requireEducationStudent({ next, allowMissingProfile })` → redireciona para entrar,
  boas-vindas (sem perfil ou termos novos) ou acesso suspenso.
- `requireEducationStaff(permission)` → permissão educacional (`lib/education/permissions.ts`).

## Matriz de permissões

| Ação | Visitante | Aluno | Editor educ. | Revisor técnico | Admin educ. | Admin do portal (sem papel educ.) |
| --- | --- | --- | --- | --- | --- | --- |
| Ver experiência `public` (metadados e blocos) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Ver catálogo publicado (inclui premium bloqueado) | só públicas | ✔ | ✔ | ✔ | ✔ | só públicas* |
| Abrir conteúdo `free` | – | ✔ ativo | ✔ | ✔ | ✔ | – |
| Abrir conteúdo `premium` | – | com benefício válido | ✔ | ✔ | ✔ | – |
| Ver rascunhos / versões em revisão | – | – | ✔ | ✔ | ✔ | – |
| Ler gabaritos | – | – (só após responder, via servidor) | ✔ | ✔ | ✔ | – |
| Editar conteúdo em rascunho | – | – | ✔ | – | ✔ | – |
| Enviar para revisão | – | – | ✔ | – | ✔ | – |
| Aprovar / pedir ajustes (não o autor) | – | – | – | ✔ | ✔ | – |
| Publicar / arquivar | – | – | – | – | ✔ | – |
| Criar/revogar convites, conceder/revogar acesso | – | – | – | – | ✔ | – |
| Ver dados de alunos | – | só os próprios | – | – | ✔ | – |
| Conceder papéis educacionais | – | – | – | – | ✔ | ✔ |
| Ler inscrições, notas, auditoria e audiência do portal | – | – | – | – | – | ✔ (regras atuais) |

\* O admin do portal não recebe papel educacional automaticamente; ele pode concedê-lo a si
mesmo, o que fica registrado em `educationStaffRoles.grantedBy`.

Para convites ligados a inscrições, a ação do servidor (Fase 7) exigirá **as duas** permissões:
`manageInvitations` (educacional) e `manageRegistrations` (portal), pois a escolha de
participantes lê dados de inscrição.

## Testes

- `tests/education-domain.test.ts` — permissões, acesso, editorial, convites, Zod, redirecionamento.
- `tests/education-auth-actions.test.ts` — Server Actions com Supabase simulado (sem enumeração,
  sem `profiles`, sem cookie de equipe, id da sessão, status não gravável, convite pendente).
- `tests/education-migration.test.ts` — análise estática da 007 (aditiva, RLS em todas as tabelas,
  grants mínimos, `search_path`).
- `supabase/tests/education_rls.test.sql` — 93 verificações reais de RLS/funções/gatilhos em
  PostgreSQL local (`pnpm test:db`).
