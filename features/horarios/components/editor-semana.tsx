"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { guardarHorarioSemana } from "../acciones";
import {
  ajustarACuadricula,
  DIAS_SEMANA,
  franjasCruzadas,
  INTERVALOS,
  intervaloParaDuracion,
  intervaloSugerido,
  minutosSemana,
  type Franja,
} from "../semana";
import { ElegirHoras } from "./elegir-horas";

export interface ServicioEditor {
  nombre: string;
  duracion_min: number;
  buffer_min: number;
}

/** Franja con una clave estable para React mientras se edita. */
interface FranjaEditable extends Franja {
  clave: number;
}

const MODOS = [
  { valor: "horas", nombre: "Elegir horas" },
  { valor: "rangos", nombre: "Escribir rangos" },
] as const;
type Modo = (typeof MODOS)[number]["valor"];

const textoIntervalo = (min: number) => (min === 60 ? "1 hora" : `${min} min`);

const COPIAR_A = [
  { etiqueta: "Lunes a viernes", dias: [1, 2, 3, 4, 5] },
  { etiqueta: "Lunes a sábado", dias: [1, 2, 3, 4, 5, 6] },
  { etiqueta: "Todos los días", dias: [0, 1, 2, 3, 4, 5, 6] },
] as const;

let siguienteClave = 1;
const conClave = (f: Franja): FranjaEditable => ({ ...f, clave: siguienteClave++ });
const ordenar = (fs: FranjaEditable[]) =>
  [...fs].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio));
const comparable = (fs: readonly Franja[]) =>
  JSON.stringify(
    [...fs]
      .map(({ dia, inicio, fin }) => ({ dia, inicio, fin }))
      .sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)),
  );

