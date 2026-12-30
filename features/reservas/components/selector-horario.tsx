"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { es } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { OpcionRadio } from "@/components/opcion-radio";
import { diaSemana, fechaEnZona, formatearFechaLarga, formatearHora, sumarDias } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { ResultadoAccion } from "@/lib/acciones";
import type { HorarioLibre } from "../tipos";

/** Días reservables desde hoy (incluido). */
const DIAS_RESERVABLES = 21;
const NOMBRES_DIAS = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];

type Franja = "manana" | "tarde";

interface Props {
  zonaHoraria: string;
  seleccionado: HorarioLibre | null;
  onSeleccionar: (h: HorarioLibre) => void;
  consultar: (fecha: string) => Promise<ResultadoAccion<HorarioLibre[]>>;
  /** Cambia cuando cambian servicio/profesional para recargar. */
  clave: string;
  /** Qué ofrecer cuando el día elegido no tiene horarios libres (p. ej. la lista de espera). */
  sinHorarios?: (fecha: string) => ReactNode;
}

const enFecha = (f: string, formato: string) =>
  formatInTimeZone(new Date(`${f}T12:00:00Z`), "UTC", formato, { locale: es });

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function SelectorHorario({
  zonaHoraria,
  seleccionado,
  onSeleccionar,
  consultar,
  clave,
  sinHorarios,
}: Props) {
  const hoy = fechaEnZona(new Date(), zonaHoraria);
  const [fecha, setFecha] = useState(hoy);
  const [franja, setFranja] = useState<Franja>("manana");
  const [horarios, setHorarios] = useState<HorarioLibre[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, iniciar] = useTransition();

  useEffect(() => {
    let vigente = true;
    iniciar(async () => {
      setError(null);
      const r = await consultar(fecha);
      if (!vigente) return;
      if (r.ok) setHorarios(r.datos);
      else {
        setHorarios([]);
        setError(r.error);
      }
    });
    return () => {
      vigente = false;
    };
    // `consultar` cambia de identidad en cada render del padre; `clave` captura sus dependencias.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fecha, clave]);

  // Calendario de lunes a domingo que cubre los días reservables.
  const ultimo = sumarDias(hoy, DIAS_RESERVABLES - 1);
  const desfase = (diaSemana(hoy) + 6) % 7;
  const lunes = sumarDias(hoy, -desfase);
  const celdas = Math.ceil((desfase + DIAS_RESERVABLES) / 7) * 7;
  const dias = Array.from({ length: celdas }, (_, i) => sumarDias(lunes, i));
  const mesInicio = mayuscula(enFecha(hoy, "LLLL yyyy"));
  const mesFin = mayuscula(enFecha(ultimo, "LLLL yyyy"));
  const tituloMes = mesInicio === mesFin ? mesInicio : `${mesInicio} – ${mesFin}`;

  // Horas separadas en mañana y tarde (hora local del negocio).
  const esManana = (h: HorarioLibre) => Number(formatInTimeZone(new Date(h.inicio), zonaHoraria, "H")) < 12;
  const manana = (horarios ?? []).filter(esManana);
  const tarde = (horarios ?? []).filter((h) => !esManana(h));
  // Si la franja elegida está vacía y la otra no, se muestra la otra.
  const franjaVisible: Franja =
    franja === "manana" && manana.length === 0 && tarde.length > 0
      ? "tarde"
      : franja === "tarde" && tarde.length === 0 && manana.length > 0
        ? "manana"
        : franja;
  const visibles = franjaVisible === "manana" ? manana : tarde;

  return (
    <div className="grid gap-5">
      <fieldset className="c-vidrio px-3 pt-3.5 pb-3">
        <legend className="sr-only">Día</legend>
        <p aria-hidden="true" className="px-1.5 pb-2.5 text-[17px] font-semibold">
          {tituloMes}
        </p>
        <div
          aria-hidden="true"
          className="grid grid-cols-7 pb-1 text-center text-xs font-semibold text-[var(--c-txt2)]"
        >
          {NOMBRES_DIAS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {dias.map((f) => {
            const fuera = f < hoy || f > ultimo;
            const esHoy = f === hoy;
            return (
              <label
                key={f}
                className={cn(
                  "group relative grid h-11 place-items-center",
                  !fuera && "c-lupa",
                  fuera ? "cursor-default" : "cursor-pointer",
                )}
              >
                <input
                  type="radio"
                  name="dia"
                  className="sr-only"
                  value={f}
                  checked={f === fecha}
                  disabled={fuera}
                  onChange={() => setFecha(f)}
                  aria-label={`${enFecha(f, "EEEE d 'de' MMMM")}${esHoy ? ", hoy" : ""}`}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-[38px] place-items-center rounded-full text-[19px] transition-colors",
                    fuera && "text-[var(--c-apagado)]",
                    !fuera && "group-hover:bg-[var(--c-relleno)]",
                    esHoy && "font-bold text-[var(--c-ac-txt)]",
                    "group-has-checked:bg-[var(--c-ac)] group-has-checked:font-semibold group-has-checked:text-white",
                    "group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-[var(--c-ac-txt)]",
                  )}
                >
                  {Number(f.slice(8))}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset aria-busy={cargando} className="grid gap-3">
        <legend className="sr-only">Hora</legend>
        <p aria-hidden="true" className="px-1 pb-1 text-xl font-bold first-letter:uppercase">
          {formatearFechaLarga(`${fecha}T17:00:00Z`, "UTC")}
        </p>
        {/* Anuncia el resultado de la consulta a lectores de pantalla. */}
        <p role="status" className="sr-only">
          {cargando || horarios === null
            ? ""
            : horarios.length === 0
              ? "No hay horarios disponibles este día."
              : `${horarios.length} horarios disponibles.`}
        </p>
        {cargando || horarios === null ? (
          <div className="grid grid-cols-4 gap-2" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11 rounded-[10px] bg-[var(--c-relleno)]" />
            ))}
          </div>
        ) : error ? (
          <p role="alert" className="px-1 text-sm text-[var(--c-rojo)]">
            {error}
          </p>
        ) : horarios.length === 0 ? (
          <>
            <p className="px-1 text-[15px] text-[var(--c-txt2)]">
              No hay horarios disponibles este día. Prueba con otro.
            </p>
            {sinHorarios?.(fecha)}
          </>
        ) : (
          <>
            <div
              role="radiogroup"
              aria-label="Franja del día"
              className="grid grid-cols-2 rounded-[10px] bg-[var(--c-relleno)] p-0.5"
            >
              {(
                [
                  ["manana", "Mañana", manana.length],
                  ["tarde", "Tarde", tarde.length],
                ] as const
              ).map(([valor, texto, n]) => (
                <label
                  key={valor}
                  className={cn(
                    "grid h-8 place-items-center rounded-lg text-sm",
                    n === 0 ? "cursor-default text-[var(--c-apagado)]" : "cursor-pointer",
                    "has-checked:bg-[var(--c-fuerte)] has-checked:font-semibold has-checked:shadow-sm",
                    "has-focus-visible:outline-2 has-focus-visible:outline-[var(--c-ac-txt)]",
                  )}
                >
                  <input
                    type="radio"
                    name="franja"
                    className="sr-only"
                    checked={franjaVisible === valor}
                    disabled={n === 0}
                    onChange={() => setFranja(valor)}
                  />
                  {texto} · {n}
                </label>
              ))}
            </div>
            {/* Una sola animación para toda la cuadrícula; key la repite al cambiar de día o franja. */}
            <div key={`${fecha}-${franjaVisible}`} className="c-enfocar grid grid-cols-4 gap-2">
              {visibles.map((h) => (
                <OpcionRadio
                  key={h.inicio}
                  name="hora"
                  value={h.inicio}
                  checked={seleccionado?.inicio === h.inicio}
                  onChange={() => onSeleccionar(h)}
                  etiqueta={formatearHora(h.inicio, zonaHoraria)}
                  className={cn(
                    "c-vidrio c-lupa grid h-11 place-items-center rounded-[10px]! text-base font-medium tabular-nums transition-[transform,background-color,color] has-checked:border-[var(--c-ac)] has-checked:bg-[var(--c-ac)] has-checked:text-white",
                    seleccionado?.inicio === h.inicio && "vt-hora",
                  )}
                >
                  {formatInTimeZone(new Date(h.inicio), zonaHoraria, "h:mm")}
                </OpcionRadio>
              ))}
            </div>
          </>
        )}
      </fieldset>
    </div>
  );
}
