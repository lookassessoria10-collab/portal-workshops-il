// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  attendanceFileName,
  confirmedAttendanceStatuses,
  formatAttendanceDate,
  formatWhatsappForList,
  paginateAttendance,
  sortByName
} from "@/lib/domain/attendance-list";
import { renderAttendanceListPdf } from "@/lib/pdf/attendance-list-pdf";

describe("lista de presença", () => {
  it("inclui só confirmados e presentes", () => {
    expect(confirmedAttendanceStatuses).toEqual(["confirmed", "present"]);
  });

  it("formata o WhatsApp salvo como (DDD) 00000-0000", () => {
    expect(formatWhatsappForList("+5571987179108")).toBe("(71) 98717-9108");
    expect(formatWhatsappForList("71987179108")).toBe("(71) 98717-9108");
    expect(formatWhatsappForList("+557133334444")).toBe("(71) 3333-4444");
    expect(formatWhatsappForList("+351912345678")).toBe("+351912345678");
    expect(formatWhatsappForList(null)).toBe("");
  });

  it("ordena por nome ignorando acentos e maiúsculas", () => {
    const sorted = sortByName([{ fullName: "Évelyn" }, { fullName: "ana" }, { fullName: "Bruno" }]);
    expect(sorted.map((item) => item.fullName)).toEqual(["ana", "Bruno", "Évelyn"]);
  });

  it("mostra a data do workshop como foi digitada", () => {
    expect(formatAttendanceDate("2026-11-18T08:00:00+00:00")).toBe("18 de novembro de 2026");
    expect(formatAttendanceDate(null)).toBe("Data a confirmar");
  });

  it("gera um nome de arquivo seguro", () => {
    expect(attendanceFileName("harmonize-gold", "Manhã")).toBe("lista-presenca-harmonize-gold-manha");
  });

  it("pagina como o modelo: 20 na primeira página e 25 nas seguintes", () => {
    expect(paginateAttendance(30).pages).toEqual([{ start: 0, end: 20 }, { start: 20, end: 30 }]);
    expect(paginateAttendance(30).blankSectionOnNewPage).toBe(false);
    expect(paginateAttendance(5).blankSectionOnNewPage).toBe(false);
    expect(paginateAttendance(18).blankSectionOnNewPage).toBe(true);
    expect(paginateAttendance(0).pages).toEqual([{ start: 0, end: 0 }]);
  });

  it("gera um PDF válido", async () => {
    const pdf = await renderAttendanceListPdf({
      title: "Workshop Teste",
      subtitleLines: ["com Dra. Exemplo"],
      date: "18 de novembro de 2026",
      location: "Sede da IL · Salvador/BA",
      people: [{ id: "1", fullName: "Ana Exemplo", whatsapp: "+5571987179108", profession: "Enfermeira", specialty: null }]
    });
    expect(Buffer.from(pdf).subarray(0, 4).toString()).toBe("%PDF");
  }, 30000);
});
