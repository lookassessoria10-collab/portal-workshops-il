import { describe, expect, it } from "vitest";
import { builtinCampaigns, missingCampaignDetails, renderCampaignMessage, validateCampaignContent } from "@/lib/domain/campaigns";
import { buildWhatsappUrl } from "@/lib/domain/whatsapp";

const recipient = { fullName: "Ana Maria", workshopTitle: "Workshop & prática", startsAt: "2026-10-15T17:30:00Z", venueName: "Salvador", protocol: "IL-123", selectedShift: "Tarde" };

describe("campanhas", () => {
  it("personaliza o contato e usa o horário da Bahia independentemente do servidor", () => {
    const message = renderCampaignMessage("{primeiroNome}|{nomeCompleto}|{tituloWorkshop}|{data}|{horario}|{turno}|{protocolo}", recipient);
    expect(message).toBe("Ana|Ana Maria|Workshop & prática|15 de outubro|14:30|Tarde|IL-123");
  });
  it("preserva quebras, acentos e caracteres especiais no WhatsApp", () => {
    const message = renderCampaignMessage(builtinCampaigns[2].content, recipient, { aviso: "Atenção: café & prática!\nSala #2" });
    expect(new URL(buildWhatsappUrl("+55 (71) 99999-1234", message)).searchParams.get("text")).toBe(message);
    expect(message).toContain("café & prática!\nSala #2");
  });
  it("exige apenas os detalhes utilizados no modelo", () => {
    expect(missingCampaignDetails("{motivo}", {})).toHaveLength(1);
    expect(missingCampaignDetails("{motivo}", { motivo: "  " })).toHaveLength(1);
    expect(missingCampaignDetails("{novoHorario}", { novoHorario: "16/10 às 10h" })).toHaveLength(0);
    expect(missingCampaignDetails(builtinCampaigns[0].content, {})).toHaveLength(0);
  });
  it("recusa campos desconhecidos e textos vazios ou muito longos", () => {
    expect(validateCampaignContent("{nomeErrado}")).toContain("nomeErrado");
    expect(validateCampaignContent(" ")).toBeTruthy();
    expect(validateCampaignContent("a".repeat(4001))).toBeTruthy();
    for (const template of builtinCampaigns) expect(validateCampaignContent(template.content)).toBeNull();
  });
  it("não interpreta campos dentro dos dados inseridos", () => {
    expect(renderCampaignMessage("{aviso}", recipient, { aviso: "Use {motivo} literalmente" })).toBe("Use {motivo} literalmente");
  });
  it("oferece alternativas legíveis quando endereço, turno ou data não existem", () => {
    const message = renderCampaignMessage("{data}|{horario}|{local}|{endereco}|{turno}", { ...recipient, startsAt: "", venueName: null, selectedShift: null });
    expect(message).not.toContain("undefined");
    expect(message).toContain("horário a confirmar");
    expect(message).toContain("conforme programação");
  });
});
