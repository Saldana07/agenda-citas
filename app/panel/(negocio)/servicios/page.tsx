import type { Metadata } from "next";
import { GestionServicios } from "@/features/servicios/components/gestion-servicios";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Servicios" };

export default async function Servicios() {
  const ctx = await requerirPermiso(permisos.gestionarCatalogo);
  const supabase = await createClient();
  const { data } = await supabase
    .from("servicios")
    .select("id, nombre, descripcion, duracion_min, precio_cop, buffer_min, activo")
    .eq("negocio_id", ctx.negocio.id)
    .order("nombre");

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">Servicios</h1>
      <GestionServicios servicios={data ?? []} />
    </div>
  );
}
