"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, describedBy } from "@/components/formulario/campo";
import { verificarMfa } from "../acciones";
import { codigoMfaSchema } from "../esquemas";

export function FormularioMfa({ next }: { next?: string }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof codigoMfaSchema>>({
    mode: "onTouched",
    resolver: zodResolver(codigoMfaSchema),
    defaultValues: { codigo: "" },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      setError(null);
      const r = await verificarMfa(form.getValues(), next);
      if (r && !r.ok) setError(r.error);
    }),
  );

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo id="codigo" etiqueta="Código de 6 dígitos" error={e.codigo?.message ?? error ?? undefined}>
        <Input
          id="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          aria-invalid={!!e.codigo || !!error}
          aria-describedby={describedBy("codigo", e.codigo?.message ?? error ?? undefined)}
          {...form.register("codigo")}
        />
      </Campo>
      <Button type="submit" disabled={pendiente}>
        {pendiente ? "Verificando…" : "Verificar"}
      </Button>
    </form>
  );
}
