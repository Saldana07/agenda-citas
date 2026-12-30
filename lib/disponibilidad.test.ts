import { describe, expect, it } from "vitest";
import {
  calcularHorariosLibres,
  seCruzan,
  unirProfesionales,
  type EntradaDisponibilidad,
  type Intervalo,
} from "./disponibilidad";

// Lunes 2030-01-07. Bogotá es UTC-5 (sin horario de verano).
const FECHA = "2030-01-07";
const TZ = "America/Bogota";
const bog = (hora: string, fecha = FECHA) => new Date(`${fecha}T${hora}:00-05:00`);
const iv = (ini: string, fin: string): Intervalo => ({ inicio: bog(ini), fin: bog(fin) });
const horas = (r: Intervalo[]) =>
  r.map((s) =>
    s.inicio.toLocaleTimeString("es-CO", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }),
  );

function base(extra: Partial<EntradaDisponibilidad> = {}): EntradaDisponibilidad {
  return {
    fecha: FECHA,
    zonaHoraria: TZ,
    duracionMin: 30,
    bufferMin: 0,
    horarios: [{ diaSemana: 1, horaInicio: "09:00", horaFin: "12:00" }],
    bloqueos: [],
    citas: [],
    ahora: new Date("2030-01-01T00:00:00Z"),
    antelacionMinimaMin: 0,
    ...extra,
  };
}

describe("seCruzan", () => {
  it("intervalos que solo se tocan en el borde no se cruzan", () => {
    expect(seCruzan(iv("09:00", "10:00"), iv("10:00", "11:00"))).toBe(false);
    expect(seCruzan(iv("10:00", "11:00"), iv("09:00", "10:00"))).toBe(false);
  });
  it("detecta cruces parciales, contenidos e idénticos", () => {
    expect(seCruzan(iv("09:00", "10:00"), iv("09:59", "11:00"))).toBe(true);
    expect(seCruzan(iv("09:00", "12:00"), iv("10:00", "10:30"))).toBe(true);
    expect(seCruzan(iv("09:00", "10:00"), iv("09:00", "10:00"))).toBe(true);
  });
});

