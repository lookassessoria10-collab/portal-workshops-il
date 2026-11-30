// Regras puras de classificação da audiência (sem acesso a rede ou banco).

export const audiencePageTypes = [
  "home",
  "workshop_detail",
  "registration_form",
  "registration_success",
  "privacy",
  "other"
] as const;
export type AudiencePageType = (typeof audiencePageTypes)[number];

export const audienceEventTypes = ["page_view", "form_start"] as const;
export type AudienceClientEventType = (typeof audienceEventTypes)[number];

export const audienceChannels = [
  "campaign",
  "whatsapp",
  "social",
  "search",
  "email",
  "referral",
  "unidentified"
] as const;
export type AudienceChannel = (typeof audienceChannels)[number];

export const audienceChannelLabels: Record<AudienceChannel, string> = {
  campaign: "Campanha (UTM)",
  whatsapp: "WhatsApp",
  social: "Redes sociais",
  search: "Busca",
  email: "E-mail",
  referral: "Outros sites",
  unidentified: "Origem não identificada"
};

// Robôs, verificadores e geradores de prévia de link. Uma pessoa abrindo o link pelo WhatsApp
// usa o navegador do aparelho (Chrome/Safari) e não cai aqui; o robô que gera a prévia sim.
const automatedAgentPattern = new RegExp(
  [
    // "bot" isolado ou seguido de "/" (Googlebot/2.1, GPTBot/1.0). Evita marcas de celular como CUBOT.
    "(^|[^a-z])bot([^a-z]|$)",
    "bot/",
    "crawler",
    "spider",
    "slurp",
    "facebookexternalhit",
    "facebookcatalog",
    "meta-externalagent",
    "whatsapp/",
    "^whatsapp",
    "telegrambot",
    "twitterbot",
    "linkedinbot",
    "slackbot",
    "slack-imgproxy",
    "discordbot",
    "skypeuripreview",
    "pinterest",
    "embedly",
    "vkshare",
    "redditbot",
    "applebot",
    "googlebot",
    "google-inspectiontool",
    "googleother",
    "adsbot",
    "mediapartners-google",
    "feedfetcher",
    "bingpreview",
    "bingbot",
    "yandex",
    "baiduspider",
    "duckduckbot",
    "petalbot",
    "semrush",
    "ahrefs",
    "mj12bot",
    "dotbot",
    "headlesschrome",
    "phantomjs",
    "puppeteer",
    "playwright",
    "selenium",
    "lighthouse",
    "chrome-lighthouse",
    "pagespeed",
    "gtmetrix",
    "pingdom",
    "uptimerobot",
    "statuscake",
    "vercel-screenshot",
    "vercelbot",
    "python-requests",
    "python-urllib",
    "aiohttp",
    "httpx",
    "curl/",
    "wget/",
    "node-fetch",
    "undici",
    "axios/",
    "go-http-client",
    "okhttp",
    "java/",
    "libwww-perl",
    "postmanruntime",
    "insomnia"
  ].join("|"),
  "i"
);

export function isAutomatedUserAgent(userAgent: string | null | undefined) {
  const value = (userAgent ?? "").trim();
  if (value.length < 12) return true;
  return automatedAgentPattern.test(value);
}

// Aceita somente valores de campanha simples e previsíveis.
export function sanitizeCampaignValue(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (!normalized || normalized.length > 64) return null;
  if (!/^[a-z0-9][a-z0-9._+-]*$/.test(normalized)) return null;
  return normalized;
}

// Aceita apenas um nome de domínio; nunca caminho, parâmetros ou porta.
export function sanitizeReferrerDomain(value: unknown, ownHosts: string[] = []) {
  if (typeof value !== "string") return null;
  let host = value.trim().toLowerCase();
  if (!host) return null;
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname;
    } catch {
      return null;
    }
  }
  host = host.replace(/^www\./, "").replace(/\.$/, "");
  if (host.length > 253) return null;
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return null;
  const own = ownHosts.map((item) => item.toLowerCase().replace(/^www\./, "").split(":")[0]);
  if (own.includes(host)) return null;
  return host;
}

const searchDomains = /(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.com|duckduckgo\.com|ecosia\.org|yandex\.[a-z.]+|baidu\.com|search\.brave\.com)$/;
const socialDomains = /(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|m\.facebook\.com|l\.facebook\.com|lm\.facebook\.com|l\.instagram\.com|threads\.net|tiktok\.com|youtube\.com|youtu\.be|linkedin\.com|lnkd\.in|t\.co|x\.com|twitter\.com|pinterest\.[a-z.]+|kwai\.com)$/;
const whatsappDomains = /(^|\.)(whatsapp\.com|wa\.me|web\.whatsapp\.com)$/;
const telegramDomains = /(^|\.)(t\.me|telegram\.org|telegram\.me)$/;
const emailDomains = /(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)$/;

export function classifyChannel(args: {
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrerDomain?: string | null;
}): AudienceChannel {
  const source = args.utmSource ?? "";
  const medium = args.utmMedium ?? "";
  if (source || medium || args.utmCampaign) {
    if (/whatsapp|wpp|zap/.test(`${source} ${medium}`)) return "whatsapp";
    if (/^e-?mail|newsletter/.test(medium) || /^e-?mail|newsletter/.test(source)) return "email";
    return "campaign";
  }
  const domain = args.referrerDomain ?? "";
  if (!domain) return "unidentified";
  if (whatsappDomains.test(domain)) return "whatsapp";
  if (searchDomains.test(domain)) return "search";
  if (socialDomains.test(domain) || telegramDomains.test(domain)) return "social";
  if (emailDomains.test(domain)) return "email";
  return "referral";
}

export function isAudiencePageType(value: unknown): value is AudiencePageType {
  return typeof value === "string" && (audiencePageTypes as readonly string[]).includes(value);
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}
