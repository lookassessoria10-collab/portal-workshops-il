import { describe, expect, it } from "vitest";
import {
  adDisplayStatus,
  clickThroughRate,
  feedAdPosition,
  normalizeAdTargetUrl,
  pickWeightedAds,
  selectAdsForPage,
  type PublicAd
} from "@/lib/ads/placements";
import { bahiaLocalToIso, isoToBahiaLocal } from "@/lib/ads/time";
import { readImageDimensions } from "@/lib/images/dimensions";

function ad(overrides: Partial<PublicAd>): PublicAd {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    advertiser: "Marca",
    kind: "sponsored",
    placement: "home_hero",
    headline: null,
    body: null,
    ctaLabel: null,
    targetUrl: "https://marca.com.br",
    imageUrl: null,
    imageAlt: null,
    workshopId: null,
    weight: 1,
    ...overrides
  };
}

describe("agenda do anúncio", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it("diferencia no ar, agendado, encerrado, pausado e arquivado", () => {
    expect(adDisplayStatus({ status: "active", startsAt: "2026-11-30T00:00:00Z", endsAt: null }, now)).toBe("running");
    expect(adDisplayStatus({ status: "active", startsAt: "2026-12-02T00:00:00Z", endsAt: null }, now)).toBe("scheduled");
    expect(adDisplayStatus({ status: "active", startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T12:00:00Z" }, now)).toBe("ended");
    expect(adDisplayStatus({ status: "paused", startsAt: "2026-11-01T00:00:00Z", endsAt: null }, now)).toBe("paused");
    expect(adDisplayStatus({ status: "archived", startsAt: "2026-11-01T00:00:00Z", endsAt: null }, now)).toBe("archived");
  });

  it("interpreta início e fim no horário de Salvador", () => {
    expect(bahiaLocalToIso("2026-12-01T08:00")).toBe("2026-12-01T11:00:00.000Z");
    expect(bahiaLocalToIso("2026-12-31T23:30")).toBe("2027-01-01T02:30:00.000Z");
    expect(bahiaLocalToIso("01/12/2026 08:00")).toBeNull();
    expect(isoToBahiaLocal("2026-12-01T11:00:00.000Z")).toBe("2026-12-01T08:00");
    expect(isoToBahiaLocal(null)).toBe("");
  });
});

describe("links de destino", () => {
  it("aceita https e caminhos do portal", () => {
    expect(normalizeAdTargetUrl("https://marca.com.br/oferta?utm_source=portal_il")).toBe("https://marca.com.br/oferta?utm_source=portal_il");
    expect(normalizeAdTargetUrl("/workshops/harmonizacao")).toBe("/workshops/harmonizacao");
  });

  it("recusa links inseguros ou ambíguos", () => {
    expect(normalizeAdTargetUrl("http://marca.com.br")).toBeNull();
    expect(normalizeAdTargetUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeAdTargetUrl("//outro-site.com")).toBeNull();
    expect(normalizeAdTargetUrl("https://usuario:senha@marca.com.br")).toBeNull();
    expect(normalizeAdTargetUrl("https://localhost")).toBeNull();
    expect(normalizeAdTargetUrl("")).toBeNull();
  });
});

describe("seleção sem poluir a página", () => {
  it("sorteia por peso sem repetir anúncios", () => {
    const ads = [ad({ id: "a", weight: 1 }), ad({ id: "b", weight: 10 }), ad({ id: "c", weight: 1 })];
    const picked = pickWeightedAds(ads, 3, () => 0.5);
    expect(new Set(picked.map((item) => item.id)).size).toBe(3);
    expect(pickWeightedAds(ads, 1, () => 0.5)[0].id).toBe("b");
    expect(pickWeightedAds([], 2)).toEqual([]);
  });

  it("respeita o limite de cada espaço", () => {
    const heroes = Array.from({ length: 7 }, (_, index) => ad({ id: `h${index}` }));
    expect(selectAdsForPage(heroes, "home_hero")).toHaveLength(4);
    const feed = [ad({ id: "f1", placement: "home_feed" }), ad({ id: "f2", placement: "home_feed" })];
    expect(selectAdsForPage(feed, "home_feed")).toHaveLength(1);
    expect(selectAdsForPage(feed, "home_hero")).toHaveLength(0);
  });

  it("na página do workshop, o anúncio direcionado tem prioridade e não vaza para outros workshops", () => {
    const ads = [
      ad({ id: "geral", placement: "workshop_sidebar", weight: 10 }),
      ad({ id: "alvo", placement: "workshop_sidebar", workshopId: "w1" }),
      ad({ id: "outro", placement: "workshop_sidebar", workshopId: "w2" })
    ];
    expect(selectAdsForPage(ads, "workshop_sidebar", { workshopId: "w1" }).map((item) => item.id)).toEqual(["alvo"]);
    expect(selectAdsForPage(ads, "workshop_sidebar", { workshopId: "w3" }).map((item) => item.id)).toEqual(["geral"]);
  });

  it("card patrocinado entra depois do terceiro workshop", () => {
    expect(feedAdPosition(8)).toBe(3);
    expect(feedAdPosition(2)).toBe(2);
    expect(feedAdPosition(0)).toBe(0);
  });

  it("taxa de clique só existe com exibições", () => {
    expect(clickThroughRate(200, 5)).toBe(0.025);
    expect(clickThroughRate(0, 3)).toBeNull();
  });
});

describe("validação da arte", () => {
  it("lê dimensões de PNG", () => {
    const png = Buffer.alloc(24);
    png.write("\x89PNG", 0, "latin1");
    png.writeUInt32BE(1920, 16);
    png.writeUInt32BE(800, 20);
    expect(readImageDimensions(png, "image/png")).toEqual({ width: 1920, height: 800 });
    expect(readImageDimensions(Buffer.from("not an image"), "image/jpeg")).toBeNull();
  });
});
