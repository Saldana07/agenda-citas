import { describe, expect, it } from "vitest";
import {
  ajustarACuadricula,
  encajaEnCuadricula,
  franjasCruzadas,
  horaMarcada,
  horasCuadricula,
  intervaloSugerido,
  marcarHoras,
  minutosSemana,
  semanaSchema,
} from "./semana";

const ID = "c0000000-0000-4000-8000-000000000001";

describe("franjasCruzadas", () => {
  it("detecta franjas que se cruzan el mismo día", () => {
    const f = [
      { dia: 1, inicio: "09:00", fin: "13:00" },
      { dia: 1, inicio: "12:00", fin: "15:00" },
      { dia: 2, inicio: "12:00", fin: "15:00" },
    ];
    expect([...franjasCruzadas(f)]).toEqual([0, 1]);
  });

  it("franjas contiguas no se cruzan (13:00 termina, 13:00 empieza)", () => {
    expect(
      franjasCruzadas([
        { dia: 1, inicio: "09:00", fin: "13:00" },
        { dia: 1, inicio: "13:00", fin: "18:00" },
      ]).size,
    ).toBe(0);
  });
});

describe("semanaSchema", () => {
  it("acepta una semana válida y una vacía", () => {
    expect(
      semanaSchema.safeParse({
        profesionalId: ID,
        intervaloMin: 30,
        franjas: [{ dia: 6, inicio: "09:00", fin: "14:00" }],
      }).success,
    ).toBe(true);
    expect(semanaSchema.safeParse({ profesionalId: ID, intervaloMin: 30, franjas: [] }).success).toBe(true);
  });

  it.each([
    [[{ dia: 1, inicio: "18:00", fin: "09:00" }], "cierre antes de apertura"],
    [[{ dia: 7, inicio: "09:00", fin: "10:00" }], "día fuera de rango"],
    [[{ dia: 1, inicio: "9:00", fin: "10:00" }], "hora mal escrita"],
    [
      [
        { dia: 1, inicio: "09:00", fin: "12:00" },
        { dia: 1, inicio: "11:00", fin: "13:00" },
      ],
      "franjas cruzadas",
    ],
  ])("rechaza %j (%s)", (franjas) => {
    expect(semanaSchema.safeParse({ profesionalId: ID, intervaloMin: 30, franjas }).success).toBe(false);
  });
});

describe("minutosSemana", () => {
  it("suma la duración de todas las franjas", () => {
    expect(
      minutosSemana([
        { dia: 1, inicio: "09:00", fin: "13:00" },
        { dia: 1, inicio: "14:00", fin: "18:30" },
      ]),
    ).toBe(510);
  });
});

describe("elegir horas", () => {
  const franja = (inicio: string, fin: string) => ({ dia: 1, inicio, fin });

  it("horas seguidas forman una franja; quitar una del medio la parte", () => {
    const f = marcarHoras([], 1, ["09:00", "09:30", "10:00"], 30, true);
    expect(f).toEqual([franja("09:00", "10:30")]);
    expect(marcarHoras(f, 1, ["09:30"], 30, false)).toEqual([
      franja("09:00", "09:30"),
      franja("10:00", "10:30"),
    ]);
  });

  it("marcar y desmarcar no toca el resto del día", () => {
    const dia = [franja("09:00", "13:00"), franja("14:00", "18:00")];
    expect(marcarHoras(dia, 1, ["13:00"], 60, true)).toEqual([franja("09:00", "18:00")]);
    expect(marcarHoras(dia, 1, ["20:00"], 60, false)).toEqual(dia);
    expect(marcarHoras(dia, 1, ["09:00"], 30, false)).toEqual([
      franja("09:30", "13:00"),
      franja("14:00", "18:00"),
    ]);
  });

  it("una hora está marcada solo si cabe completa, aunque cruce franjas pegadas", () => {
    expect(horaMarcada([franja("09:00", "09:30")], "09:00", 60)).toBe(false);
    expect(horaMarcada([franja("09:00", "09:30"), franja("09:30", "10:00")], "09:00", 60)).toBe(true);
  });

  it("la cuadrícula va de 6:00 a 22:00 y se amplía si el horario lo necesita", () => {
    const horas = horasCuadricula([], 30);
    expect([horas[0], horas.at(-1), horas.length]).toEqual(["06:00", "21:30", 32]);
    expect(horasCuadricula([franja("05:00", "07:00")], 60)[0]).toBe("05:00");
  });

  it("al cambiar el intervalo se conservan las horas completas", () => {
    expect(ajustarACuadricula([franja("09:00", "13:00"), franja("14:30", "18:00")], 60)).toEqual([
      franja("09:00", "13:00"),
      franja("15:00", "18:00"),
    ]);
    expect(encajaEnCuadricula([franja("09:10", "13:00")], 30)).toBe(false);
  });

  it("sugiere el intervalo según lo que duran los servicios", () => {
    expect(intervaloSugerido([30])).toBe(30);
    expect(intervaloSugerido([50, 20, 30])).toBe(30);
    expect(intervaloSugerido([180, 75])).toBe(60);
    expect(intervaloSugerido([])).toBe(30);
  });
});
