import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOTH_SHIFTS_LABEL, getActiveWorkshopShiftLabels, getSelectedWorkshopShifts, parseWorkshopShiftOptions } from "../lib/domain/workshop-shifts";
import { registrationCrmColumns } from "../lib/domain/registration-status";

const db = vi.hoisted(() => ({ rows: [] as any[], workshop: {} as any, failCounts: false }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect-success"); } }));
vi.mock("@/lib/auth", () => ({ requireProfile: async () => ({ id: "admin" }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({
  from(table: string) {
    const filters: Array<(row: any) => boolean> = [];
    let countOnly = false;
    let insert: any;
    let update: any;
    let single = false;
    const query: any = {
      select(_fields: string, options?: any) { countOnly = !!options?.head; return query; },
      eq(key: string, value: any) { filters.push(row => row[key] === value); return query; },
      neq(key: string, value: any) { filters.push(row => row[key] !== value); return query; },
      is(key: string, value: any) { filters.push(row => (row[key] ?? null) === value); return query; },
      in(key: string, values: any[]) { filters.push(row => values.includes(row[key])); return query; },
      not(key: string, operator: string, value: string) {
        if (operator === "in") {
          const values = value.replace(/[()]/g, "").split(",");
          filters.push(row => !values.includes(row[key]));
        }
        return query;
      },
      order() { return query; }, limit() { return query; },
      insert(value: any) { insert = value; return query; },
      update(value: any) { update = value; return query; },
      single() { single = true; return query; }, maybeSingle() { single = true; return query; },
      then(resolve: any, reject: any) {
        if (countOnly && db.failCounts) return Promise.resolve({error: new Error("offline")}).then(resolve, reject);
        let rows = table === "workshops" ? [db.workshop] : table === "registrations" ? db.rows : [];
        rows = rows.filter(row => filters.every(filter => filter(row)));
        if (insert) {
          rows = [{ id: "created", ...insert }];
          if (table === "registrations") db.rows.push(rows[0]);
        }
        if (update) rows.forEach(row => Object.assign(row, update));
        return Promise.resolve({ data: single ? rows[0] ?? null : rows, count: rows.length, error: null }).then(resolve, reject);
      }
    };
    return query;
  }
}) }));
import { submitPublicRegistration } from "../app/actions/public-registration";
import { updateRegistrationStatusAction, updateRegistrationDetailsAction } from "../app/actions/admin";
import { updateRegistrationStatusWithWaitlistAction } from "../app/actions/registration-status";
import { getAdminRegistrationList } from "../lib/supabase/admin-queries";
const id = "11111111-1111-4111-8111-111111111111";
const shifts = parseWorkshopShiftOptions("Matutino | 2\nVespertino | 1");
function participant(shift: string, status = "confirmed", rowId = "existing") {
  return { id: rowId, workshopId: id, selectedShift: shift, status, workshop: db.workshop };
}
function publicForm(shift = BOTH_SHIFTS_LABEL) {
  const form = new FormData();
  Object.entries({ workshopId: id, selectedShift: shift, fullName: "Cliente Teste", whatsapp: "71999998888", email: "teste@example.com", profession: "Esteticista", city: "Salvador", state: "BA", privacyAccepted: "on", specialty: "", companyName: "", instagramProfile: "", source: "portal" }).forEach(([k,v]) => form.set(k,v));
  return form;
}
function statusForm() { const form = new FormData(); form.set("registrationId", "target"); form.set("status", "confirmed"); return form; }
beforeEach(() => {
  db.rows = []; db.failCounts = false;
  db.workshop = { id, title: "Workshop", slug: "teste", status: "published", capacity: 3, registrationOpensAt: "2020-01-01", registrationClosesAt: "2099-01-01", registrationLimit: 100, waitlistEnabled: false, shiftSelectionEnabled: true, shiftOptions: shifts };
});
describe("ambos os turnos e presença", () => {
  it("oferece ambos apenas com dois turnos ativos e resolve as duas capacidades", () => {
    expect(getActiveWorkshopShiftLabels(true, shifts)).toEqual(["Matutino", "Vespertino", BOTH_SHIFTS_LABEL]);
    expect(getSelectedWorkshopShifts(true, shifts, BOTH_SHIFTS_LABEL)).toEqual(shifts);
    expect(getActiveWorkshopShiftLabels(false, shifts)).toEqual([]);
    expect(getActiveWorkshopShiftLabels(true, [shifts[0]])).toEqual(["Matutino"]);
  });
  it("salva uma única inscrição para ambos os turnos", async () => {
    await expect(submitPublicRegistration({}, publicForm())).rejects.toThrow("redirect-success");
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({selectedShift: BOTH_SHIFTS_LABEL, status: "new"});
  });
  it("bloqueia ambos se apenas o vespertino estiver cheio", async () => {
    db.rows = [participant("Vespertino")];
    expect(await submitPublicRegistration({}, publicForm())).toHaveProperty("message", expect.stringContaining("preenchidas"));
    expect(db.rows).toHaveLength(1);
  });
  it("conta quem escolheu ambos ao verificar um turno individual", async () => {
    db.rows = [participant(BOTH_SHIFTS_LABEL)];
    expect(await submitPublicRegistration({}, publicForm("Vespertino"))).toHaveProperty("message", expect.stringContaining("preenchidas"));
  });
  it("usa lista de espera para ambos se um turno lotar", async () => {
    db.workshop.waitlistEnabled = true; db.rows = [participant("Vespertino")];
    await expect(submitPublicRegistration({}, publicForm())).rejects.toThrow("redirect-success");
    expect(db.rows[1].status).toBe("waitlisted");
  });
  it("impede confirmação administrativa com um dos turnos cheio", async () => {
    db.rows = [participant("Vespertino"), participant(BOTH_SHIFTS_LABEL, "new", "target")];
    await expect(updateRegistrationStatusAction(statusForm())).rejects.toThrow("capacidade");
    expect(db.rows[1].status).toBe("new");
  });
  it("não conta a própria inscrição ao salvar confirmação existente", async () => {
    db.rows = [participant(BOTH_SHIFTS_LABEL, "confirmed", "target")];
    await expect(updateRegistrationStatusAction(statusForm())).resolves.toBeUndefined();
  });
  it("não confirma quando a consulta de vagas falha", async () => {
    db.rows = [participant(BOTH_SHIFTS_LABEL, "new", "target")]; db.failCounts = true;
    await expect(updateRegistrationStatusAction(statusForm())).rejects.toThrow("offline");
    expect(db.rows[0].status).toBe("new");
  });
  it("verifica vagas ao mudar uma inscrição confirmada para ambos", async () => {
    db.rows = [participant("Vespertino"), participant("Matutino", "confirmed", id)];
    const form = publicForm(); form.set("registrationId", id);
    await expect(updateRegistrationDetailsAction(form)).rejects.toThrow("capacidade");
    expect(db.rows[1].selectedShift).toBe("Matutino");
  });
  it("filtra confirmados e desistências em conjunto com o turno", async () => {
    db.rows = [participant(BOTH_SHIFTS_LABEL), participant("Vespertino", "cancelledByParticipant", "declined")];
    expect(await getAdminRegistrationList(id, "", "Vespertino", "confirmed")).toHaveLength(1);
    expect((await getAdminRegistrationList(id, "", "Vespertino", "cancelledByParticipant"))[0].id).toBe("declined");
  });
  it("mantém não comparecer em uma coluna própria, diferente de ausência no dia", () => {
    const column = registrationCrmColumns.find(column => column.title === "Não irá comparecer");
    expect(column?.statuses).toEqual(["cancelledByParticipant"]);
    expect(registrationCrmColumns.flatMap(column => column.statuses).filter(status => status === "cancelledByParticipant")).toHaveLength(1);
  });
});

describe("liberação automática de vaga", () => {
  function declineForm() { const form = new FormData(); form.set("registrationId", "target"); form.set("status", "cancelledByParticipant"); return form; }

  it("reabre as inscrições fechadas pelo limite quando um inscrito não irá comparecer", async () => {
    db.workshop.status = "registrationClosed"; db.workshop.registrationLimit = 2;
    db.rows = [participant("Matutino"), participant("Matutino", "confirmed", "target")];
    const result = await updateRegistrationStatusWithWaitlistAction(declineForm());
    expect(result).toMatchObject({ ok: true, status: "cancelledByParticipant", message: expect.stringContaining("reabertas") });
    expect(db.workshop.status).toBe("published");
  });

  it("aceita nova inscrição pública na vaga liberada", async () => {
    db.workshop.registrationLimit = 2;
    db.rows = [participant("Matutino", "new"), participant("Matutino", "cancelledByParticipant", "declined")];
    await expect(submitPublicRegistration({}, publicForm("Matutino"))).rejects.toThrow("redirect-success");
    expect(db.rows).toHaveLength(3);
  });

  it("não reabre inscrições fechadas manualmente antes do limite", async () => {
    db.workshop.status = "registrationClosed"; db.workshop.registrationLimit = 10;
    db.rows = [participant("Matutino"), participant("Matutino", "confirmed", "target")];
    await updateRegistrationStatusWithWaitlistAction(declineForm());
    expect(db.workshop.status).toBe("registrationClosed");
  });

  it("não reabre inscrições com prazo encerrado", async () => {
    db.workshop.status = "registrationClosed"; db.workshop.registrationLimit = 2; db.workshop.registrationClosesAt = "2020-02-01";
    db.rows = [participant("Matutino"), participant("Matutino", "confirmed", "target")];
    await updateRegistrationStatusWithWaitlistAction(declineForm());
    expect(db.workshop.status).toBe("registrationClosed");
  });
});

