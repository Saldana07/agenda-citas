"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputContrasena } from "@/components/formulario/input-contrasena";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { registrarse } from "../acciones";
import { registroSchema } from "../esquemas";

export function FormularioRegistro({ next }: { next?: string }) {
  const [pendiente, iniciar] = useTransition();
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof registroSchema>>({
    mode: "onTouched",
    resolver: zodResolver(registroSchema),
    defaultValues: { email: "", contrasena: "", confirmacion: "", next },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      setError(null);
      const r = await registrarse(form.getValues());
      if (r.ok) setListo(true);
      else {
        setError(r.error);
        aplicarErroresServidor(r.campos, form.setError);
      }
    }),
  );

  if (listo) {
    return (
      <p role="status" className="rounded-md bg-muted p-4 text-sm">
        Te enviamos un correo para confirmar tu cuenta. Abre el enlace desde este mismo dispositivo para
        continuar.
      </p>
    );
  }

  const ayudaContrasena = "Mínimo 10 caracteres con mayúsculas, minúsculas y números.";
  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo id="email" etiqueta="Correo electrónico" error={e.email?.message}>
        <Input
          id="email"
          type="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="email"
          aria-invalid={!!e.email}
          aria-describedby={describedBy("email", e.email?.message)}
          {...form.register("email")}
        />
      </Campo>
      <Campo id="contrasena" etiqueta="Contraseña" error={e.contrasena?.message} ayuda={ayudaContrasena}>
        <InputContrasena
          id="contrasena"
          autoComplete="new-password"
          aria-invalid={!!e.contrasena}
          aria-describedby={describedBy("contrasena", e.contrasena?.message, ayudaContrasena)}
          {...form.register("contrasena")}
        />
      </Campo>
      <Campo id="confirmacion" etiqueta="Repite la contraseña" error={e.confirmacion?.message}>
        <InputContrasena
          id="confirmacion"
          autoComplete="new-password"
          aria-invalid={!!e.confirmacion}
          aria-describedby={describedBy("confirmacion", e.confirmacion?.message)}
          {...form.register("confirmacion")}
        />
      </Campo>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pendiente} className="w-full">
        {pendiente ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link className="font-medium text-foreground underline underline-offset-4" href="/login">
          Entrar
        </Link>
      </p>
    </form>
  );
}
