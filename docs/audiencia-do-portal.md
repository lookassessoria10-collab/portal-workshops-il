# Audiência do portal

Medição própria da audiência do portal público, gravada no Supabase da IL, e área
**Audiência do portal** no painel (`/painel`). Serve para responder, com números reais, qual foi o
alcance observado no período, quais workshops atraíram mais interesse e quantas inscrições a
IL recebeu e confirmou.

> Visualizações de página **não** são impressões de anúncio. Exposição de peças patrocinadas
> deve ser medida à parte quando existirem espaços publicitários reais.

## Como cada indicador é contado

| Indicador | Regra | Fonte | Disponível desde |
|---|---|---|---|
| **Visualizações de página** | Cada exibição real de uma página pública: abertura direta, navegação interna do Next.js e recarga. Não contam prefetch de cards, nova renderização, mudança de filtro/âncora, abas abertas em segundo plano até ficarem visíveis, robôs, prévias de link (WhatsApp, Telegram, Facebook etc.), equipe, preview e desenvolvimento. Somáveis entre dias. | `portalAudienceDailyViews` | Início da coleta em produção (ver "Cobertura") |
| **Visualizações do detalhe** | Visualizações da página `/workshops/[slug]`, associadas ao ID estável do workshop (link compartilhado conta; card na página inicial não conta). | idem | idem |
| **Sessões** | Navegação contínua do mesmo navegador; termina após **30 min sem atividade**. Uma sessão que atravessa a meia-noite conta **no dia em que começou** (America/Bahia). | `portalAudienceSessions` | idem |
| **Visitantes únicos estimados** | Navegadores distintos (identificador aleatório em cookie, guardado como HMAC) contados **uma vez no intervalo inteiro** selecionado, seja semana, mês ou personalizado. O mesmo navegador que abre dois workshops conta 1 no portal e 1 em cada workshop. Dedupe disponível para períodos dentro da retenção de 13 meses. | `portalAudienceVisitorDays` | idem |
| **Início de inscrição** | Primeira digitação/escolha no formulário, uma vez por sessão e workshop. Abrir a página não conta. | `portalAudienceSessionWorkshops.formStartedAt` | idem |
| **Inscrições recebidas** | Inscrições ativas (não removidas do CRM) pela **data de criação**, do portal e cadastradas pela equipe (mostradas separadamente). | `registrations` (fonte oficial) | Todo o histórico |
| **Confirmações no período** | Data da **primeira** passagem para "Confirmada" no histórico administrativo. Inscrição de novembro confirmada em dezembro conta em dezembro. Abrir conversa no WhatsApp não é confirmação. Inscrições confirmadas sem registro no histórico aparecem à parte como "Inscrições do período atualmente confirmadas". | `registrationStatusHistory` (fonte oficial) | Todo o histórico |
| **Taxa de conversão do detalhe** | Sessões que abriram o detalhe **e** concluíram a inscrição naquele workshop ÷ sessões que abriram o detalhe, no mesmo período (dia do primeiro contato da sessão com o workshop). | `portalAudienceSessionWorkshops` | idem |
| **Origem do tráfego** | Por **sessão**, pela entrada: parâmetros `utm_source`, `utm_medium`, `utm_campaign` validados ou, na falta, o domínio do site anterior. Links sem indicação ficam como **Origem não identificada** (parcela sempre visível). | `portalAudienceSessions` | idem |

### Casos de atribuição

- **Acesso direto ao formulário** (sem abrir o detalhe na sessão): a inscrição conta no total e em
  "Concluídas sem detalhe", fora da taxa do detalhe.
- **Conclusão em outra sessão** (voltou depois de 30 min ou em outro aparelho): conta no total e não
  entra na taxa atribuída.
- **Inscrições sem vínculo confiável** (coleta bloqueada, GPC, cookies desligados, cadastro pela equipe):
  ficam no total operacional e aparecem em "Portal sem vínculo".
- O período sempre se refere à **data da atividade**. Uma visita em novembro a um workshop de dezembro
  pertence à audiência de novembro.

### Três estados que nunca se confundem

1. **Zero em período medido**: a coleta estava ativa e não houve atividade.
2. **Sem medição**: a coleta não estava ativa (antes da ativação, coleta desligada). A tela e o CSV
   mostram "Sem medição", e o gráfico mostra a faixa hachurada. Nunca são preenchidos com zero.
3. **Indisponível**: a consulta falhou agora. O bloco mostra o aviso e o restante do painel continua.

Se o filtro começar antes da ativação, a tela informa "Medido a partir de dd/mm/aaaa (x de y dias)".
A comparação com o período anterior só aparece quando os dois períodos têm cobertura completa; com base
zero mostra a diferença absoluta.

## Limitações para acompanhar uma proposta comercial

