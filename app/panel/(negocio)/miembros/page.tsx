import type { Metadata } from "next";
import { GestionEquipo } from "@/features/miembros/components/gestion-equipo";
import { listarMiembros } from "@/features/miembros/datos";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Equipo" };

export default async function Miembros() {
  const ctx = await requerirPermiso(permisos.gestionarMiembros);
  const supabase = await createClient();
  const [miembros, { data: invitaciones }] = await Promise.all([
    listarMiembros(ctx.negocio.id),
    supabase
      .from("invitaciones")
      .select("id, email, rol, expira_en")
      .eq("negocio_id", ctx.negocio.id)
      .is("aceptada_en", null)
      .gt("expira_en", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="grid max-w-4xl gap-6">
      <h1 className="text-2xl font-semibold">Equipo</h1>
      <p className="text-sm text-muted-foreground">
        Dueño y Administrador gestionan todo el negocio. Profesional ve la agenda y solo modifica sus propias
        citas.
      </p>
      <GestionEquipo
        miembros={miembros}
        invitaciones={invitaciones ?? []}
        miRol={ctx.rol}
        miUsuarioId={ctx.usuarioId}
      />
    </div>
  );
}
