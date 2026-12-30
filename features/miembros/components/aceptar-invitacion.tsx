"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { aceptarInvitacion } from "../acciones-invitacion";

export function AceptarInvitacion({ token }: { token: string }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        disabled={pendiente}
        onClick={() =>
          iniciar(async () => {
            const r = await aceptarInvitacion(token);
            if (r && !r.ok) setError(r.error);
          })
        }
      >
        {pendiente ? "Aceptando…" : "Aceptar invitación"}
      </Button>
    </div>
  );
}