- **Não há histórico de tráfego anterior à ativação.** O código nunca usou Vercel Web Analytics nem
  outro medidor (`git log -S "@vercel/analytics"` vazio) e, em 30/11/2026, `/_vercel/insights/script.js`
  respondia 404 no portal público. Hospedagem na Vercel, sozinha, não gera histórico de audiência.
  Inscrições e confirmações têm histórico completo no Supabase.
- **Visitante único é estimado por navegador**: a mesma pessoa em dois aparelhos conta duas vezes; quem
  limpa cookies, usa navegação anônima ou GPC/"Não rastrear" pode não ser deduplicado (GPC/DNT contam
  apenas a visualização, sem sessão nem visitante). Use "alcance observado", não "pessoas únicas".
- **Não some visitantes únicos de dias, semanas ou workshops** para obter o alcance: use o valor do
  intervalo inteiro (cartão do resumo ou linha de total do CSV).
- Bloqueadores de conteúdo raramente bloqueiam um endpoint próprio, mas podem; nesses casos a visita não é
  contada (subcontagem, nunca supercontagem).
- Equipe da IL é excluída quando o navegador já entrou no painel (cookie de equipe por 400 dias, gravado
  só no login do painel depois de conferir o perfil ativo) ou usa "Não contar este navegador" na política
  de privacidade. Um colaborador que nunca entrou no painel naquele aparelho conta como visitante.
- Navegadores com sessão ativa do Supabase (equipe ou aluno da IL Educação logado) também não contam
  enquanto a sessão existir, mas alunos não recebem a marca permanente de equipe.

## Privacidade e retenção

Não são gravados na base de audiência: IP, impressão digital do dispositivo, nome, telefone, e-mail,
respostas, protocolo nem URL completa. Identificadores de visitante e sessão são aleatórios, gerados
pelo servidor e guardados apenas como HMAC (`AUDIENCE_HASH_SECRET`).

| Dado | Retenção |
|---|---|
| Cookie de sessão `il_sid` | 30 min de inatividade |
| Cookie de visitante `il_vid` | 13 meses desde a primeira visita (não é renovado) |
| `portalAudienceVisitorDays`, `visitorKey` das sessões, vínculo sessão → inscrição | 395 dias; depois são apagados/anulados |
| Recibos de evento (dedupe de reenvio) | 2 dias |
| Contadores de limite por IP (HMAC do IP + dia) | 2 horas |
| Agregados (visualizações, sessões sem identificador, origem) | Mantidos para histórico |

A limpeza roda automaticamente em ~1% das coletas (`purge_portal_audience_temporary_data`). A política de
privacidade descreve a medição e oferece "Não contar este navegador".

## Ambientes, segurança e permissões

| Variável | Padrão | Uso |
|---|---|---|
| `AUDIENCE_ENVIRONMENT` | derivado de `VERCEL_ENV` (`production`/`preview`); sem `VERCEL_ENV`, `development` | Etiqueta gravada em cada dado. O painel mostra apenas o ambiente em que está rodando. |
| `AUDIENCE_COLLECTION_ENABLED` | ligado em production/preview, desligado em development | Interruptor da coleta. `false` desliga sem novo deploy de código (basta redeploy/variável). |
| `AUDIENCE_HASH_SECRET` | derivado da service role | Segredo do HMAC. **Defina um valor próprio em produção.** Trocá-lo reinicia a contagem de visitantes. |

- Preview da Vercel pode apontar para o mesmo Supabase de produção: os dados de preview ficam com
  `environment = 'preview'`, nunca entram no relatório de produção, e o painel do preview mostra o aviso
  "dados de teste".
- **HostGator/standalone**: sem `VERCEL_ENV`, defina `AUDIENCE_ENVIRONMENT=production` para medir.
- `/api/audience` aceita só a mesma origem, até 2 KB, esquema validado, descarta robôs/prévias e limita
  120 eventos por minuto por IP (contador no banco, válido entre instâncias). Deduplicação de reenvio e
  incrementos são atômicos no banco (uma função por evento).
- Tabelas `portalAudience*` com RLS ligado e sem políticas; `anon`/`authenticated` sem privilégios. Coleta,
  fechamento de período e limpeza: só `service_role`. Relatório: `service_role` ou perfil interno ativo
  (checado dentro da função). A exportação exige `readReports` (todos os perfis internos atuais) e grava
  `auditLogs` (`audienceReportExported`). O CSV é agregado, sem participantes.

## Migração 005

`supabase/migrations/005_portal_audience.sql` é **somente aditiva**: cria tabelas `portalAudience*`,
funções e o índice `registrationStatusHistory_newStatus_changedAt_idx`. Não altera nem apaga dados,
colunas, políticas ou migrações anteriores. Pode ser reaplicada (idempotente). A versão anterior da
aplicação funciona com o banco migrado (testado).

