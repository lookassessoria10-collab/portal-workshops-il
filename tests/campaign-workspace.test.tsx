import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/app/actions/campaigns", () => ({ saveCampaignAction: mocks.save }));
vi.mock("@/components/internal/registrations-board", () => ({
  RegistrationsBoard: ({ campaign }: { campaign: { id: string; disabled: boolean } }) => <button disabled={campaign.disabled} data-campaign={campaign.id}>Abrir WhatsApp de teste</button>
}));
import { CampaignWorkspace } from "@/components/internal/campaign-workspace";
const registrations = [{
  id: "contact-1", protocol: "IL-TESTE", fullName: "Ana Teste", whatsapp: "5571999999999",
  email: null, profession: "Teste", city: "Salvador", state: "BA", selectedShift: "Tarde",
  status: "new" as const, source: null, lastContactAt: null, checkedInAt: null, createdAt: "",
  workshop: { id: "workshop-1", title: "Workshop de teste", startsAt: "2026-10-15T17:30:00Z" }
}];
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
describe("painel de campanhas", () => {
  it("bloqueia aviso incompleto e mostra a prévia preenchida", () => {
    render(<CampaignWorkspace registrations={registrations} templates={[]} canManage={false} collaboratorName="Equipe" />);
    expect(screen.queryByRole("button", { name: "Criar modelo" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Campanha selecionada"), { target: { value: "builtin:notice" } });
    expect(screen.getByRole("button", { name: "Abrir WhatsApp de teste" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Texto do aviso/), { target: { value: "Leve seu material." } });
    expect(screen.getByRole("button", { name: "Abrir WhatsApp de teste" })).toBeEnabled();
    expect(screen.getByText(/Olá, Ana! Temos um aviso/)).toHaveTextContent("Leve seu material.");
  });
  it("salva e seleciona um modelo sem alterar os contatos", async () => {
    mocks.save.mockResolvedValue({ ok: true, message: "Modelo salvo.", template: { id: "saved-1", name: "Meu aviso", content: "Olá, {primeiroNome}!", eventType: "campaign", updatedAt: "v1" } });
    render(<CampaignWorkspace registrations={registrations} templates={[]} canManage collaboratorName="Equipe" />);
    fireEvent.click(screen.getByRole("button", { name: "Criar modelo" }));
    fireEvent.change(screen.getByLabelText("Nome do modelo"), { target: { value: "Meu aviso" } });
    fireEvent.change(screen.getByLabelText(/^Mensagem/), { target: { value: "Olá, {primeiroNome}!" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    await waitFor(() => expect(screen.getByLabelText("Campanha selecionada")).toHaveValue("saved-1"));
    expect(screen.getByText("Olá, Ana!")).toBeInTheDocument();
    expect(registrations[0].status).toBe("new");
  });
  it("mantém a edição quando o salvamento falha", async () => {
    mocks.save.mockResolvedValue({ ok: false, message: "Falha temporária" });
    render(<CampaignWorkspace registrations={[]} templates={[]} canManage collaboratorName="Equipe" />);
    fireEvent.click(screen.getByRole("button", { name: "Criar modelo" }));
    fireEvent.change(screen.getByLabelText("Nome do modelo"), { target: { value: "Meu aviso" } });
    fireEvent.change(screen.getByLabelText(/^Mensagem/), { target: { value: "Texto importante" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    await screen.findByText("Falha temporária");
    expect(screen.getByLabelText(/^Mensagem/)).toHaveValue("Texto importante");
  });
});
