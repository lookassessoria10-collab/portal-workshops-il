import { describe, expect, it } from "vitest";
import { occupiesRegistrationSeat } from "../lib/domain/registration-status";
import { hasPermission } from "../lib/domain/permissions";
import {
  canConfirmWithinCapacity,
  canTransitionRegistrationStatus,
  normalizeWhatsapp,
  publicRegistrationSchema,
  shouldWaitlist
} from "../lib/domain/registration";
import {
  registrationCrmColumns,
  registrationStatusOptions
} from "../lib/domain/registration-status";
import { isRegistrationOpen, isRegistrationUpcoming, publicSituation } from "../lib/domain/workshop";
import { parseWorkshopShiftOptions } from "../lib/domain/workshop-shifts";
import { buildWhatsappUrl, renderMessageTemplate } from "../lib/domain/whatsapp";

describe("regras de inscrição", () => {
  it("valida uma inscrição pública válida", () => {
    const parsed = publicRegistrationSchema.safeParse({
      workshopId: "00000000-0000-0000-0000-000000000000",
      fullName: "Participante Exemplo",
      whatsapp: "(71) 99999-9999",
      email: "teste@example.com",
      profession: "Biomédica",
      city: "Salvador",
      state: "BA",
      privacyAccepted: true,
      answers: {}
    });
    expect(parsed.success).toBe(true);
  });

  it("bloqueia campos obrigatórios ausentes", () => {
    const parsed = publicRegistrationSchema.safeParse({
      workshopId: "00000000-0000-0000-0000-000000000000",
      fullName: "",
      whatsapp: "",
      profession: "",
      city: "",
      state: "",
      privacyAccepted: false,
      answers: {}
    });
    expect(parsed.success).toBe(false);
  });

  it("normaliza WhatsApp brasileiro para padrão internacional", () => {
    expect(normalizeWhatsapp("(71) 99999-8888")).toBe("+5571999998888");
    expect(normalizeWhatsapp("5571999998888")).toBe("+5571999998888");
  });

  it("identifica lista de espera quando limite de inscrições foi atingido", () => {
    expect(shouldWaitlist({ receivedCount: 45, registrationLimit: 45, waitlistEnabled: true })).toBe(true);
    expect(shouldWaitlist({ receivedCount: 44, registrationLimit: 45, waitlistEnabled: true })).toBe(false);
  });

  it("impede confirmação acima da capacidade sem liberação administrativa", () => {
    expect(canConfirmWithinCapacity({ confirmedCount: 30, capacity: 30 })).toBe(false);
    expect(canConfirmWithinCapacity({ confirmedCount: 30, capacity: 30, override: true })).toBe(true);
  });

  it("preserva histórico por permitir transições operacionais esperadas", () => {
    expect(canTransitionRegistrationStatus("new", "confirmed")).toBe(true);
    expect(canTransitionRegistrationStatus("present", "confirmed")).toBe(false);
  });

  it("organiza todas as situações nas colunas do CRM", () => {
    const statusesInColumns = registrationCrmColumns.flatMap((column) => column.statuses);
    expect(new Set(statusesInColumns)).toEqual(new Set(registrationStatusOptions.map((option) => option.value)));
  });
});

describe("regras de workshop", () => {
  const now = new Date("2026-08-05T12:00:00-03:00");

  it("abre inscrições dentro do prazo", () => {
    expect(
      isRegistrationOpen({
        status: "published",
        registrationOpensAt: "2026-08-01T12:00:00-03:00",
        registrationClosesAt: "2026-08-10T12:00:00-03:00",
        now
      })
    ).toBe(true);
  });

  it("bloqueia inscrição fora do prazo", () => {
    expect(
      isRegistrationOpen({
        status: "published",
        registrationOpensAt: "2026-08-01T12:00:00-03:00",
        registrationClosesAt: "2026-08-02T12:00:00-03:00",
        now
      })
    ).toBe(false);
  });

  it("identifica inscrições que ainda serão abertas", () => {
    expect(
      isRegistrationUpcoming({
        status: "published",
        registrationOpensAt: "2026-08-10T12:00:00-03:00",
        now
      })
    ).toBe(true);
  });

  it("calcula situação pública de últimas vagas e encerrado", () => {
    expect(
      publicSituation({
        status: "published",
        isOpen: true,
        isUpcoming: false,
        confirmedCount: 28,
        capacity: 30,
        receivedCount: 30,
        registrationLimit: 45,
        lastSpotsThreshold: 5,
        waitlistEnabled: true
      })
    ).toBe("Últimas vagas");
  });

  it("exibe vagas em breve antes da abertura", () => {
    expect(
      publicSituation({
        status: "published",
        isOpen: false,
        isUpcoming: true,
        confirmedCount: 0,
        capacity: 30,
        receivedCount: 0,
        registrationLimit: 45,
        lastSpotsThreshold: 5,
        waitlistEnabled: true
      })
    ).toBe("Vagas em breve");
  });

  it("interpreta turnos com quantidade de vagas", () => {
    expect(parseWorkshopShiftOptions("Manhã | 20\nTarde | 15")).toEqual([
      { label: "Manhã", capacity: 20, isActive: true },
      { label: "Tarde", capacity: 15, isActive: true }
    ]);
  });

  it("encerra vagas ao atingir o limite total de inscrições", () => {
    expect(
      publicSituation({
        status: "published",
        isOpen: true,
        isUpcoming: false,
        confirmedCount: 20,
        capacity: 30,
        receivedCount: 45,
        registrationLimit: 45,
        lastSpotsThreshold: 5,
        waitlistEnabled: true
      })
    ).toBe("Vagas encerradas");
  });
});

describe("permissões e WhatsApp", () => {
  it("respeita permissões por função", () => {
    expect(hasPermission("support", "manageRegistrations")).toBe(true);
    expect(hasPermission("support", "manageUsers")).toBe(false);
    expect(hasPermission("admin", "viewAuditLogs")).toBe(true);
  });

  it("prepara mensagem e link sem afirmar envio", () => {
    const message = renderMessageTemplate("Olá, {primeiroNome}. Protocolo {protocolo}.", {
      primeiroNome: "Ana",
      protocolo: "IL-20260805-ABCDE"
    });
    expect(message).toContain("Ana");
    expect(buildWhatsappUrl("+5571999998888", message)).toContain("wa.me/5571999998888");
  });
});

describe("liberação de vaga", () => {
  it("libera a vaga quando o inscrito não irá comparecer, é cancelado ou inválido", () => {
    expect(occupiesRegistrationSeat("cancelledByParticipant")).toBe(false);
    expect(occupiesRegistrationSeat("cancelledByTeam")).toBe(false);
    expect(occupiesRegistrationSeat("invalid")).toBe(false);
  });

  it("mantém a vaga ocupada nas demais situações", () => {
    for (const status of ["new", "awaitingContact", "contacted", "awaitingResponse", "confirmed", "waitlisted", "present", "absent"] as const) {
      expect(occupiesRegistrationSeat(status)).toBe(true);
    }
  });
});
