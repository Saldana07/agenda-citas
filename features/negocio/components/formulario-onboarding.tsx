"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Flower2, Hand, Scissors, Smile, Sparkles, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { crearSlug } from "@/lib/slug";
import { TIPOS_NEGOCIO, type TipoNegocio } from "@/lib/tipos-negocio";
import { cn } from "@/lib/utils";

const ICONOS: Record<TipoNegocio, LucideIcon> = {
  barberia: Scissors,
  salon_belleza: Sparkles,
  spa: Flower2,
  unas: Hand,
  estetica: Smile,
};
import { crearNegocio } from "../acciones";
import { crearNegocioSchema } from "../esquemas";

export function FormularioOnboarding({ sitio }: { sitio: string }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [slugTocado, setSlugTocado] = useState(false);
  const form = useForm<z.input<typeof crearNegocioSchema>, unknown, z.output<typeof crearNegocioSchema>>({
    mode: "onTouched",
    resolver: zodResolver(crearNegocioSchema),
    defaultValues: { nombre: "", slug: "", telefonoWhatsapp: "" },
  });
  const e = form.formState.errors;
  const slug = useWatch({ control: form.control, name: "slug" });

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      setError(null);
      const r = await crearNegocio(form.getValues());
      if (r && !r.ok) {
        setError(r.error);
        aplicarErroresServidor(r.campos, form.setError);
      }
    }),
  );

  const ayudaSlug = `Tus clientes reservarán en ${sitio.replace(/^https?:\/\//, "")}/${slug || "tu-negocio"}`;
  const ayudaTel = "Opcional. Se usa para el botón de WhatsApp de tus clientes.";

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <fieldset className="grid gap-2" aria-describedby={e.tipo ? "tipo-error" : "tipo-ayuda"}>
        <legend className="mb-2 text-sm font-medium">¿Qué tipo de negocio tienes?</legend>
        <div className="grid grid-cols-2 gap-2">
          {TIPOS_NEGOCIO.map((t) => {
            const Icono = ICONOS[t.valor];
            return (
              <label
                key={t.valor}
                className={cn(
                  "relative flex flex-col gap-1 rounded-lg border p-3 text-sm transition-colors",
                  t.disponible
                    ? "cursor-pointer hover:bg-muted has-checked:border-primary has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary"
                    : "cursor-not-allowed bg-muted/40 text-muted-foreground",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                )}
              >
                <input
                  type="radio"
                  value={t.valor}
                  disabled={!t.disponible}
                  className="sr-only"
                  {...form.register("tipo")}
                />
                <Icono aria-hidden="true" className={cn("size-5", t.disponible && "text-primary")} />
                <span className="font-medium">{t.nombre}</span>
                <span className="text-xs text-muted-foreground">{t.descripcion}</span>
                {!t.disponible && (
                  <span className="absolute top-2 right-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
                    Próximamente
                  </span>
                )}
              </label>
            );
          })}
        </div>
        {e.tipo ? (
          <p id="tipo-error" role="alert" className="text-sm text-destructive">
            {e.tipo.message}
          </p>
        ) : (
          <p id="tipo-ayuda" className="text-sm text-muted-foreground">
            Define cómo verán tus clientes tu página de reservas. Puedes cambiarlo después.
          </p>
        )}
      </fieldset>
      <Campo id="nombre" etiqueta="Nombre del negocio" error={e.nombre?.message}>
        <Input
          id="nombre"
          autoComplete="organization"
          aria-invalid={!!e.nombre}
          aria-describedby={describedBy("nombre", e.nombre?.message)}
          {...form.register("nombre", {
            onChange: (ev: React.ChangeEvent<HTMLInputElement>) => {
              if (!slugTocado) form.setValue("slug", crearSlug(ev.target.value));
            },
          })}
        />
      </Campo>
      <Campo id="slug" etiqueta="Dirección de reservas" error={e.slug?.message} ayuda={ayudaSlug}>
        <Input
          id="slug"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!e.slug}
          aria-describedby={describedBy("slug", e.slug?.message, ayudaSlug)}
          {...form.register("slug", { onChange: () => setSlugTocado(true) })}
        />
      </Campo>
      <Campo
        id="telefonoWhatsapp"
        etiqueta="WhatsApp del negocio"
        error={e.telefonoWhatsapp?.message}
        ayuda={ayudaTel}
      >
        <Input
          id="telefonoWhatsapp"
          type="tel"
          autoComplete="tel"
          placeholder="300 123 4567"
          aria-invalid={!!e.telefonoWhatsapp}
          aria-describedby={describedBy("telefonoWhatsapp", e.telefonoWhatsapp?.message, ayudaTel)}
          {...form.register("telefonoWhatsapp")}
        />
      </Campo>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pendiente}>
        {pendiente ? "Creando…" : "Crear negocio"}
      </Button>
    </form>
  );
}
