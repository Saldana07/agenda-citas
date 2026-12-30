import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FormularioNegocio } from "@/features/negocio/components/formulario-negocio";
import { SubirLogo } from "@/features/negocio/components/subir-logo";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { formatearFechaHora } from "@/lib/fechas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Negocio" };

const ACCIONES: Record<string, string> = {
  "miembro.agregado": "Miembro agregado",
  "miembro.rol_cambiado": "Cambio de rol",
  "miembro.activo_cambiado": "Acceso suspendido/reactivado",
  "miembro.eliminado": "Miembro eliminado",
  "cita.cancelada": "Cita cancelada",
  "cita.precio_cambiado": "Precio de cita cambiado",
  "cliente.eliminado": "Datos de cliente eliminados",
  "servicio.precio_cambiado": "Precio de servicio cambiado",
};

export default async function Negocio() {
  const ctx = await requerirPermiso(permisos.editarNegocio);
  const supabase = await createClient();
  const { data: auditoria } = await supabase
    .from("audit_log")
    .select("id, accion, datos, created_at, actor_id")
    .eq("negocio_id", ctx.negocio.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="grid max-w-3xl gap-6">
      <h1 className="text-2xl font-semibold">Negocio</h1>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Datos y políticas</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6">
          <SubirLogo negocioId={ctx.negocio.id} logoUrl={ctx.negocio.logo_url} />
          <FormularioNegocio negocio={ctx.negocio} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Registro de auditoría (últimos 50)</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(auditoria ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin eventos.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(auditoria ?? []).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-nowrap capitalize">
                      {formatearFechaHora(a.created_at, ctx.negocio.zona_horaria)}
                    </TableCell>
                    <TableCell>{ACCIONES[a.accion] ?? a.accion}</TableCell>
                    <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                      {JSON.stringify(a.datos)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
