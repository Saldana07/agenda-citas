"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { guardarCliente } from "../acciones";
import { clienteSchema } from "../esquemas";

interface Props {
  cliente: {
    id: string;
    nombre: string;
    telefono: string;
    email: string | null;
    notas: string | null;
    alergias: string | null;
  } | null;
  soloLectura?: boolean;
  onListo?: () => void;
}

export function FormularioCliente({ cliente, soloLectura, onListo }: Props) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof clienteSchema>, unknown, z.output<typeof clienteSchema>>({
    mode: "onTouched",
    resolver: zodResolver(clienteSchema),
    defaultValues: {
      nombre: cliente?.nombre ?? "",
      telefono: cliente?.telefono ?? "",
      email: cliente?.email ?? "",
      notas: cliente?.notas ?? "",
      alergias: cliente?.alergias ?? "",
    },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      const r = await guardarCliente(cliente?.id ?? null, form.getValues());
      if (!r.ok) {
        toast.error(r.error);
        aplicarErroresServidor(r.campos, form.setError);
        return;
      }
      toast.success("Cliente guardado.");
      onListo?.();
      if (!cliente) router.push(`/panel/clientes/${r.datos.id}` as never);
      else router.refresh();
    }),
  );

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <fieldset disabled={soloLectura || pendiente} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="nombre" etiqueta="Nombre" error={e.nombre?.message}>
            <Input
              id="nombre"
              aria-invalid={!!e.nombre}
              aria-describedby={describedBy("nombre", e.nombre?.message)}
              {...form.register("nombre")}
            />
          </Campo>
          <Campo id="telefono" etiqueta="Celular" error={e.telefono?.message}>
            <Input
              id="telefono"
              type="tel"
              aria-invalid={!!e.telefono}
              aria-describedby={describedBy("telefono", e.telefono?.message)}
              {...form.register("telefono")}
            />
          </Campo>
        </div>
        <Campo id="email" etiqueta="Correo (opcional)" error={e.email?.message}>
          <Input
            id="email"
            type="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={!!e.email}
            aria-describedby={describedBy("email", e.email?.message)}
            {...form.register("email")}
          />
        </Campo>
        <Campo
          id="alergias"
          etiqueta="Alergias o condiciones (dato sensible, opcional)"
          error={e.alergias?.message}
        >
          <Textarea id="alergias" rows={2} maxLength={1000} {...form.register("alergias")} />
        </Campo>
        <Campo id="notas" etiqueta="Notas internas" error={e.notas?.message}>
          <Textarea id="notas" rows={3} maxLength={2000} {...form.register("notas")} />
        </Campo>
      </fieldset>
      {!soloLectura && (
        <Button type="submit" disabled={pendiente} className="w-fit">
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      )}
    </form>
  );
}
