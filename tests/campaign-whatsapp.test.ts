import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), from: vi.fn(), redirect: vi.fn(), update: vi.fn(), insert: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireProfile: mocks.auth }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ from: mocks.from }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
import { openWhatsappAction } from "@/app/actions/admin";
function form(campaignId: string) {
  const result = new FormData();
  result.set("registrationId", "registration-1");
  result.set("campaignId", campaignId);
  return result;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ id: "admin", fullName: "Equipe" });
  mocks.redirect.mockImplementation((url: string) => { throw new Error("REDIRECT " + url); });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.from.mockImplementation((table: string) => {
    if (table === "contactLogs") return { insert: mocks.insert };
    const chain = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn(), update: mocks.update };
    for (const key of ["select", "eq", "is"] as const) chain[key].mockReturnValue(chain);
    chain.single.mockResolvedValue({ data: table === "registrations" ? {
      id: "registration-1", protocol: "IL-TESTE", fullName: "Ana Teste", selectedShift: "Tarde", normalizedWhatsapp: "5571999999999",
      workshop: { title: "Workshop teste", startsAt: "2026-10-15T17:30:00Z", locationName: "Salvador", unitName: "IL Salvador", venue: null }
    } : { id: "a93ea265-e95f-43e0-8b54-1e4d88d2f473", content: "Olá, {primeiroNome}. {aviso}", updatedAt: "v2" }, error: null });
    return chain;
  });
});
describe("WhatsApp com campanha", () => {
  it("monta o aviso e preserva os dados e a situação do contato", async () => {
    const data = form("builtin:notice"); data.set("aviso", "Leve seu material.");
    await expect(openWhatsappAction(data)).rejects.toThrow("REDIRECT");
    const url = new URL(mocks.redirect.mock.calls[0][0]);
    expect(url.searchParams.get("text")).toContain("Olá, Ana!");
    expect(url.searchParams.get("text")).toContain("Leve seu material.");
    expect(mocks.auth).toHaveBeenCalledWith("openWhatsapp");
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ lastContactAt: expect.any(String) });
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: "opened", result: "conversationOpened" }));
  });
  it("não registra contato nem abre WhatsApp quando falta o motivo", async () => {
    await expect(openWhatsappAction(form("builtin:cancellation"))).rejects.toThrow("Preencha");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
  it("exige nova conferência se o modelo foi editado desde a prévia", async () => {
    const data = form("a93ea265-e95f-43e0-8b54-1e4d88d2f473"); data.set("campaignUpdatedAt", "v1");
    await expect(openWhatsappAction(data)).rejects.toThrow("campanha foi editada");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
  it("mantém a mensagem anterior para chamadas sem campanha", async () => {
    await expect(openWhatsappAction(form(""))).rejects.toThrow("REDIRECT");
    expect(new URL(mocks.redirect.mock.calls[0][0]).searchParams.get("text")).toContain("Você poderá comparecer?");
  });
  it("envia a confirmação com a data, o horário e o local do workshop do contato", async () => {
    await expect(openWhatsappAction(form("builtin:confirmation"))).rejects.toThrow("REDIRECT");
    expect(new URL(mocks.redirect.mock.calls[0][0]).searchParams.get("text"))
      .toContain("que acontecerá em 15 de outubro, às 17:30, em Salvador - IL Salvador.");
  });
});
