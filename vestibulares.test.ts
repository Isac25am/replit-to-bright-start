import { describe, expect, it } from "vitest";
import { getVestibular, proximaVestibularInfo, resolveVestibularKey, VESTIBULARES } from "@/lib/vestibulares";
import { guiaDaBanca } from "@/lib/ai-prompts";

const HOJE = new Date("2026-12-09T12:00:00");

describe("vestibulares", () => {
  it("usa as datas de 2027", () => {
    expect(VESTIBULARES.ENEM_2027.dataProva).toBe("2027-11-07");
    expect(VESTIBULARES.ENEM_2027.dataConfirmada).toBe(true);
    expect(VESTIBULARES.UERJ_2027_QE1.dataProva).toBe("2027-06-06");
    expect(VESTIBULARES.UERJ_2027_QE1.dataConfirmada).toBe(false);
  });

  it("escolhe a prova futura mais próxima", () => {
    expect(proximaVestibularInfo(["ENEM_2027", "UERJ_2027_QE1"], HOJE)?.key).toBe("UERJ_2027_QE1");
    expect(proximaVestibularInfo(["ENEM_2027"], HOJE)?.key).toBe("ENEM_2027");
  });

  it("converte a chave antiga ENEM_2026 para ENEM_2027", () => {
    expect(resolveVestibularKey("ENEM_2026")).toBe("ENEM_2027");
    expect(getVestibular("ENEM_2026")?.nome).toBe("ENEM 2027");
    expect(proximaVestibularInfo(["ENEM_2026"], HOJE)?.key).toBe("ENEM_2027");
    expect(guiaDaBanca("ENEM_2026")).toBe(guiaDaBanca("ENEM_2027"));
  });

  it("ignora chaves desconhecidas", () => {
    expect(resolveVestibularKey("constructor")).toBeUndefined();
    expect(getVestibular("XYZ")).toBeUndefined();
    expect(proximaVestibularInfo(["XYZ"], HOJE)).toBeNull();
  });
});
