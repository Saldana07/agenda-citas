"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Calendar, Check, MapPin, MessageCircle, Scissors, ShieldCheck, Sparkles } from "lucide-react";
import type { z } from "zod";
import { OpcionRadio } from "@/components/opcion-radio";
import { formatearCOP } from "@/lib/dinero";
import { formatearDuracion, formatearFechaLarga, formatearHora } from "@/lib/fechas";
import { conTransicion } from "@/lib/transicion";
import { cn } from "@/lib/utils";
import { linkWhatsApp } from "@/lib/whatsapp";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { reservaSchema } from "../esquemas";
import { consultarDisponibilidad, crearReserva, type ReservaCreada } from "../server/acciones";
import type { HorarioLibre, NegocioPublico } from "../tipos";
import { SelectorHorario } from "./selector-horario";
import { OfertaListaEspera } from "@/features/lista-espera/components/oferta-lista-espera";
import { vistaDeTipo, type VistaTipo } from "../vista-tipo";
import {
  BarraInferior,
  BarraNavegacion,
  botonCapsula,
  FilaDato,
  Grupo,
  IconoCuadro,
  Progreso,
} from "./ui-cliente";

const PASOS = ["Servicio", "Profesional", "Fecha y hora", "Tus datos"] as const;

// Solo los campos que el cliente escribe; el resto se agrega al enviar.
const datosClienteSchema = reservaSchema.pick({
  nombre: true,
  telefono: true,
  email: true,
  notas: true,
  aceptaDatos: true,
});
type DatosClienteEntrada = z.input<typeof datosClienteSchema>;

type Negocio = NegocioPublico["negocio"];