describe("calcularHorariosLibres", () => {
  it("genera horarios cada 15 minutos que caben completos en la franja", () => {
    const r = calcularHorariosLibres(base());
    expect(horas(r)).toEqual([
      "09:00",
      "09:15",
      "09:30",
      "09:45",
      "10:00",
      "10:15",
      "10:30",
      "10:45",
      "11:00",
      "11:15",
      "11:30",
    ]);
    expect(r[0]!.fin.getTime() - r[0]!.inicio.getTime()).toBe(30 * 60_000);
  });

  it("el último horario termina exactamente al cierre", () => {
    const r = calcularHorariosLibres(base({ duracionMin: 60 }));
    expect(horas(r).at(-1)).toBe("11:00");
  });

  it("devuelve los instantes en UTC correctos para la zona del negocio", () => {
    const r = calcularHorariosLibres(base());
    expect(r[0]!.inicio.toISOString()).toBe("2030-01-07T14:00:00.000Z");
  });

  it("día sin horario laboral: no hay horarios", () => {
    expect(calcularHorariosLibres(base({ fecha: "2030-01-06" }))).toEqual([]); // domingo
    expect(calcularHorariosLibres(base({ horarios: [] }))).toEqual([]);
  });

  it("un servicio más largo que la franja no tiene horarios", () => {
    expect(calcularHorariosLibres(base({ duracionMin: 181 }))).toEqual([]);
  });

  it("borde exacto: una cita que termina a las 10:00 permite empezar a las 10:00", () => {
    const r = calcularHorariosLibres(base({ citas: [iv("09:30", "10:00")] }));
    expect(horas(r)).toContain("10:00");
    expect(horas(r)).not.toContain("09:30");
    expect(horas(r)).not.toContain("09:45");
  });

  it("borde exacto: se puede terminar justo cuando empieza otra cita", () => {
    const r = calcularHorariosLibres(base({ citas: [iv("10:00", "10:30")] }));
    expect(horas(r)).toContain("09:30"); // 9:30-10:00
    expect(horas(r)).not.toContain("09:45"); // 9:45-10:15 se cruza
    expect(horas(r)).toContain("10:30");
  });

  it("descarta horarios que se cruzan con una cita existente", () => {
    const r = calcularHorariosLibres(base({ citas: [iv("10:00", "10:30")] }));
    expect(horas(r)).toEqual(["09:00", "09:15", "09:30", "10:30", "10:45", "11:00", "11:15", "11:30"]);
  });

  it("el buffer del servicio nuevo no puede pisar la siguiente cita", () => {
    // 30 min + 15 de buffer: 9:30 ocuparía hasta 10:15 y choca con la cita de 10:00.
    const r = calcularHorariosLibres(base({ bufferMin: 15, citas: [iv("10:00", "10:30")] }));
    expect(horas(r)).toContain("09:15"); // ocupa hasta 10:00 exacto
    expect(horas(r)).not.toContain("09:30");
  });

  it("la ocupación de una cita existente incluye su buffer (ocupado_hasta)", () => {
    const r = calcularHorariosLibres(base({ citas: [iv("10:00", "10:40")] }));
    expect(horas(r)).not.toContain("10:30");
    expect(horas(r)).toContain("10:45");
  });

  it("el buffer puede extenderse más allá del cierre", () => {
    const r = calcularHorariosLibres(base({ bufferMin: 30 }));
    expect(horas(r).at(-1)).toBe("11:30");
  });

  it("un bloqueo parte el día en dos", () => {
    const r = calcularHorariosLibres(base({ bloqueos: [iv("10:00", "11:00")] }));
    expect(horas(r)).toEqual(["09:00", "09:15", "09:30", "11:00", "11:15", "11:30"]);
  });

  it("un bloqueo que cubre todo el día deja el día sin horarios", () => {
    const r = calcularHorariosLibres(
      base({ bloqueos: [{ inicio: bog("00:00"), fin: new Date("2030-01-08T05:00:00Z") }] }),
    );
    expect(r).toEqual([]);
  });

  it("un bloqueo de otro día no afecta", () => {
    const r = calcularHorariosLibres(
      base({ bloqueos: [{ inicio: bog("09:00", "2030-01-08"), fin: bog("12:00", "2030-01-08") }] }),
    );
    expect(r).toHaveLength(11);
  });

  it("respeta la antelación mínima", () => {
    const r = calcularHorariosLibres(base({ ahora: bog("09:20"), antelacionMinimaMin: 60 }));
    expect(horas(r)[0]).toBe("10:30"); // 9:20 + 60 = 10:20 -> primer paso >= 10:20
  });

  it("un horario que empieza exactamente en el límite de antelación es válido", () => {
    const r = calcularHorariosLibres(base({ ahora: bog("09:00"), antelacionMinimaMin: 60 }));
    expect(horas(r)[0]).toBe("10:00");
  });

  it("fechas pasadas no tienen horarios", () => {
    expect(calcularHorariosLibres(base({ ahora: new Date("2030-02-01T00:00:00Z") }))).toEqual([]);
  });

  it("soporta varias franjas el mismo día (almuerzo)", () => {
    const r = calcularHorariosLibres(
      base({
        horarios: [
          { diaSemana: 1, horaInicio: "09:00", horaFin: "10:00" },
          { diaSemana: 1, horaInicio: "14:00", horaFin: "15:00" },
        ],
      }),
    );
    expect(horas(r)).toEqual(["09:00", "09:15", "09:30", "14:00", "14:15", "14:30"]);
  });

  it("franjas solapadas no duplican horarios", () => {
    const r = calcularHorariosLibres(
      base({
        horarios: [
          { diaSemana: 1, horaInicio: "09:00", horaFin: "10:00" },
          { diaSemana: 1, horaInicio: "09:30", horaFin: "10:30" },
        ],
      }),
    );
    const h = horas(r);
    expect(new Set(h).size).toBe(h.length);
    expect(h).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00"]);
  });

  it("acepta horas con segundos (formato de PostgreSQL)", () => {
    const r = calcularHorariosLibres(
      base({ horarios: [{ diaSemana: 1, horaInicio: "09:00:00", horaFin: "10:00:00" }] }),
    );
    expect(r).toHaveLength(3);
  });

  it("paso personalizado", () => {
    const r = calcularHorariosLibres(base({ pasoMin: 30 }));
    expect(horas(r)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
  });

  it("entradas inválidas devuelven lista vacía", () => {
    expect(calcularHorariosLibres(base({ fecha: "2030-02-30" }))).toEqual([]);
    expect(calcularHorariosLibres(base({ fecha: "no-es-fecha" }))).toEqual([]);
    expect(calcularHorariosLibres(base({ duracionMin: 0 }))).toEqual([]);
    expect(calcularHorariosLibres(base({ pasoMin: 0 }))).toEqual([]);
    expect(calcularHorariosLibres(base({ bufferMin: -5 }))).toEqual([]);
  });

  it("funciona en zonas con horario de verano (día del cambio en Nueva York)", () => {
    // 2030-03-10: en Nueva York a las 2:00 se adelanta a las 3:00.
    const r = calcularHorariosLibres({
      ...base(),
      fecha: "2030-03-10",
      zonaHoraria: "America/New_York",
      horarios: [{ diaSemana: 0, horaInicio: "01:00", horaFin: "04:00" }],
      duracionMin: 60,
      pasoMin: 60,
    });
    // 1:00 EST (06:00Z) y 3:00 EDT (07:00Z): la franja real dura 2 horas.
    expect(r.map((s) => s.inicio.toISOString())).toEqual([
      "2030-03-10T06:00:00.000Z",
      "2030-03-10T07:00:00.000Z",
    ]);
  });

  it("no depende de la zona horaria de la máquina", () => {
    const a = calcularHorariosLibres(base({ zonaHoraria: "America/Bogota" }));
    const b = calcularHorariosLibres(base({ zonaHoraria: "Europe/Madrid" }));
    expect(a[0]!.inicio.toISOString()).toBe("2030-01-07T14:00:00.000Z");
    expect(b[0]!.inicio.toISOString()).toBe("2030-01-07T08:00:00.000Z");
  });
});

describe("unirProfesionales", () => {
  it("deja un profesional por hora, priorizando el orden recibido, y ordena", () => {
    const r = unirProfesionales([
      { profesionalId: "a", horarios: [iv("10:00", "10:30")] },
      { profesionalId: "b", horarios: [iv("09:00", "09:30"), iv("10:00", "10:30")] },
    ]);
    expect(r.map((h) => [horas([h])[0], h.profesionalId])).toEqual([
      ["09:00", "b"],
      ["10:00", "a"],
    ]);
  });
});
