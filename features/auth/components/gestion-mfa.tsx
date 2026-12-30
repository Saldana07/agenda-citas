"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo } from "@/components/formulario/campo";
import { confirmarInscripcionMfa, eliminarFactorMfa, iniciarInscripcionMfa } from "../acciones";

interface Factor {
  id: string;
  nombre: string | null;
  creado: string;
}

export function GestionMfa({ factores, esOwner }: { factores: Factor[]; esOwner: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [inscripcion, setInscripcion] = useState<{ factorId: string; qr: string; secreto: string } | null>(
    null,
  );
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (factores.length > 0) {
    return (
      <div className="grid gap-3">
        <p role="status" className="text-sm">
          ✅ La verificación en dos pasos está <strong>activa</strong>.
        </p>
        <ul className="grid gap-2">
          {factores.map((f) => (
            <li key={f.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span>{f.nombre ?? "Autenticador"}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={pendiente}
                onClick={() =>
                  iniciar(async () => {
                    const r = await eliminarFactorMfa(f.id);
                    if (r.ok) {
                      toast.success("Verificación en dos pasos desactivada.");
                      router.refresh();
                    } else toast.error(r.error);
                  })
                }
              >
                Desactivar
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (!inscripcion) {
    return (
      <div className="grid gap-3">
        <p className="text-sm">
          Protege tu cuenta con un código de una app autenticadora (Google Authenticator, Microsoft
          Authenticator, 1Password, etc.).
          {esOwner && <strong> Recomendado para dueños del negocio.</strong>}
        </p>
        <Button
          className="w-fit"
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const r = await iniciarInscripcionMfa();
              if (r.ok) setInscripcion(r.datos);
              else toast.error(r.error);
            })
          }
        >
          Activar verificación en dos pasos
        </Button>
      </div>
    );
  }

  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          setError(null);
          const r = await confirmarInscripcionMfa({ factorId: inscripcion.factorId, codigo });
          if (r.ok) {
            toast.success("Verificación en dos pasos activada.");
            setInscripcion(null);
            router.refresh();
          } else setError(r.error);
        });
      }}
    >
      <p className="text-sm">1. Escanea este código QR con tu app autenticadora.</p>
      {/* El QR es un SVG en data URI generado por Supabase Auth. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={inscripcion.qr}
        alt="Código QR para configurar la app autenticadora"
        className="size-48 rounded border bg-white p-2 [color-scheme:light]"
      />
      <p className="text-xs break-all text-muted-foreground">
        ¿No puedes escanear? Clave manual: <code>{inscripcion.secreto}</code>
      </p>
      <Campo id="codigo-mfa" etiqueta="2. Escribe el código de 6 dígitos" error={error ?? undefined}>
        <Input
          id="codigo-mfa"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "codigo-mfa-error" : undefined}
        />
      </Campo>
      <Button type="submit" disabled={pendiente}>
        Confirmar
      </Button>
    </form>
  );
}
