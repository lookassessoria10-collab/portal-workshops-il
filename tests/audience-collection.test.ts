import { describe, expect, it } from "vitest";
import {
  classifyChannel,
  isAutomatedUserAgent,
  sanitizeCampaignValue,
  sanitizeReferrerDomain
} from "@/lib/audience/classify";
import { getAudienceEnvironment, isAudienceCollectionEnabled } from "@/lib/audience/config";
import { hashAudienceValue, isAudienceIdentifier, newAudienceIdentifier } from "@/lib/audience/identity";
import { hasPrivacySignal, isExcludedBrowser } from "@/lib/audience/server";

const chromeAndroid =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const safariIphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const instagramInApp =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 341.0.0.36.98";
const cubotPhone =
  "Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

describe("filtro de robôs e prévias de link", () => {
  it("ignora prévias geradas por WhatsApp, Telegram e redes sociais", () => {
    expect(isAutomatedUserAgent("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isAutomatedUserAgent("WhatsApp/2.2409.2 i")).toBe(true);
    expect(isAutomatedUserAgent("TelegramBot (like TwitterBot)")).toBe(true);
    expect(isAutomatedUserAgent("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")).toBe(true);
    expect(isAutomatedUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isAutomatedUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0 Safari/537.36")).toBe(true);
    expect(isAutomatedUserAgent("curl/8.4.0")).toBe(true);
    expect(isAutomatedUserAgent("")).toBe(true);
  });

  it("conta a pessoa que abre o link pelo navegador do celular", () => {
    expect(isAutomatedUserAgent(chromeAndroid)).toBe(false);
    expect(isAutomatedUserAgent(safariIphone)).toBe(false);
    expect(isAutomatedUserAgent(instagramInApp)).toBe(false);
    expect(isAutomatedUserAgent(cubotPhone)).toBe(false);
  });
});

describe("origem do tráfego", () => {
  it("aceita apenas campos de campanha simples", () => {
    expect(sanitizeCampaignValue(" Instagram ")).toBe("instagram");
    expect(sanitizeCampaignValue("Black Friday")).toBe("black_friday");
    expect(sanitizeCampaignValue("promoção")).toBe("promocao");
    expect(sanitizeCampaignValue("<script>")).toBeNull();
    expect(sanitizeCampaignValue("https://site.com/?a=1")).toBeNull();
    expect(sanitizeCampaignValue("a".repeat(65))).toBeNull();
    expect(sanitizeCampaignValue(42)).toBeNull();
  });

  it("guarda só o domínio de referência e descarta o próprio portal", () => {
    expect(sanitizeReferrerDomain("https://l.instagram.com/?u=https%3A%2F%2Fportal&e=abc")).toBe("l.instagram.com");
    expect(sanitizeReferrerDomain("www.Google.com.br")).toBe("google.com.br");
    expect(sanitizeReferrerDomain("portal-workshops-il.vercel.app", ["portal-workshops-il.vercel.app"])).toBeNull();
    expect(sanitizeReferrerDomain("localhost")).toBeNull();
    expect(sanitizeReferrerDomain("192.168.0.1")).toBeNull();
    expect(sanitizeReferrerDomain("site.com/caminho?x=1")).toBeNull();
  });

  it("classifica canais e mantém links sem indicação como origem não identificada", () => {
    expect(classifyChannel({})).toBe("unidentified");
    expect(classifyChannel({ referrerDomain: null })).toBe("unidentified");
    expect(classifyChannel({ utmSource: "instagram", utmMedium: "social", utmCampaign: "dezembro" })).toBe("campaign");
    expect(classifyChannel({ utmSource: "whatsapp", utmMedium: "lista" })).toBe("whatsapp");
    expect(classifyChannel({ utmMedium: "email" })).toBe("email");
    expect(classifyChannel({ referrerDomain: "google.com.br" })).toBe("search");
    expect(classifyChannel({ referrerDomain: "l.instagram.com" })).toBe("social");
    expect(classifyChannel({ referrerDomain: "wa.me" })).toBe("whatsapp");
    expect(classifyChannel({ referrerDomain: "blog.exemplo.com.br" })).toBe("referral");
  });
});

describe("ambiente e ativação da coleta", () => {
  it("separa produção, preview e desenvolvimento", () => {
    expect(getAudienceEnvironment({ VERCEL_ENV: "production" })).toBe("production");
    expect(getAudienceEnvironment({ VERCEL_ENV: "preview" })).toBe("preview");
    expect(getAudienceEnvironment({})).toBe("development");
    expect(getAudienceEnvironment({ NODE_ENV: "production" })).toBe("development");
    expect(getAudienceEnvironment({ VERCEL_ENV: "preview", AUDIENCE_ENVIRONMENT: "production" })).toBe("production");
  });

  it("liga por padrão em produção e preview, desliga em desenvolvimento e respeita o interruptor", () => {
    expect(isAudienceCollectionEnabled({ VERCEL_ENV: "production" })).toBe(true);
    expect(isAudienceCollectionEnabled({ VERCEL_ENV: "preview" })).toBe(true);
    expect(isAudienceCollectionEnabled({})).toBe(false);
    expect(isAudienceCollectionEnabled({ VERCEL_ENV: "production", AUDIENCE_COLLECTION_ENABLED: "false" })).toBe(false);
    expect(isAudienceCollectionEnabled({ AUDIENCE_COLLECTION_ENABLED: "true" })).toBe(true);
  });
});

describe("identificadores e exclusões", () => {
  it("gera identificadores aleatórios e grava apenas HMAC", () => {
    const id = newAudienceIdentifier();
    expect(isAudienceIdentifier(id)).toBe(true);
    expect(newAudienceIdentifier()).not.toBe(id);
    const env = { AUDIENCE_HASH_SECRET: "segredo-de-teste" };
    const hashed = hashAudienceValue("visitor", id, env);
    expect(hashed).not.toContain(id);
    expect(hashed).toHaveLength(32);
    expect(hashAudienceValue("visitor", id, env)).toBe(hashed);
    expect(hashAudienceValue("session", id, env)).not.toBe(hashed);
    expect(hashAudienceValue("visitor", id, { AUDIENCE_HASH_SECRET: "outro" })).not.toBe(hashed);
    expect(isAudienceIdentifier("abc")).toBe(false);
    expect(isAudienceIdentifier("x".repeat(25) + ";drop")).toBe(false);
  });

  it("exclui navegadores da equipe e quem optou por não ser contado", () => {
    expect(isExcludedBrowser([{ name: "sb-abcd-auth-token", value: "x" }])).toBe(true);
    expect(isExcludedBrowser([{ name: "sb-abcd-auth-token.0", value: "x" }])).toBe(true);
    expect(isExcludedBrowser([{ name: "il_aud_staff", value: "1" }])).toBe(true);
    expect(isExcludedBrowser([{ name: "il_aud_optout", value: "1" }])).toBe(true);
    expect(isExcludedBrowser([{ name: "il_sid", value: "abc" }])).toBe(false);
  });

  it("reconhece GPC e Do Not Track", () => {
    expect(hasPrivacySignal(new Headers({ "sec-gpc": "1" }))).toBe(true);
    expect(hasPrivacySignal(new Headers({ dnt: "1" }))).toBe(true);
    expect(hasPrivacySignal(new Headers({}))).toBe(false);
  });
});
