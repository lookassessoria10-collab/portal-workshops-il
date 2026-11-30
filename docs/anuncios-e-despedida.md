# Espaços de anúncio e despedida do portal

## Espaços de anúncio (painel › Anúncios)

| Espaço | Onde aparece | Arte | Limite por página |
|---|---|---|---|
| Banner rotativo da abertura | Página inicial; alterna com a abertura institucional da IL (sempre o 1º slide) | 1920 x 800 px | até 4 anúncios |
| Card patrocinado na agenda | Página inicial, depois do 3º workshop | 1080 x 1350 px (igual às capas) | 1 |
| Faixa de parceiro | Página inicial, entre "Como funciona" e as perguntas | 1600 x 400 px | 1 |
| Destaque na página do workshop | Abaixo das informações do encontro; pode ser direcionado a um workshop | 1080 x 1080 px | 1 |
| Tela de inscrição recebida | Depois do protocolo | 1600 x 400 px | 1 |

Regras para o portal não ficar poluído:

- **O formulário de inscrição nunca recebe anúncio.**
- Todo anúncio mostra o rótulo **"Patrocinado · Anunciante"** ou **"Destaque IL"** (comunicação da própria IL).
- Rodízio por **peso** (1 a 10) quando há mais anúncios que o limite do espaço; um anúncio direcionado a um workshop tem prioridade na página desse workshop e não aparece nos outros.
- **Agenda:** início e término no horário de Salvador; "Pausar" tira do ar na hora e "Arquivar" encerra mantendo os resultados.
- **Banner rotativo:** troca a cada 7 s; para quando o mouse ou o foco estão nele, quando sai da tela ou com a preferência de menos movimento; tem botões, bolinhas, pausa e arraste no celular.
- **Arte:** recortada no centro e ajustada ao tamanho exato no próprio navegador, depois validada no servidor (JPG, PNG ou WebP, até 5 MB).
- **Link:** `https://` do anunciante ou caminho do portal (`/workshops/...`). O clique passa por `/api/anuncios/{id}`, que busca o destino no banco (não aceita destino vindo da URL).

### Resultados

- **Exibição** = anúncio pelo menos 50% visível por 1 segundo, com a aba visível (no banner, só o slide ativo), uma vez por exibição da página.
- **Clique** = clique no anúncio.
- Robôs, prévias de link, equipe (navegador que entrou no painel), quem usa "Não contar este navegador", preview e desenvolvimento ficam fora, com a mesma proteção da audiência (limite por minuto e deduplicação).
- Os números ficam em `adDailyStats` por dia (America/Bahia), sem dado pessoal. A taxa de clique é cliques ÷ exibições.

Quem pode: **Administrador e Editor** criam e editam (permissão `manageAds`); todos os perfis internos veem a lista e os resultados.

## Despedida ("até breve")

- **Computador:** quando o cursor sai pela parte de cima da janela (rumo às abas ou ao X), depois de 6 s na página, abre um diálogo de vidro:
  - **Não se inscreveu**, numa página de workshop: "Já garantiu sua vaga?", com o workshop atual e o botão de inscrição. Em outras páginas: "Já se inscreveu em algum workshop?".
  - **Começou o formulário e não enviou:** "Sua inscrição ainda não foi enviada", com o botão "Continuar inscrição".
  - **Já se inscreveu (ou clicou "Já me inscrevi"):** "Até breve! 👋", lembrando que a confirmação chega pelo WhatsApp.
- **Trocar de aba:** o título da aba vira um recado ("👀 Volta logo! Sua vaga te espera"). Na volta, depois de 15 s fora, aparece "Que bom te ver de volta!" por alguns segundos.
- **Fechar a aba no X:** os navegadores não permitem mensagem própria. Só no formulário, com dados digitados e não enviados, o navegador mostra o aviso padrão de saída, para a pessoa não perder o que digitou.
- **Frequência:** no máximo 1 diálogo por sessão; depois de fechado, não volta por 3 dias. Nada é exibido no painel.
- **Privacidade:** o navegador guarda apenas datas e o título do workshop iniciado, sem nenhum dado digitado.

## Publicação

1. Com backup confirmado, aplique `supabase/migrations/006_ad_spaces.sql` no SQL Editor. Ela é aditiva: cria `adCampaigns`, `adDailyStats`, o bucket público `ad-creatives` e as funções `record_ad_event` e `ad_performance_report`. Pode ser reaplicada sem efeito colateral.
2. **Sem a 006, o portal funciona normalmente sem anúncios** (testado): os espaços ficam vazios, o carrossel não aparece e o painel mostra um aviso para instalar.
3. A despedida não depende de banco e entra no ar com o deploy.