function formatearHoras(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function EditorSemana({
  profesionalId,
  profesionalNombre,
  inicial,
  intervaloInicial,
  servicios,
}: {
  profesionalId: string;
  profesionalNombre: string;
  inicial: Franja[];
  /** null = nunca se ha elegido: el cliente ve horas cada 15 min. */
  intervaloInicial: number | null;
  servicios: ServicioEditor[];
}) {
  const [modo, setModo] = useState<Modo>("horas");
  const [intervalo, setIntervalo] = useState(
    () => intervaloInicial ?? intervaloSugerido(servicios.map((s) => s.duracion_min)),
  );
  const [intervaloGuardado, setIntervaloGuardado] = useState(intervaloInicial);
  const [franjas, setFranjas] = useState<FranjaEditable[]>(() => inicial.map(conClave));
  const [guardado, setGuardado] = useState(() => comparable(inicial));
  const [pendiente, iniciar] = useTransition();

  const cruzadas = franjasCruzadas(franjas);
  const invalidas = new Set(franjas.filter((f) => f.fin <= f.inicio).map((f) => f.clave));
  const hayErrores = cruzadas.size > 0 || invalidas.size > 0;
  const cambioIntervalo =
    intervalo !== intervaloGuardado && (intervaloGuardado !== null || franjas.length > 0);
  const cambios = comparable(franjas) !== guardado || cambioIntervalo;

  // La sugerencia inicial de intervalo no es un cambio del usuario: no hay nada que descartar.
  const puedeDescartar = cambios && (comparable(franjas) !== guardado || intervaloGuardado !== null);

  const delDia = (dia: number) => franjas.filter((f) => f.dia === dia);

  const cambiarIntervalo = (nuevo: number) => {
    setIntervalo(nuevo);
    if (modo === "horas") setFranjas((fs) => ajustarACuadricula(fs, nuevo).map(conClave));
  };

  const reemplazarDia = (dia: number, nuevas: Franja[]) =>
    setFranjas((fs) => ordenar([...fs.filter((f) => f.dia !== dia), ...nuevas.map(conClave)]));

  const descartar = () => {
    setFranjas((JSON.parse(guardado) as Franja[]).map(conClave));
    if (intervaloGuardado !== null) setIntervalo(intervaloGuardado);
  };

  const actualizar = (clave: number, campo: "inicio" | "fin", valor: string) =>
    setFranjas((fs) => fs.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)));

  const quitar = (clave: number) => setFranjas((fs) => fs.filter((f) => f.clave !== clave));

  const agregar = (dia: number) =>
    setFranjas((fs) => {
      const delDiaActual = fs.filter((f) => f.dia === dia).sort((a, b) => a.fin.localeCompare(b.fin));
      const ultima = delDiaActual.at(-1);
      // Primera franja: 9:00–18:00. Siguientes: una hora después de la anterior.
      const nueva = ultima
        ? { dia, inicio: sumarHora(ultima.fin, 60), fin: sumarHora(ultima.fin, 240) }
        : { dia, inicio: "09:00", fin: "18:00" };
      return ordenar([...fs, conClave(nueva)]);
    });

  const alternarDia = (dia: number, abierto: boolean) =>
    abierto ? agregar(dia) : setFranjas((fs) => fs.filter((f) => f.dia !== dia));

  const copiar = (desde: number, dias: readonly number[]) =>
    setFranjas((fs) => {
      const origen = fs.filter((f) => f.dia === desde);
      const resto = fs.filter((f) => f.dia === desde || !dias.includes(f.dia));
      const copias = dias
        .filter((d) => d !== desde)
        .flatMap((d) => origen.map((f) => conClave({ dia: d, inicio: f.inicio, fin: f.fin })));
      return ordenar([...resto, ...copias]);
    });

  const guardar = () =>
    iniciar(async () => {
      const datos = franjas.map(({ dia, inicio, fin }) => ({ dia, inicio, fin }));
      const r = await guardarHorarioSemana({ profesionalId, franjas: datos, intervaloMin: intervalo });
      if (r.ok) {
        setGuardado(comparable(datos));
        setIntervaloGuardado(intervalo);
        toast.success(`Horario de ${profesionalNombre} guardado. Tus clientes ya ven los nuevos horarios.`);
      } else toast.error(r.error);
    });

  // Con limpieza, una cita ocupa más que su hora y se "come" la siguiente.
  const conLimpieza = servicios.find((s) => s.buffer_min > 0 && s.duracion_min % intervalo === 0);
  const opciones = [...new Set([...INTERVALOS, intervalo])].sort((a, b) => a - b);

  const menuCopiar = (dia: number, nombre: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" aria-label={`Copiar el horario del ${nombre}`}>
          <Copy className="size-4" />
          Copiar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Copiar el horario del {nombre.toLowerCase()} a…</DropdownMenuLabel>
        {COPIAR_A.map((op) => (
          <DropdownMenuItem key={op.etiqueta} onSelect={() => copiar(dia, op.dias)}>
            {op.etiqueta}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <fieldset>
          <legend className="sr-only">Cómo definir el horario</legend>
          <div className="flex rounded-lg bg-muted p-1">
            {MODOS.map((m) => (
              <label
                key={m.valor}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-sm text-muted-foreground",
                  "has-checked:bg-background has-checked:font-medium has-checked:text-foreground has-checked:shadow-sm",
                  "has-focus-visible:outline-2 has-focus-visible:outline-ring",
                )}
              >
                <input
                  type="radio"
                  name="modo-horario"
                  className="sr-only"
                  checked={modo === m.valor}
                  onChange={() => setModo(m.valor)}
                />
                {m.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          Horas cada
          <select
            value={intervalo}
            onChange={(e) => cambiarIntervalo(Number(e.target.value))}
            className="h-9 max-w-64 rounded-md border border-input bg-background px-2 text-sm"
          >
            {opciones.map((i) => {
              const duran = servicios.filter((s) => intervaloParaDuracion(s.duracion_min) === i);
              return (
                <option key={i} value={i}>
                  {textoIntervalo(i)}
                  {duran.length > 0 && ` (${duran.map((s) => s.nombre).join(", ")})`}
                </option>
              );
            })}
          </select>
        </label>
      </div>

      {conLimpieza && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          «{conLimpieza.nombre}» tiene {conLimpieza.buffer_min} min de limpieza después de cada cita: cuando
          alguien reserve, la hora siguiente dejará de salir. Si no la necesitas, ponla en 0 en Servicios.
        </p>
      )}

      {modo === "horas" ? (
        <ElegirHoras
          franjas={franjas}
          intervalo={intervalo}
          onCambiar={reemplazarDia}
          menuCopiar={menuCopiar}
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {DIAS_SEMANA.map(({ dia, nombre }) => {
            const fs = delDia(dia);
            const abierto = fs.length > 0;
            const idDia = `dia-${dia}`;
            const errorDia = fs.some((f) => invalidas.has(f.clave))
              ? "La hora de cierre debe ser posterior a la de apertura."
              : fs.some((f) => cruzadas.has(franjas.indexOf(f)))
                ? "Hay franjas que se cruzan."
                : null;
            return (
              <li key={dia} className="grid gap-3 p-3 sm:grid-cols-[8.5rem_1fr_auto] sm:items-start">
                <div className="flex items-center gap-3 sm:pt-1.5">
                  <Switch id={idDia} checked={abierto} onCheckedChange={(v) => alternarDia(dia, v)} />
                  <label htmlFor={idDia} className="font-medium">
                    {nombre}
                  </label>
                </div>

                <div className="grid gap-2">
                  {!abierto && <p className="text-sm text-muted-foreground sm:pt-1.5">Cerrado</p>}
                  {fs.map((f) => {
                    const malo = invalidas.has(f.clave) || cruzadas.has(franjas.indexOf(f));
                    return (
                      <div key={f.clave} className="flex items-center gap-1.5">
                        <Input
                          type="time"
                          step={900}
                          value={f.inicio}
                          aria-label={`${nombre}: abre a las`}
                          aria-invalid={malo}
                          aria-describedby={malo ? `${idDia}-error` : undefined}
                          onChange={(e) => actualizar(f.clave, "inicio", e.target.value)}
                          className="w-full max-w-40 min-w-0"
                        />
                        <span aria-hidden="true" className="text-muted-foreground">
                          a
                        </span>
                        <Input
                          type="time"
                          step={900}
                          value={f.fin}
                          aria-label={`${nombre}: cierra a las`}
                          aria-invalid={malo}
                          aria-describedby={malo ? `${idDia}-error` : undefined}
                          onChange={(e) => actualizar(f.clave, "fin", e.target.value)}
                          className="w-full max-w-40 min-w-0"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Quitar franja de ${nombre} ${f.inicio} a ${f.fin}`}
                          onClick={() => quitar(f.clave)}
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    );
                  })}
                  {errorDia && (
                    <p id={`${idDia}-error`} className="text-sm text-destructive">
                      {errorDia}
                    </p>
                  )}
                </div>

                <div className={cn("flex gap-1 sm:justify-end", !abierto && "invisible")}>
                  <Button type="button" variant="ghost" size="sm" onClick={() => agregar(dia)}>
                    <Plus className="size-4" />
                    Franja
                  </Button>
                  {menuCopiar(dia, nombre)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border bg-background/95 p-3 backdrop-blur">
        <p className="flex-1 basis-full text-sm text-muted-foreground sm:basis-0">
          {franjas.length === 0
            ? "Sin horario: los clientes no podrán reservar con este profesional."
            : `${formatearHoras(minutosSemana(franjas))} de atención a la semana.`}
          {cambios && (
            <span className="ml-1 font-medium text-foreground">
              {cambioIntervalo
                ? `Guarda para que tus clientes vean horas cada ${textoIntervalo(intervalo)} (hoy: cada ${textoIntervalo(intervaloGuardado ?? 15)}).`
                : "Cambios sin guardar."}
            </span>
          )}
        </p>
        {puedeDescartar && (
          <Button type="button" variant="ghost" disabled={pendiente} onClick={descartar}>
            Descartar
          </Button>
        )}
        <Button type="button" disabled={!cambios || hayErrores || pendiente} onClick={guardar}>
          {pendiente ? "Guardando…" : "Guardar horario"}
        </Button>
      </div>
    </div>
  );
}

function sumarHora(hora: string, minutos: number): string {
  const total = Math.min(23 * 60 + 45, Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) + minutos);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
