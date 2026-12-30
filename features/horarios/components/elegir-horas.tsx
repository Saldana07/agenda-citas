"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  aMinutos,
  DIAS_SEMANA,
  encajaEnCuadricula,
  horaMarcada,
  horasCuadricula,
  marcarHoras,
  type Franja,
} from "../semana";

const MOMENTOS = [
  { nombre: "Mañana", desde: 0, hasta: 12 * 60 },
  { nombre: "Tarde", desde: 12 * 60, hasta: 18 * 60 },
  { nombre: "Noche", desde: 18 * 60, hasta: 24 * 60 },
] as const;

/** "14:30" → "2:30" (el grupo ya dice si es mañana, tarde o noche). */
const corta = (h: string) => `${Number(h.slice(0, 2)) % 12 || 12}:${h.slice(3)}`;
const completa = (h: string) => `${corta(h)} ${Number(h.slice(0, 2)) < 12 ? "a. m." : "p. m."}`;

/** Cuadrícula de horas de un día: se tocan las que se atienden. */
export function ElegirHoras({
  franjas,
  intervalo,
  onCambiar,
  menuCopiar,
}: {
  franjas: Franja[];
  intervalo: number;
  onCambiar: (dia: number, nuevas: Franja[]) => void;
  menuCopiar: (dia: number, nombre: string) => ReactNode;
}) {
  const [dia, setDia] = useState<number>(1);
  const delDia = (d: number) => franjas.filter((f) => f.dia === d);
  const contar = (d: number) => {
    const fs = delDia(d);
    return horasCuadricula(fs, intervalo).filter((h) => horaMarcada(fs, h, intervalo)).length;
  };

  const actuales = delDia(dia);
  const nombre = DIAS_SEMANA.find((d) => d.dia === dia)!.nombre;
  const horas = horasCuadricula(actuales, intervalo);
  const marcar = (cuales: string[], valor: boolean) =>
    onCambiar(dia, marcarHoras(actuales, dia, cuales, intervalo, valor));

  return (
    <div className="grid gap-4 rounded-lg border p-3 sm:p-4">
      <fieldset>
        <legend className="sr-only">Día de la semana</legend>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {DIAS_SEMANA.map((d) => {
            const n = contar(d.dia);
            return (
              <label
                key={d.dia}
                className={cn(
                  "grid cursor-pointer place-items-center rounded-lg border py-2 text-sm transition-colors hover:bg-muted",
                  "has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                )}
              >
                <input
                  type="radio"
                  name="dia-horas"
                  className="sr-only"
                  checked={dia === d.dia}
                  onChange={() => setDia(d.dia)}
                  aria-label={`${d.nombre}: ${n === 0 ? "cerrado" : `${n} horas elegidas`}`}
                />
                <span aria-hidden="true" className="font-medium">
                  {d.corto}
                </span>
                <span aria-hidden="true" className="text-xs opacity-75">
                  {n === 0 ? "—" : n}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-1">
        <h3 className="mr-auto font-medium">
          {nombre}
          <span className="block text-sm font-normal text-muted-foreground">
            {actuales.length === 0 ? "Cerrado: toca las horas que atiendes" : "Toca para poner o quitar"}
          </span>
        </h3>
        {actuales.length === 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCambiar(dia, [{ dia, inicio: "09:00", fin: "18:00" }])}
          >
            Usar 9:00 a 6:00
          </Button>
        ) : (
          <>
            {menuCopiar(dia, nombre)}
            <Button type="button" variant="ghost" size="sm" onClick={() => onCambiar(dia, [])}>
              Cerrar día
            </Button>
          </>
        )}
      </div>

      {!encajaEnCuadricula(actuales, intervalo) && (
        <p className="text-sm text-muted-foreground">
          Este día tiene horas que no caen en esta cuadrícula (
          {actuales.map((f) => `${completa(f.inicio)} a ${completa(f.fin)}`).join(", ")}). Para verlas
          completas usa «Escribir rangos».
        </p>
      )}

      {MOMENTOS.map((m) => {
        const delMomento = horas.filter((h) => aMinutos(h) >= m.desde && aMinutos(h) < m.hasta);
        const todas = delMomento.every((h) => horaMarcada(actuales, h, intervalo));
        return (
          <fieldset key={m.nombre} className="grid gap-2">
            <legend className="sr-only">{`${nombre}, ${m.nombre.toLowerCase()}`}</legend>
            <div className="flex items-center justify-between">
              <span aria-hidden="true" className="text-sm text-muted-foreground">
                {m.nombre}
              </span>
              <button
                type="button"
                className="rounded text-sm underline-offset-4 hover:underline"
                aria-label={`${todas ? "Quitar" : "Marcar"} toda la ${m.nombre.toLowerCase()} del ${nombre.toLowerCase()}`}
                onClick={() => marcar(delMomento, !todas)}
              >
                {todas ? "Quitar todas" : "Marcar todas"}
              </button>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1.5">
              {delMomento.map((h) => (
                <label
                  key={h}
                  className={cn(
                    "c-lupa relative grid h-11 cursor-pointer touch-manipulation place-items-center rounded-lg border bg-card text-sm tabular-nums",
                    "not-has-checked:hover:bg-muted",
                    "has-checked:border-primary has-checked:bg-primary has-checked:font-medium has-checked:text-primary-foreground",
                    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={horaMarcada(actuales, h, intervalo)}
                    onChange={(e) => marcar([h], e.target.checked)}
                    aria-label={`${nombre} ${completa(h)}`}
                  />
                  {corta(h)}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
