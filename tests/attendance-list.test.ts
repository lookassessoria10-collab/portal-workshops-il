import { describe, expect, it } from "vitest";
import {
  attendanceFileName,
  formatAttendanceDate,
  formatWhatsappForList,
  parseAttendanceListScope,
  sortByName
} from "@/lib/domain/attendance-list";

describe("lista de presença", () => {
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

  it("usa confirmados como padrão", () => {
    expect(parseAttendanceListScope(undefined)).toBe("confirmados");
    expect(parseAttendanceListScope("qualquer")).toBe("confirmados");
    expect(parseAttendanceListScope("ativos")).toBe("ativos");
  });

  it("mostra a data do workshop como foi digitada", () => {
    expect(formatAttendanceDate("2026-11-18T08:00:00+00:00")).toBe("18 de novembro de 2026");
    expect(formatAttendanceDate(null)).toBe("Data a confirmar");
  });

  it("gera um nome de arquivo seguro", () => {
    expect(attendanceFileName("harmonize-gold", "Manhã")).toBe("lista-presenca-harmonize-gold-manha");
  });
});