## Ordem recomendada de publicação

1. **Backup recuperável**: no Supabase, *Database → Backups*, confirme que existe backup diário recente
   (ou PITR) **e** que a restauração é possível no plano contratado. Para garantia extra, gere um dump:
   `supabase db dump --linked -f backup-antes-005.sql` (e `--data-only` para os dados) e guarde fora do
   repositório. Anote as contagens: `select count(*) from registrations;`,
   `select count(*) from "registrationStatusHistory";`, `select count(*) from workshops;`.
2. **Aplicar a migração 005** no SQL Editor (ou `supabase db push` sem `--include-seed`), sem reset e
   sem seed. Reexecute as contagens: devem ser idênticas.
3. **Configurar na Vercel** (Production e Preview): `AUDIENCE_HASH_SECRET` (valor longo e aleatório).
   Opcional: `AUDIENCE_COLLECTION_ENABLED=false` no Preview se não quiser gravar nada do preview.
4. **Publicar a aplicação** (merge da branch). A cobertura começa no primeiro evento recebido em produção.
5. Conferir: abrir o portal em aba anônima, ver o workshop e, no painel, "Audiência do portal" com
   "Este mês"; a data de início da cobertura deve ser a de hoje.

## Desativar ou reverter preservando os dados

- **Desligar a coleta**: `AUDIENCE_COLLECTION_ENABLED=false` e redeploy. O período de cobertura é fechado
  automaticamente na próxima abertura da página inicial ou do painel; o intervalo aparece como
  "sem medição". Nada é apagado. Para fechar manualmente:
  `select close_portal_audience_collection_period('production');` (como service_role).
- **Reverter a aplicação**: promova o deploy anterior na Vercel (*Deployments → Promote/Instant Rollback*).
  A versão anterior ignora as tabelas novas; **não** remova a migração. Os dados registrados permanecem.
- Remover estruturas só se for decidido descartar a audiência, com backup e manualmente; não faz parte
  deste rollback.

## O que depende de verificação nos painéis

- **Vercel**: *Project → Analytics* (Web Analytics) e *Speed Insights*: se estiveram ativos, desde quando,
  e o detalhamento (páginas, referências, países). Se houver histórico de Web Analytics, ele usa outra
  metodologia (visitante por hash diário de IP+UA da Vercel): reporte separadamente com as datas de
  cobertura de cada fonte, sem somar períodos sobrepostos e sem distribuir o total entre workshops.
  Em 30/11/2026 o portal não carregava o script de Web Analytics (endpoint 404).
- **Vercel**: variáveis por ambiente (`VERCEL_ENV`, Supabase do preview).
- **Supabase**: backups/PITR, versão do Postgres (a migração usa `unique nulls not distinct`, Postgres 15+),
  e se o preview usa o mesmo projeto.

## Testes executados (ambiente isolado)

Banco Supabase local em Docker (projeto separado, portas próprias), base representativa com 8
workshops (abertos, encerrado, concluídos, cancelado, arquivado, rascunho), 425 inscrições, 723 linhas
de histórico, turnos, respostas dinâmicas, inscrições da equipe, removidas e casos de meia-noite.

- Fotografia de contagem + hash de todas as tabelas operacionais, políticas e vínculos antes/depois da
  migração: **idênticas**; reaplicação da migração sem erro.
- Versão anterior (commit `29c8d83`) rodando sobre o banco migrado: páginas e inscrição com turno OK.
- Cenários HTTP (12/12): mesmo navegador em dois workshops (1 visitante no portal, 1 em cada workshop);
  reenvio do mesmo evento; prévia do WhatsApp/Telegram/Facebook seguida de pessoa real; acesso direto;
  prefetch; equipe e opt-out; GPC; outra origem (403); 50 eventos simultâneos; limite de 120/min; payload
  inválido; nenhuma URL ou valor inválido gravado.
- No navegador: navegação interna, recarga, filtro/âncora, modo estrito do React, prefetch real dos cards
  no build de produção (6 prefetches, 0 eventos), formulário → protocolo → 2 recargas (1 inscrição).
- SQL: visitante que volta em dias diferentes (semana = 2 únicos, soma diária = 5), virada de mês,
  sessão às 23h50 de 31/10 conta em outubro, workshop antigo sem visitas com inscrições/confirmações e
  intervalos "sem medição", totais da tela = CSV = contagem direta no banco.
- Coleta com falha (permissão revogada no banco): inscrição recebe protocolo, histórico gravado e a
  equipe confirma pelo painel.
- Duplicidade de WhatsApp, lista de espera e confirmação manual exercitadas; suíte Vitest, `tsc`,
  `next build` e ESLint (`eslint-config-next`) nos arquivos novos/alterados.
