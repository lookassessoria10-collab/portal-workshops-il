import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/audience/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/audience/server")>();
  return { ...actual, recordAudienceEvent: vi.fn(), purgeAudienceTemporaryData: vi.fn() };
});
vi.mock("@/lib/ads/server", () => ({ recordAdEvent: vi.fn() }));

import { POST } from "@/app/api/audience/route";

function request(cookie: string) {
  return new NextRequest("https://portal.test/api/audience", {
    method: "POST",
    headers: { origin: "https://portal.test", host: "portal.test", "sec-fetch-site": "same-origin", cookie, "user-agent": "Mozilla/5.0" },
    body: "{}"
  });
}

beforeEach(() => vi.stubEnv("AUDIENCE_COLLECTION_ENABLED", "true"));
afterEach(() => vi.unstubAllEnvs());

describe("rota de audiência e navegadores logados", () => {
  it("navegador com sessão do Supabase (ex.: aluno) não é contado nem recebe a marca de equipe", async () => {
    const response = await POST(request("sb-abc-auth-token=xyz"));
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie") ?? "").not.toContain("il_aud_staff");
  });

  it("navegador já marcado como equipe continua fora da audiência", async () => {
    const response = await POST(request("il_aud_staff=1"));
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
