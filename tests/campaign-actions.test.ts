import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireProfile: vi.fn(), from: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireProfile: mocks.requireProfile }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ from: mocks.from }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { listCampaignsAction, saveCampaignAction } from "@/app/actions/campaigns";

const template = { id: "a93ea265-e95f-43e0-8b54-1e4d88d2f473", name: "Lembrete", content: "Olá, {primeiroNome}", eventType: "campaign", updatedAt: "2026-09-23T12:00:00Z" };
function form(id = "") {
  const result = new FormData();
  for (const [key, value] of Object.entries({ ...template, id })) result.set(key, value);
  return result;
}
function query(data: unknown = template, error: unknown = null) {
  const chain = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), insert: vi.fn(), update: vi.fn(), maybeSingle: vi.fn() };
  for (const key of ["select", "eq", "insert", "update"] as const) chain[key].mockReturnValue(chain);
  chain.maybeSingle.mockResolvedValue({ data, error });
  chain.order.mockResolvedValue({ data: data ? [data] : [], error });
  mocks.from.mockReturnValue(chain);
  return chain;
}
beforeEach(() => { vi.clearAllMocks(); mocks.requireProfile.mockResolvedValue({ id: "admin", role: "admin" }); });
describe("salvamento isolado das campanhas", () => {
  it("cria apenas um modelo e exige permissão administrativa", async () => {
    const chain = query();
    expect((await saveCampaignAction(form())).ok).toBe(true);
    expect(mocks.requireProfile).toHaveBeenCalledWith("manageSettings");
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith("messageTemplates");
    expect(chain.insert).toHaveBeenCalledWith(expect.objectContaining({ name: "Lembrete", isActive: true, isDefault: false }));
  });
  it("não consulta nem modifica inscritos quando a autorização falha", async () => {
    mocks.requireProfile.mockRejectedValue(new Error("Sem permissão"));
    await expect(saveCampaignAction(form())).rejects.toThrow("Sem permissão");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("evita sobrescrever edição concorrente", async () => {
    const chain = query(null);
    const result = await saveCampaignAction(form(template.id));
    expect(result.ok).toBe(false);
    expect(result.message).toContain("outra pessoa");
    expect(chain.eq).toHaveBeenCalledWith("updatedAt", template.updatedAt);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it("rejeita campos desconhecidos antes de gravar", async () => {
    const data = form(); data.set("content", "{senha}");
    expect((await saveCampaignAction(data)).ok).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("mostra falha de leitura sem impedir os modelos padrão", async () => {
    query(null, { message: "Unavailable" });
    const result = await listCampaignsAction();
    expect(result.templates).toEqual([]);
    expect(result.error).toContain("modelos padrão");
    expect(mocks.requireProfile).toHaveBeenCalledWith("openWhatsapp");
  });
});
