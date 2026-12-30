import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NuevoProfesional } from "@/features/profesionales/components/nuevo-profesional";
import { listarMiembros } from "@/features/miembros/datos";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profesionales" };

export default async function Profesionales() {
  const ctx = await requerirPermiso(permisos.gestionarCatalogo);
  const supabase = await createClient();
  const [{ data: profesionales }, miembros] = await Promise.all([
    supabase
      .from("profesionales")
      .select("id, nombre, bio, activo, profesional_servicios(count), horarios_laborales(count)")
      .eq("negocio_id", ctx.negocio.id)
      .order("nombre"),
    listarMiembros(ctx.negocio.id),
  ]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Profesionales</h1>
        <NuevoProfesional
          miembros={miembros.map((m) => ({ id: m.id, etiqueta: `${m.email} (${m.rolNombre})` }))}
        />
      </div>
      {(profesionales ?? []).length === 0 && (
        <p className="text-muted-foreground">Agrega a las personas que atienden a tus clientes.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {(profesionales ?? []).map((p) => {
          const servicios = p.profesional_servicios[0]?.count ?? 0;
          const franjas = p.horarios_laborales[0]?.count ?? 0;
          return (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <Link
                    href={`/panel/profesionales/${p.id}` as never}
                    className="underline-offset-4 hover:underline"
                  >
                    {p.nombre}
                  </Link>
                  {!p.activo && <Badge variant="outline">Inactivo</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {servicios} servicio(s) · {franjas} franja(s) de horario
                {(servicios === 0 || franjas === 0) && (
                  <p className="text-amber-700">Configura servicios y horarios para que reciba reservas.</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
