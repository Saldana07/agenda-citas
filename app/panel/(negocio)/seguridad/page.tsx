import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GestionMfa } from "@/features/auth/components/gestion-mfa";
import { obtenerContextoPanel } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Seguridad" };

export default async function Seguridad() {
  const ctx = await obtenerContextoPanel();
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const factores = (data?.totp ?? [])
    .filter((f) => f.status === "verified")
    .map((f) => ({ id: f.id, nombre: f.friendly_name ?? null, creado: f.created_at }));
  const esOwner = ctx.membresias.some((m) => m.rol === "owner");

  return (
    <div className="grid max-w-2xl gap-6">
      <h1 className="text-2xl font-semibold">Seguridad</h1>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Verificación en dos pasos (TOTP)</h2>
          </CardTitle>
          <CardDescription>Cuenta: {ctx.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <GestionMfa factores={factores} esOwner={esOwner} />
        </CardContent>
      </Card>
    </div>
  );
}
