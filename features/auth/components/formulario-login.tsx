"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputContrasena } from "@/components/formulario/input-contrasena";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { enviarEnlaceMagico, iniciarSesion } from "../acciones";
import { loginContrasenaSchema, magicLinkSchema } from "../esquemas";

export function FormularioLogin({ next }: { next?: string }) {
  return (
    <Tabs defaultValue="contrasena" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="contrasena">Contraseña</TabsTrigger>
        <TabsTrigger value="enlace">Enlace por correo</TabsTrigger>
      </TabsList>
      <TabsContent value="contrasena" className="pt-4">
        <LoginContrasena next={next} />
      </TabsContent>
      <TabsContent value="enlace" className="pt-4">
        <LoginEnlace next={next} />
      </TabsContent>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        ¿No tienes cuenta?{" "}
        <Link
          className="font-medium text-foreground underline underline-offset-4"
          href={{ pathname: "/registro", query: next ? { next } : {} }}
        >
          Crear cuenta
        </Link>
      </p>
    </Tabs>
  );
}

function LoginContrasena({ next }: { next?: string }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof loginContrasenaSchema>>({
    mode: "onTouched",
    resolver: zodResolver(loginContrasenaSchema),
    defaultValues: { email: "", contrasena: "", next },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      setError(null);
      const r = await iniciarSesion(form.getValues());
      if (r && !r.ok) {
        setError(r.error);
        aplicarErroresServidor(r.campos, form.setError);
      }
    }),
  );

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
          inputMode="email"
          aria-invalid={!!e.email}
          aria-describedby={describedBy("email", e.email?.message)}
          {...form.register("email")}
        />
      </Campo>
      <Campo id="contrasena" etiqueta="Contraseña" error={e.contrasena?.message}>
        <InputContrasena
          id="contrasena"
          autoComplete="current-password"
          aria-invalid={!!e.contrasena}
          aria-describedby={describedBy("contrasena", e.contrasena?.message)}
          {...form.register("contrasena")}
        />
      </Campo>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pendiente} className="w-full">
        {pendiente ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

function LoginEnlace({ next }: { next?: string }) {
  const [pendiente, iniciar] = useTransition();
  const [enviado, setEnviado] = useState(false);
  const form = useForm<z.input<typeof magicLinkSchema>>({
    mode: "onTouched",
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "", next },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      const r = await enviarEnlaceMagico(form.getValues());
      if (r.ok) setEnviado(true);
      else toast.error(r.error);
    }),
  );

  if (enviado) {
    return (
      <p role="status" className="rounded-md bg-muted p-4 text-sm">
        Si existe una cuenta con ese correo, te enviamos un enlace para entrar. Revisa tu bandeja de entrada.
      </p>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo id="email-enlace" etiqueta="Correo electrónico" error={e.email?.message}>
        <Input
          id="email-enlace"
          type="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="email"
          inputMode="email"
          aria-invalid={!!e.email}
          aria-describedby={describedBy("email-enlace", e.email?.message)}
          {...form.register("email")}
        />
      </Campo>
      <Button type="submit" disabled={pendiente} className="w-full">
        {pendiente ? "Enviando…" : "Enviarme un enlace"}
      </Button>
    </form>
  );
}
