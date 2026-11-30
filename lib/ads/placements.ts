// Espaços de anúncio do portal e regras puras de exibição (sem banco).
// Cada espaço tem um formato fixo de arte, um limite de peças por página e um lugar definido,
// para o portal não ficar poluído. O formulário de inscrição nunca recebe anúncios.

export const adPlacements = ["home_hero", "home_feed", "home_strip", "workshop_sidebar", "success_page"] as const;
export type AdPlacement = (typeof adPlacements)[number];

export type AdFormat = { width: number; height: number; label: string };

export const adPlacementInfo: Record<
  AdPlacement,
  { label: string; where: string; format: AdFormat; maxPerPage: number; workshopTarget: boolean; tip: string }
> = {
  home_hero: {
    label: "Banner rotativo da abertura",
    where: "Página inicial, alterna com a abertura institucional da IL",
    format: { width: 1920, height: 800, label: "1920 x 800 px (horizontal)" },
    maxPerPage: 4,
    workshopTarget: false,
    tip: "Deixe o lado esquerdo da arte mais limpo: o título e o botão aparecem por cima."
  },
  home_feed: {
    label: "Card patrocinado na agenda",
    where: "Página inicial, entre os cards de workshops (no máximo 1)",
    format: { width: 1080, height: 1350, label: "1080 x 1350 px (vertical, igual às capas)" },
    maxPerPage: 1,
    workshopTarget: false,
    tip: "Mesmo formato das capas dos workshops, para o card se integrar à agenda."
  },
  home_strip: {
    label: "Faixa de parceiro",
    where: "Página inicial, entre \"Como funciona\" e as perguntas frequentes",
    format: { width: 1600, height: 400, label: "1600 x 400 px (faixa larga)" },
    maxPerPage: 1,
    workshopTarget: false,
    tip: "Ideal para marca de parceiro com uma frase curta."
  },
  workshop_sidebar: {
    label: "Destaque na página do workshop",
    where: "Página de detalhe, abaixo das informações do encontro",
    format: { width: 1080, height: 1080, label: "1080 x 1080 px (quadrado)" },
    maxPerPage: 1,
    workshopTarget: true,
    tip: "Pode ser direcionado a um workshop específico (ex.: marca do produto usado no encontro)."
  },
  success_page: {
    label: "Tela de inscrição recebida",
    where: "Depois do protocolo, para quem acabou de se inscrever",
    format: { width: 1600, height: 400, label: "1600 x 400 px (faixa larga)" },
    maxPerPage: 1,
    workshopTarget: false,
    tip: "Momento de alta atenção: use para ofertas e conteúdos relacionados."
  }
};

export const adKindLabels = { sponsored: "Patrocinado", house: "Destaque IL" } as const;
export type AdKind = keyof typeof adKindLabels;

export type PublicAd = {
  id: string;
  advertiser: string;
  kind: AdKind;
  placement: AdPlacement;
  headline: string | null;
  body: string | null;
  ctaLabel: string | null;
  targetUrl: string;
  imageUrl: string | null;
  imageAlt: string | null;
  workshopId: string | null;
  weight: number;
};

export type AdScheduleFields = {
  status: "active" | "paused" | "archived";
  startsAt: string;
  endsAt: string | null;
};

export type AdDisplayStatus = "running" | "scheduled" | "ended" | "paused" | "archived";

export const adDisplayStatusLabels: Record<AdDisplayStatus, string> = {
  running: "No ar",
  scheduled: "Agendado",
  ended: "Encerrado",
  paused: "Pausado",
  archived: "Arquivado"
};

export function adDisplayStatus(ad: AdScheduleFields, now = new Date()): AdDisplayStatus {
  if (ad.status === "archived") return "archived";
  if (ad.status === "paused") return "paused";
  if (new Date(ad.startsAt) > now) return "scheduled";
  if (ad.endsAt && new Date(ad.endsAt) <= now) return "ended";
  return "running";
}

export function isAdPlacement(value: unknown): value is AdPlacement {
  return typeof value === "string" && (adPlacements as readonly string[]).includes(value);
}

// Link de destino: https (site do anunciante) ou caminho interno do portal (/workshops/...).
export function normalizeAdTargetUrl(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return /^\/[A-Za-z0-9\-._~/?#[\]@!$&'()*+,;=%]*$/.test(trimmed) ? trimmed : null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isExternalAdUrl(url: string) {
  return !url.startsWith("/");
}

// Sorteio ponderado sem repetição: peso maior aparece mais vezes, sem excluir os demais.
export function pickWeightedAds<T extends { weight: number }>(ads: T[], count: number, random: () => number = Math.random): T[] {
  const pool = [...ads];
  const picked: T[] = [];
  while (pool.length && picked.length < count) {
    const total = pool.reduce((sum, ad) => sum + Math.max(1, ad.weight), 0);
    let threshold = random() * total;
    let index = 0;
    for (; index < pool.length - 1; index += 1) {
      threshold -= Math.max(1, pool[index].weight);
      if (threshold < 0) break;
    }
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

// Workshop: anúncios direcionados àquele workshop têm prioridade; os gerais completam.
export function selectAdsForPage(ads: PublicAd[], placement: AdPlacement, options: { workshopId?: string | null; random?: () => number } = {}) {
  const info = adPlacementInfo[placement];
  const eligible = ads.filter((ad) => ad.placement === placement && (!ad.workshopId || ad.workshopId === options.workshopId));
  const targeted = eligible.filter((ad) => ad.workshopId && ad.workshopId === options.workshopId);
  const general = eligible.filter((ad) => !ad.workshopId);
  const first = pickWeightedAds(targeted, info.maxPerPage, options.random);
  return [...first, ...pickWeightedAds(general, info.maxPerPage - first.length, options.random)];
}

// Posição do card patrocinado na agenda: depois do terceiro workshop (ou no fim, se houver menos).
export function feedAdPosition(workshopCount: number) {
  return Math.min(3, workshopCount);
}

export function clickThroughRate(impressions: number, clicks: number) {
  return impressions > 0 ? clicks / impressions : null;
}