interface Props {
  datos: NegocioPublico;
  turnstileSiteKey: string;
  nonce?: string;
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export function AsistenteReserva({ datos, turnstileSiteKey, nonce }: Props) {
  const { negocio, servicios, profesionales } = datos;
  const [paso, setPaso] = useState(0);
  // Sin valor hasta el primer cambio de paso: la carga inicial no se anima.
  const [direccion, setDireccion] = useState<"adelante" | "atras">();
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [profesionalId, setProfesionalId] = useState<string | null | undefined>(undefined); // null = cualquiera
  const [horario, setHorario] = useState<HorarioLibre | null>(null);
  const [resultado, setResultado] = useState<{ reserva: ReservaCreada; nombre: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const servicio = servicios.find((s) => s.id === servicioId) ?? null;
  const profesionalesDelServicio = profesionales.filter(
    (p) => servicioId && p.servicio_ids.includes(servicioId),
  );
  const profesional = profesionales.find((p) => p.id === profesionalId) ?? null;
  const tz = negocio.zona_horaria;
  const vista = vistaDeTipo(negocio.tipo);

  if (resultado) return <Confirmacion {...resultado} negocio={negocio} vista={vista} />;

  const irA = (n: number) => {
    conTransicion(
      () => {
        setAviso(null);
        setDireccion(n > paso ? "adelante" : "atras");
        setPaso(n);
      },
      () => {
        window.scrollTo({ top: 0 });
        document.getElementById("paso-titulo")?.focus();
      },
    );
  };

  // Elegir no avanza solo: con radios nativos las flechas cambian la selección y
  // el usuario confirma con "Continuar" (no se envía nada al cambiar un radio).
  const continuar = () => {
    if (paso === 0 && !servicio) return setAviso("Elige un servicio para continuar.");
    if (paso === 1 && profesionalId === undefined) return setAviso("Elige un profesional para continuar.");
    if (paso === 2 && !horario) return setAviso("Elige una hora para continuar.");
    irA(paso + 1);
  };

  const resumenBarra = [
    paso === 0 &&
      (servicio ? `${servicio.nombre} · ${formatearDuracion(servicio.duracion_min)}` : "Elige un servicio"),
    paso === 1 &&
      (profesionalId === undefined
        ? "Elige un profesional"
        : (profesional?.nombre ?? "Cualquier profesional")),
    paso === 2 &&
      (horario
        ? `${formatearFechaLarga(horario.inicio, tz)}, ${formatearHora(horario.inicio, tz)}`
        : "Elige fecha y hora"),
  ].find(Boolean);

  return (
    <div className="c-pasos overflow-x-clip pb-40" data-dir={direccion}>
      {paso === 0 ? (
        <Portada negocio={negocio} vista={vista} />
      ) : (
        <BarraNavegacion
          atras={PASOS[paso - 1] ?? ""}
          onAtras={() => irA(paso - 1)}
          titulo={PASOS[paso] ?? ""}
          contador={`${paso + 1} de 4`}
          logo={
            <Logo
              negocio={negocio}
              vista={vista}
              className={cn("size-7 text-[11px]", vista.formaLogo !== "rounded-full" && "rounded-lg")}
            />
          }
        />
      )}

      <div className="mx-auto grid max-w-xl gap-6 px-4 pt-4">
        {paso === 0 && (
          <div className="flex justify-between px-1 text-[13px] text-[var(--c-txt2)]">
            <span>Paso 1 de 4</span>
            <span>Servicio</span>
          </div>
        )}
        <Progreso paso={paso + 1} total={4} />

        <h1
          key={paso}
          id="paso-titulo"
          tabIndex={-1}
          className="c-titulo c-paso-titulo px-1 text-[34px] leading-tight font-bold tracking-tight outline-none"
        >
          {vista.titulos[paso]}
        </h1>

        {paso === 0 && (
          <div className="c-paso">
            <Grupo
              titulo={vista.grupoServicios}
              idTitulo="titulo-servicios"
              nota="Pagas en el local."
              className="divide-y divide-[var(--c-linea)]"
            >
              {servicios.length === 0 && (
                <p className="px-4 py-3 text-[var(--c-txt2)]">Este negocio aún no tiene servicios.</p>
              )}
              <div
                role="radiogroup"
                aria-labelledby="titulo-servicios"
                className="divide-y divide-[var(--c-linea)]"
              >
                {servicios.map((s) => (
                  <FilaOpcion
                    key={s.id}
                    name="servicio"
                    value={s.id}
                    activo={servicioId === s.id}
                    onElegir={() => {
                      setAviso(null);
                      setServicioId(s.id);
                      setProfesionalId(undefined);
                      setHorario(null);
                    }}
                    derecha={
                      <span className="text-[17px] whitespace-nowrap">{formatearCOP(s.precio_cop)}</span>
                    }
                  >
                    <span className="text-[17px] font-medium">{s.nombre}</span>
                    <span className="text-sm leading-snug text-[var(--c-txt2)]">
                      {formatearDuracion(s.duracion_min)}
                      {s.descripcion && ` · ${s.descripcion}`}
                    </span>
                  </FilaOpcion>
                ))}
              </div>
            </Grupo>
          </div>
        )}

        {paso === 1 && (
          <div role="radiogroup" aria-labelledby="paso-titulo" className="c-paso grid gap-6">
            <Grupo>
              <FilaOpcion
                name="profesional"
                value="cualquiera"
                activo={profesionalId === null}
                onElegir={() => {
                  setAviso(null);
                  setProfesionalId(null);
                  setHorario(null);
                }}
                izquierda={
                  <IconoCuadro color="var(--c-ac)">
                    <Sparkles className="size-5" />
                  </IconoCuadro>
                }
              >
                <span className="text-[17px] font-medium">Cualquier profesional</span>
                <span className="text-sm text-[var(--c-txt2)]">Más horarios disponibles</span>
              </FilaOpcion>
            </Grupo>
            {profesionalesDelServicio.length > 0 && (
              <Grupo
                titulo="Profesionales"
                idTitulo="titulo-profesionales"
                nota={vista.notaProfesional}
                className="divide-y divide-[var(--c-linea)]"
              >
                {profesionalesDelServicio.map((p) => (
                  <FilaOpcion
                    key={p.id}
                    name="profesional"
                    value={p.id}
                    activo={profesionalId === p.id}
                    onElegir={() => {
                      setAviso(null);
                      setProfesionalId(p.id);
                      setHorario(null);
                    }}
                    izquierda={
                      p.foto_url ? (
                        <Image
                          src={p.foto_url}
                          alt=""
                          width={44}
                          height={44}
                          className="size-11 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="grid size-11 flex-none place-items-center rounded-full bg-[var(--c-relleno)] font-semibold text-[var(--c-ac-txt)]"
                        >
                          {iniciales(p.nombre)}
                        </span>
                      )
                    }
                  >
                    <span className="text-[17px] font-medium">{p.nombre}</span>
                    {p.bio && <span className="text-sm leading-snug text-[var(--c-txt2)]">{p.bio}</span>}
                  </FilaOpcion>
                ))}
              </Grupo>
            )}
          </div>
        )}

        {paso === 2 && servicio && profesionalId !== undefined && (
          <div className="c-paso">
            <SelectorHorario
              zonaHoraria={tz}
              clave={`${servicio.id}:${profesionalId ?? "cualquiera"}`}
              seleccionado={horario}
              onSeleccionar={(h) => {
                setAviso(null);
                setHorario(h);
              }}
              consultar={(fecha) =>
                consultarDisponibilidad({ slug: negocio.slug, servicioId: servicio.id, profesionalId, fecha })
              }
              sinHorarios={(fecha) => (
                <OfertaListaEspera
                  key={fecha}
                  slug={negocio.slug}
                  servicioId={servicio.id}
                  profesionalId={profesionalId}
                  fecha={fecha}
                  turnstileSiteKey={turnstileSiteKey}
                  nonce={nonce}
                />
              )}
            />
          </div>
        )}

        {paso === 3 && servicio && horario && (
          <FormularioDatos
            politicaHoras={negocio.politica_cancelacion_horas}
            resumen={{
              servicio: servicio.nombre,
              profesional: profesional?.nombre ?? "Cualquiera",
              fecha: formatearFechaLarga(horario.inicio, tz),
              hora: `${formatearHora(horario.inicio, tz)} (${formatearDuracion(servicio.duracion_min)})`,
              precio: formatearCOP(servicio.precio_cop),
            }}
            turnstileSiteKey={turnstileSiteKey}
            nonce={nonce}
            onEnviar={(cliente, turnstileToken) =>
              crearReserva({
                ...cliente,
                slug: negocio.slug,
                servicioId: servicio.id,
                profesionalId: profesionalId ?? null,
                inicio: horario.inicio,
                turnstileToken,
              })
            }
            onExito={(reserva, nombre) =>
              conTransicion(
                () => setResultado({ reserva, nombre }),
                () => window.scrollTo({ top: 0 }),
              )
            }
            onHorarioOcupado={() => {
              setHorario(null);
              irA(2);
            }}
          />
        )}
      </div>

      {paso < 3 && (
        <BarraInferior>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] text-[var(--c-txt2)] first-letter:uppercase">
              {resumenBarra}
            </span>
            <span className="text-xl font-bold">{servicio ? formatearCOP(servicio.precio_cop) : " "}</span>
            <span role="status" className="text-[13px] text-[var(--c-rojo)] empty:hidden">
              {aviso}
            </span>
          </div>
          <button
            type="button"
            className={botonCapsula}
            onClick={continuar}
            disabled={paso === 0 && servicios.length === 0}
          >
            Continuar
          </button>
        </BarraInferior>
      )}
    </div>
  );
}

/** Logo o iniciales. Compartido entre la portada y la barra: viaja de una a otra. */
function Logo({ negocio, vista, className }: { negocio: Negocio; vista: VistaTipo; className: string }) {
  const clases = cn("vt-logo flex-none", vista.formaLogo, className);
  return negocio.logo_url ? (
    <Image src={negocio.logo_url} alt="" width={76} height={76} className={cn("object-cover", clases)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn("c-titulo grid place-items-center bg-[var(--c-ac)] font-bold text-white", clases)}
    >
      {iniciales(negocio.nombre)}
    </span>
  );
}

function Portada({ negocio, vista }: { negocio: Negocio; vista: VistaTipo }) {
  return (
    <header className="mx-auto flex max-w-xl flex-col items-center gap-2.5 px-4 pt-9 text-center">
      <Logo negocio={negocio} vista={vista} className="size-[76px] text-3xl shadow-lg" />
      <div>
        <p className="c-titulo text-[28px] leading-tight font-bold tracking-tight">{negocio.nombre}</p>
        {negocio.direccion && <p className="text-[15px] text-[var(--c-txt2)]">{negocio.direccion}</p>}
      </div>
      {negocio.telefono_whatsapp && (
        <a
          href={linkWhatsApp(negocio.telefono_whatsapp, `Hola ${negocio.nombre}, tengo una pregunta.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="c-vidrio mt-1 inline-flex h-9 items-center gap-1.5 rounded-full! px-4 text-[15px] font-semibold text-[var(--c-ac-txt)]"
        >
          <MessageCircle aria-hidden="true" className="size-4" />
          WhatsApp
        </a>
      )}
    </header>
  );
}

/** Fila seleccionable de una lista agrupada (radio nativo con ✓ a la derecha). */
function FilaOpcion({
  name,
  value,
  activo,
  onElegir,
  izquierda,
  derecha,
  children,
}: {
  name: string;
  value: string;
  activo: boolean;
  onElegir: () => void;
  izquierda?: React.ReactNode;
  derecha?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <OpcionRadio
      name={name}
      value={value}
      checked={activo}
      onChange={onElegir}
      className="flex items-center gap-3 rounded-none border-0 px-4 py-3 not-has-checked:hover:bg-[var(--c-relleno)] has-focus-visible:-outline-offset-2 has-focus-visible:outline-[var(--c-ac-txt)]"
    >
      {izquierda}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</span>
      {derecha}
      <Check
        aria-hidden="true"
        strokeWidth={2.8}
        className="size-5 flex-none scale-50 text-[var(--c-ac-txt)] opacity-0 transition-[opacity,transform] duration-200 ease-out group-has-checked:scale-100 group-has-checked:opacity-100"
      />
    </OpcionRadio>
  );
}

interface FormularioDatosProps {
  politicaHoras: number;
  resumen: { servicio: string; profesional: string; fecha: string; hora: string; precio: string };
  turnstileSiteKey: string;
  nonce?: string;
  onEnviar: (cliente: DatosClienteEntrada, turnstileToken: string) => ReturnType<typeof crearReserva>;
  onExito: (r: ReservaCreada, nombre: string) => void;
  onHorarioOcupado: () => void;
}

const claseInput =
  "h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-right text-[17px] text-[var(--c-txt)] placeholder:text-[var(--c-txt2)] aria-invalid:text-[var(--c-rojo)]";

function FormularioDatos({
  politicaHoras,
  resumen,
  turnstileSiteKey,
  nonce,
  onEnviar,
  onExito,
  onHorarioOcupado,
}: FormularioDatosProps) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileInstance>(null);
  const form = useForm<DatosClienteEntrada, unknown, z.output<typeof datosClienteSchema>>({
    mode: "onTouched",
    resolver: zodResolver(datosClienteSchema),
    defaultValues: { nombre: "", telefono: "", email: "", notas: "", aceptaDatos: false as unknown as true },
  });
  const e = form.formState.errors;
  const erroresDatos = [
    e.nombre && { id: "nombre-error", texto: e.nombre.message },
    e.telefono && { id: "telefono-error", texto: e.telefono.message },
    e.email && { id: "email-error", texto: e.email.message },
  ].filter(Boolean) as { id: string; texto?: string }[];

  const alEnviarValido = () =>
    iniciar(async () => {
      setError(null);
      if (!turnstileToken) {
        setError("Completa la verificación anti-bots.");
        return;
      }
      // Se envían los valores crudos; el servidor vuelve a validar y normalizar.
      const valores = form.getValues();
      const r = await onEnviar(valores, turnstileToken);
      if (r.ok) return onExito(r.datos, valores.nombre);
      setError(r.error);
      aplicarErroresServidor(r.campos, form.setError);
      // El token de Turnstile es de un solo uso.
      turnstile.current?.reset();
      setTurnstileToken(null);
      if (r.error.startsWith("Ese horario acaba de ser reservado")) onHorarioOcupado();
    });
  // handleSubmit se invoca en el evento (no en el render) porque el callback usa refs.
  const enviar = (ev: React.FormEvent<HTMLFormElement>) => void form.handleSubmit(alEnviarValido)(ev);

  return (
    <form onSubmit={enviar} noValidate className="c-paso grid gap-6">
      <Grupo
        titulo="Resumen"
        idTitulo="titulo-resumen"
        nota="Pagas en el local."
        className="vt-resumen divide-y divide-[var(--c-linea)]"
      >
        <FilaDato etiqueta="Servicio">{resumen.servicio}</FilaDato>
        <FilaDato etiqueta="Profesional">{resumen.profesional}</FilaDato>
        <FilaDato etiqueta="Fecha">
          <span className="first-letter:uppercase">{resumen.fecha}</span>
        </FilaDato>
        <FilaDato etiqueta="Hora">
          <span className="vt-hora inline-block w-fit">{resumen.hora}</span>
        </FilaDato>
        <FilaDato etiqueta="Total" fuerte>
          {resumen.precio}
        </FilaDato>
      </Grupo>

      <Grupo
        titulo="Tus datos"
        idTitulo="titulo-datos"
        className="divide-y divide-[var(--c-linea)]"
        nota={
          <div className="grid gap-1">
            {erroresDatos.map((x) => (
              <p key={x.id} id={x.id} className="text-[var(--c-rojo)]">
                {x.texto}
              </p>
            ))}
            <p id="email-ayuda">Con correo te enviamos la confirmación y el enlace para gestionar tu cita.</p>
            <p>
              Los campos con <span aria-hidden="true">*</span>
              <span className="sr-only">asterisco</span> son obligatorios.
            </p>
          </div>
        }
      >
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="nombre" className="text-[17px] whitespace-nowrap">
            Nombre completo{" "}
            <span aria-hidden="true" className="text-[var(--c-rojo)]">
              *
            </span>
          </label>
          <input
            id="nombre"
            className={claseInput}
            aria-required="true"
            autoComplete="name"
            enterKeyHint="next"
            aria-invalid={!!e.nombre}
            aria-describedby={e.nombre ? "nombre-error" : undefined}
            {...form.register("nombre")}
          />
        </div>
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="telefono" className="text-[17px] whitespace-nowrap">
            Celular (WhatsApp){" "}
            <span aria-hidden="true" className="text-[var(--c-rojo)]">
              *
            </span>
          </label>
          <input
            id="telefono"
            type="tel"
            className={claseInput}
            aria-required="true"
            autoComplete="tel"
            inputMode="tel"
            enterKeyHint="next"
            placeholder="300 123 4567"
            aria-invalid={!!e.telefono}
            aria-describedby={e.telefono ? "telefono-error" : undefined}
            {...form.register("telefono")}
          />
        </div>
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="email" className="text-[17px] whitespace-nowrap">
            Correo electrónico
          </label>
          <input
            id="email"
            type="email"
            className={claseInput}
            placeholder="Opcional"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            aria-invalid={!!e.email}
            aria-describedby={e.email ? "email-error email-ayuda" : "email-ayuda"}
            {...form.register("email")}
          />
        </div>
      </Grupo>

      <Grupo
        titulo={<label htmlFor="notas">Notas para el negocio</label>}
        nota={e.notas && <p className="text-[var(--c-rojo)]">{e.notas.message}</p>}
      >
        <textarea
          id="notas"
          rows={3}
          maxLength={500}
          placeholder="Opcional. Ej.: el mismo corte de la última vez"
          className="block w-full resize-y border-0 bg-transparent px-4 py-3 text-[17px] placeholder:text-[var(--c-txt2)]"
          aria-invalid={!!e.notas}
          {...form.register("notas")}
        />
      </Grupo>

      <Grupo
        nota={
          <div className="grid gap-1">
            {e.aceptaDatos && (
              <p id="aceptaDatos-error" className="text-[var(--c-rojo)]">
                {e.aceptaDatos.message}
              </p>
            )}
            <p id="aceptaDatos-ayuda">
              Obligatorio para gestionar tu cita, según la{" "}
              <Link
                href="/privacidad"
                target="_blank"
                className="text-[var(--c-ac-txt)] underline underline-offset-2"
              >
                política de privacidad
              </Link>{" "}
              (Ley 1581 de 2012).
            </p>
          </div>
        }
      >
        <div className="flex items-center gap-3 px-4 py-2.5">
          <label htmlFor="aceptaDatos" className="flex-1 text-[17px] leading-snug">
            Autorizo el tratamiento de mis datos personales
          </label>
          <input
            id="aceptaDatos"
            type="checkbox"
            role="switch"
            className="c-switch"
            aria-invalid={!!e.aceptaDatos}
            aria-describedby={e.aceptaDatos ? "aceptaDatos-error aceptaDatos-ayuda" : "aceptaDatos-ayuda"}
            {...form.register("aceptaDatos")}
          />
        </div>
      </Grupo>

      <div className="c-vidrio flex items-center gap-3 px-4 py-3">
        <ShieldCheck aria-hidden="true" className="size-5 flex-none text-[var(--c-verde-txt)]" />
        <Turnstile
          ref={turnstile}
          siteKey={turnstileSiteKey}
          options={{ action: "reserva", language: "es", size: "flexible", theme: "auto" }}
          scriptOptions={{ nonce }}
          onSuccess={setTurnstileToken}
          onExpire={() => setTurnstileToken(null)}
          onError={() => setTurnstileToken(null)}
          className="min-w-0 flex-1"
        />
      </div>

      <BarraInferior>
        <div className="flex w-full flex-col gap-1.5">
          {error && (
            <p role="alert" className="text-center text-sm text-[var(--c-rojo)]">
              {error}
            </p>
          )}
          <button type="submit" disabled={pendiente} className={cn(botonCapsula, "w-full")}>
            {pendiente ? "Reservando…" : `Confirmar reserva · ${resumen.precio}`}
          </button>
          <span className="text-center text-[13px] text-[var(--c-txt2)]">
            Cancelación sin costo hasta {politicaHoras} h antes
          </span>
        </div>
      </BarraInferior>
    </form>
  );
}

function Confirmacion({
  reserva,
  nombre,
  negocio,
  vista,
}: {
  reserva: ReservaCreada;
  nombre: string;
  negocio: Negocio;
  vista: VistaTipo;
}) {
  const primerNombre = nombre.trim().split(/\s+/)[0] ?? "";
  const mensaje = `Hola ${negocio.nombre}, acabo de reservar ${reserva.servicio} con ${reserva.profesional} el ${reserva.fechaHora} a nombre de ${nombre.trim()}.`;
  return (
    <div className="c-escalonado mx-auto grid max-w-xl gap-6 px-4 pt-14 pb-10">
      <div role="status" className="flex flex-col items-center gap-3.5 text-center">
        <span
          aria-hidden="true"
          className="c-pop grid size-[84px] place-items-center rounded-full bg-[var(--c-verde)] text-white shadow-[0_10px_30px_rgb(14_124_102/0.3)]"
        >
          <Check className="size-11" strokeWidth={2.8} />
        </span>
        <h1 className="c-titulo text-[30px] leading-tight font-bold tracking-tight">{vista.confirmacion}</h1>
        <p className="max-w-xs text-[17px] text-[var(--c-txt2)]">
          Te esperamos{primerNombre && `, ${primerNombre}`}.{" "}
          {reserva.correoEnviado ? "Enviamos la confirmación a tu correo." : "Guarda el enlace de tu cita."}
        </p>
      </div>

      <Grupo className="vt-resumen divide-y divide-[var(--c-linea)]">
        <div className="flex items-center gap-3.5 px-4 py-3">
          <IconoCuadro color="#E0563B">
            <Calendar className="size-[18px]" />
          </IconoCuadro>
          <span className="flex flex-col">
            <span className="text-[17px] first-letter:uppercase">{reserva.fechaHora}</span>
          </span>
        </div>
        <div className="flex items-center gap-3.5 px-4 py-3">
          <IconoCuadro color="var(--c-ac)">
            {negocio.tipo === "salon_belleza" ? (
              <Sparkles className="size-[18px]" />
            ) : (
              <Scissors className="size-[18px]" />
            )}
          </IconoCuadro>
          <span className="flex flex-col">
            <span className="text-[17px]">{reserva.servicio}</span>
            <span className="text-[15px] text-[var(--c-txt2)]">con {reserva.profesional}</span>
          </span>
        </div>
        <div className="flex items-center gap-3.5 px-4 py-3">
          <IconoCuadro color="var(--c-verde)">
            <MapPin className="size-[18px]" />
          </IconoCuadro>
          <span className="flex flex-col">
            <span className="text-[17px]">{negocio.nombre}</span>
            {negocio.direccion && (
              <span className="text-[15px] text-[var(--c-txt2)]">{negocio.direccion}</span>
            )}
          </span>
        </div>
        <FilaDato etiqueta="Total en el local" fuerte>
          {reserva.precio}
        </FilaDato>
      </Grupo>

      <div className="grid gap-2.5">
        {negocio.telefono_whatsapp && (
          <a
            href={linkWhatsApp(negocio.telefono_whatsapp, mensaje)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(botonCapsula, "bg-[var(--c-verde)]")}
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            Avisar al negocio por WhatsApp
          </a>
        )}
        <Link
          href={`/reserva/${reserva.token}` as never}
          className="c-vidrio inline-flex h-[50px] items-center justify-center rounded-full! text-[17px] font-semibold text-[var(--c-ac-txt)]"
        >
          Ver o cambiar mi cita
        </Link>
      </div>

      <p className="px-4 text-center text-[13px] leading-snug text-[var(--c-txt2)]">
        Guarda el enlace de tu cita: con él la cancelas o la mueves sin llamar.
      </p>
    </div>
  );
}
