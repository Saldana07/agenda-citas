"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Bell, Check } from "lucide-react";
import type { z } from "zod";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { formatearFechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { botonCapsula, Grupo } from "@/features/reservas/components/ui-cliente";
import { diaConHorario, unirseListaEspera } from "../server/acciones";
import { FRANJAS, unirseSchema } from "../esquemas";

// Solo lo que escribe el cliente; el resto se agrega al enviar.
const formularioSchema = unirseSchema.pick({
  nombre: true,
  telefono: true,
  email: true,
  aceptaDatos: true,
  franja: true,
});
type Entrada = z.input<typeof formularioSchema>;

interface Props {
  slug: string;
  servicioId: string;
  profesionalId: string | null;
  fecha: string;
  turnstileSiteKey: string;
  nonce?: string;
}

const claseInput =
  "h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-right text-[17px] text-[var(--c-txt)] placeholder:text-[var(--c-txt2)] aria-invalid:text-[var(--c-rojo)]";

/**
 * Cuando un día está lleno, ofrece unirse a la lista de espera. Si el negocio
 * no atiende ese día no ofrece nada (no tendría sentido esperar).
 */
export function OfertaListaEspera(props: Props) {
  const { slug, servicioId, profesionalId, fecha } = props;
  const [abierto, setAbierto] = useState<{ clave: string; valor: boolean } | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const clave = `${slug}|${servicioId}|${profesionalId}|${fecha}`;

  useEffect(() => {
    let vigente = true;
    void diaConHorario({ slug, servicioId, profesionalId, fecha }).then((r) => {
      if (vigente) setAbierto({ clave, valor: r.ok && r.datos });
    });
    return () => {
      vigente = false;
    };
  }, [clave, slug, servicioId, profesionalId, fecha]);

  const fechaTexto = formatearFechaLarga(`${fecha}T17:00:00Z`, "UTC");
  if (abierto?.clave !== clave || !abierto.valor) return null;

  if (token) {
    return (
      <div role="status" className="c-subir c-vidrio grid gap-2 p-4">
        <p className="flex items-center gap-2 text-[17px] font-semibold">
          <Check aria-hidden="true" className="size-5 text-[var(--c-verde-txt)]" strokeWidth={2.8} />
          Estás en la lista de espera
        </p>
        <p className="text-[15px] text-[var(--c-txt2)]">
          Si alguien cancela el {fechaTexto}, te avisamos para que tomes el turno. Quien confirme primero se
          queda con él.
        </p>
        <Link href={`/espera/${token}` as never} className="text-[15px] font-semibold text-[var(--c-ac-txt)]">
          Ver mi solicitud o salir de la lista
        </Link>
      </div>
    );
  }

  if (!mostrarFormulario) {
    return (
      <div className="c-subir c-vidrio grid gap-3 p-4">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-9 flex-none place-items-center rounded-full bg-[var(--c-relleno)] text-[var(--c-ac-txt)]"
          >
            <Bell className="size-5" />
          </span>
          <div className="grid gap-0.5">
            <p className="text-[17px] font-semibold">¿Te sirve este día?</p>
            <p className="text-[15px] text-[var(--c-txt2)]">
              Únete a la lista de espera y te avisamos si alguien cancela.
            </p>
          </div>
        </div>
        <button
          type="button"
          className={cn(botonCapsula, "w-full")}
          onClick={() => setMostrarFormulario(true)}
        >
          Avísame si se libera un turno
        </button>
      </div>
    );
  }

  return <FormularioEspera {...props} fechaTexto={fechaTexto} onListo={setToken} />;
}

function FormularioEspera({
  slug,
  servicioId,
  profesionalId,
  fecha,
  turnstileSiteKey,
  nonce,
  fechaTexto,
  onListo,
}: Props & { fechaTexto: string; onListo: (token: string) => void }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileInstance>(null);
  const form = useForm<Entrada, unknown, z.output<typeof formularioSchema>>({
    mode: "onTouched",
    resolver: zodResolver(formularioSchema),
    defaultValues: {
      nombre: "",
      telefono: "",
      email: "",
      franja: "cualquiera",
      aceptaDatos: false as unknown as true,
    },
  });
  const e = form.formState.errors;
  const franja = useWatch({ control: form.control, name: "franja" });

  const alEnviarValido = () =>
    iniciar(async () => {
      setError(null);
      if (!turnstileToken) return setError("Completa la verificación anti-bots.");
      const r = await unirseListaEspera({
        ...form.getValues(),
        slug,
        servicioId,
        profesionalId,
        fecha,
        turnstileToken,
      });
      if (r.ok) return onListo(r.datos.token);
      setError(r.error);
      aplicarErroresServidor(r.campos, form.setError);
      turnstile.current?.reset();
      setTurnstileToken(null);
    });
  // handleSubmit se invoca en el evento (no en el render) porque el callback usa refs.
  const enviar = (ev: React.FormEvent<HTMLFormElement>) => void form.handleSubmit(alEnviarValido)(ev);

  return (
    <form onSubmit={enviar} noValidate aria-labelledby="titulo-espera" className="grid gap-5">
      <h2 id="titulo-espera" className="c-titulo px-1 text-xl font-bold first-letter:uppercase">
        Lista de espera · {fechaTexto}
      </h2>

      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 px-4 text-[13px] text-[var(--c-txt2)] uppercase">
          ¿A qué hora te sirve?
        </legend>
        <div className="grid grid-cols-3 rounded-[10px] bg-[var(--c-relleno)] p-0.5">
          {FRANJAS.map((f) => (
            <label
              key={f.valor}
              className={cn(
                "grid h-8 cursor-pointer place-items-center rounded-lg text-sm",
                franja === f.valor && "bg-[var(--c-fuerte)] font-semibold shadow-sm",
                "has-focus-visible:outline-2 has-focus-visible:outline-[var(--c-ac-txt)]",
              )}
            >
              <input type="radio" value={f.valor} className="sr-only" {...form.register("franja")} />
              {f.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <Grupo
        titulo="Tus datos"
        idTitulo="titulo-datos-espera"
        className="divide-y divide-[var(--c-linea)]"
        nota={
          <div className="grid gap-1">
            {[e.nombre, e.telefono, e.email].filter(Boolean).map((x) => (
              <p key={x!.message} className="text-[var(--c-rojo)]">
                {x!.message}
              </p>
            ))}
            <p>
              Con correo te avisamos apenas se libere un turno. Sin correo, el negocio te escribirá por
              WhatsApp.
            </p>
          </div>
        }
      >
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="espera-nombre" className="text-[17px] whitespace-nowrap">
            Nombre
          </label>
          <input
            id="espera-nombre"
            className={claseInput}
            autoComplete="name"
            aria-required="true"
            aria-invalid={!!e.nombre}
            {...form.register("nombre")}
          />
        </div>
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="espera-telefono" className="text-[17px] whitespace-nowrap">
            Celular
          </label>
          <input
            id="espera-telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="300 123 4567"
            className={claseInput}
            aria-required="true"
            aria-invalid={!!e.telefono}
            {...form.register("telefono")}
          />
        </div>
        <div className="flex items-center gap-3 px-4">
          <label htmlFor="espera-email" className="text-[17px] whitespace-nowrap">
            Correo
          </label>
          <input
            id="espera-email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Recomendado"
            className={claseInput}
            aria-invalid={!!e.email}
            {...form.register("email")}
          />
        </div>
      </Grupo>

      <Grupo
        nota={
          <div className="grid gap-1">
            {e.aceptaDatos && <p className="text-[var(--c-rojo)]">{e.aceptaDatos.message}</p>}
            <p>
              Obligatorio para avisarte, según la{" "}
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
          <label htmlFor="espera-datos" className="flex-1 text-[17px] leading-snug">
            Autorizo el tratamiento de mis datos personales
          </label>
          <input
            id="espera-datos"
            type="checkbox"
            role="switch"
            className="c-switch"
            aria-invalid={!!e.aceptaDatos}
            {...form.register("aceptaDatos")}
          />
        </div>
      </Grupo>

      <div className="c-vidrio px-4 py-3">
        <Turnstile
          ref={turnstile}
          siteKey={turnstileSiteKey}
          options={{ action: "lista_espera", language: "es", size: "flexible", theme: "auto" }}
          scriptOptions={{ nonce }}
          onSuccess={setTurnstileToken}
          onExpire={() => setTurnstileToken(null)}
          onError={() => setTurnstileToken(null)}
        />
      </div>

      {error && (
        <p role="alert" className="px-1 text-sm text-[var(--c-rojo)]">
          {error}
        </p>
      )}
      <button type="submit" disabled={pendiente} className={cn(botonCapsula, "w-full")}>
        {pendiente ? "Guardando…" : "Unirme a la lista de espera"}
      </button>
    </form>
  );
}
