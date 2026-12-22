# IL Educação — Fase 5: manual do editor e procedimento de revisão técnica

## Acesso

- Endereço: `/painel/educacao` (link "IL Educação" no menu do painel do portal).
- Exige **papel educacional** (`educationStaffRoles`), não o papel do portal. Um admin do portal
  sem papel educacional vê "Sem permissão". Revisores técnicos externos entram por
  `/educacao/entrar` e são levados ao painel educacional **sem** precisar de perfil de aluno e sem
  qualquer acesso a inscrições, anúncios ou audiência.
- Conceder papéis (por enquanto pelo SQL Editor, como admin do portal):
  `insert into public."educationStaffRoles" ("userId", role) values ('<uuid>', 'educationEditor');`
  (tela de gestão de papéis: fase de convites/alunos).

| Papel | Pode |
| --- | --- |
| Editor educacional | criar e editar rascunhos, enviar mídias, enviar para revisão, criar nova versão, duplicar |
| Revisor técnico | ler tudo (inclusive gabaritos), aprovar ou pedir ajustes (nunca na própria versão) |
| Administrador educacional | tudo acima + publicar e arquivar |

## Manual do editor

1. **Nova experiência** → escolha um dos 8 modelos (Caso simulado, Experiência de anatomia,
   Laboratório de produtos, Desafio visual, Aula interativa, Workshop comentado, Comparação de
   tecnologias, Linha do tempo educacional) ou "Em branco"; informe título, endereço, tipo,
   acesso (público/gratuito/exclusivo) e assunto.
2. **Sequência de blocos** (coluna esquerda): clique para editar; "Adicionar bloco após o
   selecionado" lista os 13 tipos agrupados em Conteúdo, Visual e Perguntas e decisões.
3. **Bloco selecionado** (centro): subir/descer, duplicar, excluir; campos do bloco gerados
   automaticamente (listas de alternativas, etapas, momentos e pontos com adicionar/reordenar/
   remover). Em "Imagem com pontos clicáveis", escolha a imagem e **clique sobre ela** para
   posicionar o ponto selecionado (coordenadas relativas, valem em qualquer tela).
4. **Gabarito protegido** (moldura tracejada): alternativa(s) correta(s), comentário por
   alternativa, explicação, ordem correta, pares, classificação das escolhas. Não vai ao aluno
   antes da resposta.
5. **Navegação**: "seguir para o próximo", "encerrar" ou "ir para" outro bloco; em decisões, um
   destino por escolha; marque "retorno intencional" quando quiser permitir voltar.
6. **Dados desta versão** (direita): título, descrição, objetivo educacional, autor, especialista
   (cadastro existente de instrutores), nível, minutos, capa, bloco inicial, marca de simulação e
   resumo das alterações.
7. **Verificação** (direita, ao vivo): lista problemas (campos obrigatórios, gabarito incoerente,
   destino inexistente, etapa inacessível, ciclo, caminho sem saída) — clique para ir ao bloco.
8. **Prévia**: percorre a experiência com o mesmo motor do aluno (correção e ramificações), sem
   gravar progresso.
9. **Salvar rascunho**: grava tudo de uma vez (metadados, blocos e gabaritos) numa transação; se
   outra pessoa salvou depois que você abriu, o sistema recusa e pede para recarregar.
   O navegador avisa ao sair com alterações não salvas.
10. **Mídias**: envie JPG/PNG/WebP (protegida até 10 MB, pública até 5 MB) ou PDF (até 20 MB) com
    texto alternativo, **licença** e marcações de simulação/gerada artificialmente. O servidor
    confere a assinatura real do arquivo; SVG não é aceito. Não envie imagens de pacientes reais.
11. **Duplicar** cria uma nova experiência (rascunho) a partir da versão aberta; **Criar nova
    versão** (em publicadas/arquivadas) abre um rascunho v+1 com os mesmos blocos e chaves.

## Procedimento de revisão técnica

```
Rascunho ──enviar──▶ Aguardando revisão ──aprovar──▶ Aprovado ──publicar──▶ Publicado ──▶ Arquivado
   ▲                     │  │                                      (anterior → Arquivado)
   └──retirar────────────┘  └─pedir ajustes (com justificativa)─▶ Ajustes solicitados ──reenviar──▶
```

1. Envio para revisão, aprovação e publicação **só passam sem erros de verificação** (servidor
   e banco conferem; o botão fica bloqueado com alterações não salvas).
2. O revisor abre pela **fila de revisão**, confere: texto, caráter fictício das simulações,
   imagens (licença, revisão, não identificáveis, não sintéticas como referência definitiva),
   gabaritos e comentários, ramificações (prévia de cada caminho), referências verificáveis,
   ausência de promessa de resultado e de recomendação individualizada.
3. Decide: **Aprovar** ou **Solicitar ajustes** (justificativa obrigatória). O autor não revisa a
   própria versão (regra no banco), exceto quem tem a permissão individual de publicação direta (009),
   que usa **Publicar sem revisão**.
4. O administrador educacional **publica**. A versão anterior é arquivada, mas alunos que já a
   começaram continuam nela até concluir.
5. Versões em revisão, aprovadas ou publicadas são **imutáveis** (inclusive para o servidor);
   qualquer correção = nova versão, que passa de novo pela revisão.
6. Registro: `educationReviews` (decisão, nota, revisor, data), carimbos na versão (envio, revisão,
   aprovação, publicação, autor, revisor) e `educationAuditLogs` (salvamentos e mudanças).

Publicação agendada: ainda não implementada (precisa de tarefa agendada); hoje a publicação é imediata.

## Implementação

- Migração `008_education_editor.sql`: `education_save_draft` (*security invoker*: a RLS da 007
  continua valendo; transação única; controle de concorrência por `updatedAt`) e
  `education_write_audit` (auditoria apenas pela equipe).
- `lib/education/editor/spec.ts` (formulários por tipo de bloco), `templates.ts` (modelos),
  `data.ts` (leituras com o cliente do usuário).
- `app/actions/education-editor.ts`: criar, salvar, transição (com validação), nova versão,
  duplicar, configurações (acesso, assunto, patrocínio identificado, ocultar do catálogo), mídias.
- Páginas `app/(internal)/painel/educacao/**` com `EducationStaffShell` próprio.

## Testes

- `tests/education-editor.test.ts` (16): cobertura especificação × motor, padrões válidos,
  modelos (8, navegáveis, sem ciclos, sem conteúdo inventado), salvamento (tipos, chaves,
  concorrência, gabarito descartado), bloqueio de revisão com erros, autor × revisor × publicação,
  upload (licença, SVG, arquivo disfarçado), redirecionamento após login.
- `supabase/tests/education_editor.test.sql` (13): salvamento atômico real, ordem, gabarito,
  concorrência, rollback em erro, remoção de blocos, versão em revisão bloqueada, revisor e aluno
  sem edição, auditoria.
- Verificação visual do editor e da prévia com Playwright (página temporária removida).
