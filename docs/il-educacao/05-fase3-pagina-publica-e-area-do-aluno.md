# IL Educação — Fase 3: página pública, navegação e área do aluno

## Rotas

| Rota | Grupo | Acesso | Conteúdo |
| --- | --- | --- | --- |
| `/educacao` | `(public)` | público, indexável | landing + demonstração interativa |
| `/educacao/entrar`, `/cadastro`, `/nova-senha` | `(public)` | público | formulários de conta (Server Actions da Fase 2) |
| `/educacao/boas-vindas` | `(public)` | sessão (sem perfil) | completar/revisar perfil e aceitar termos vigentes |
| `/educacao/convite` | `(public)` | público; resgate exige sessão | `referrer: no-referrer`, token guardado em cookie httpOnly enquanto a pessoa entra |
| `/educacao/termos`, `/privacidade` | `(public)` | público | versão vigente do banco, com aviso de "pendente de aprovação jurídica" |
| `/educacao/acesso-suspenso`, `/sem-permissao` | `(public)` | público | mensagens |
| `/educacao/inicio` | `(education)` | aluno ativo | continuar, destaque, novos conteúdos, progresso privado, acessos ativos |
| `/educacao/experiencias` | `(education)` | aluno ativo | catálogo por assunto (exclusivas com cadeado) |
| `/educacao/experiencias/[slug]` | `(education)` | aluno ativo | metadados, aviso de simulação, estado de acesso |
| `/educacao/meus-estudos`, `/favoritos`, `/perfil` | `(education)` | aluno ativo | histórico, favoritos, preferências e pedido de exclusão |

O grupo `(education)` tem layout próprio (`EducationShell`) e cada página chama
`requireEducationStudent()` — o layout não é tratado como proteção suficiente.
Sem sessão: redireciona para `/educacao/entrar?next=…` (verificado no servidor de produção local).

Rotas de laboratório, anatomia, desafios e biblioteca **não foram criadas**: seriam telas sem
função até as Fases 4–7, e a especificação proíbe controles que não funcionam.

## Integração com o portal

- Menu principal: link "IL Educação" (no celular, "Educação") antes de "Workshops", que continua
  sendo o único destaque dourado. Também no rodapé.
- No celular (< 420 px) o cabeçalho mostra só o logo (o texto "IL Distribuidora" truncava com o
  novo link); o logo mantém `alt="IL Distribuidora"`.
- `PublicShell` ganhou duas props com padrão retrocompatível: `trackAudience` (as páginas de
  conta não entram na audiência do portal) e `showExitIntent` (a despedida sobre inscrição em
  workshops não aparece na área educacional). A landing `/educacao` conta como página "other"
  na audiência, como as demais páginas públicas.
- `robots.ts`: `/educacao` indexável; área do aluno, convite, confirmação e boas-vindas fora.
  `sitemap.ts`: inclui `/educacao`.

## Demonstração pública

`components/education/demo-experience.tsx`: observar (comparador deslizante acessível por
teclado) → decidir (múltipla escolha com feedback comentado por alternativa) → entender
(revelação progressiva) → convite ao cadastro. Usa **padrões gráficos sintéticos** identificados
como demonstrativos; não menciona produtos, materiais, tecidos ou resultados. Respeita
`prefers-reduced-motion`. Por ser demonstração pública, a correção acontece no navegador; nas
experiências reais (Fase 4) a correção será no servidor.

## Painel do aluno (regras simples, sem IA)

`lib/education/dashboard.ts`: "continuar" = progresso em andamento mais recente; "destaque" =
acessível, não concluída, pontuando assunto de interesse (+4), publicação recente (+2) e nova
(+1); "novos" = publicadas nos últimos 30 dias. Indicadores são privados.

## Resiliência

Consultas (`lib/education/queries.ts`) usam o cliente do usuário (RLS) e, se falharem (ex.:
migração 007 não aplicada), mostram listas vazias e um aviso, sem derrubar a página.

## Testes

`tests/education-phase3.test.tsx`: regras do painel, percurso completo da demonstração (slider,
feedback certo/errado, bloqueio do avanço, revelação, CTA), rótulos de conteúdo neutro e
`robots`. Verificação manual com Playwright (desktop e iPhone 13): sem erros de console e sem
rolagem horizontal.
