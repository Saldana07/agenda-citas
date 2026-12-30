import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EliminarCliente } from "@/features/clientes/components/eliminar-cliente";
import { FormularioCliente } from "@/features/clientes/components/formulario-cliente";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { formatearCOP } from "@/lib/dinero";
import { formatearFechaHora } from "@/lib/fechas";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";

export const metadata: Metadata = { title: "Ficha del cliente" };

const ESTADO = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  cancelada: "Cancelada",
  completada: "Completada",
  no_asistio: "No asistió",
} as const;

export default async function FichaCliente({ params }: PageProps<"/panel/clientes/[id]">) {
  const ctx = await obtenerContextoPanel();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: cliente } = await supabase
    .from("clientes")
    .select(
      "id, nombre, telefono, email, notas, alergias, acepto_tratamiento_datos, fecha_aceptacion, citas(id, inicio, estado, precio_cop, servicios(nombre), profesionales(nombre))",
    )
    .eq("id", id)
    .eq("negocio_id", ctx.negocio.id)
    .order("inicio", { referencedTable: "citas", ascending: false })
    .maybeSingle();
  if (!cliente) notFound();

  const admin = permisos.gestionarClientes(ctx.rol);
  const tz = ctx.negocio.zona_horaria;

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <Link href="/panel/clientes" className="text-sm underline underline-offset-4">
          ← Clientes
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{cliente.nombre}</h1>
        <p className="text-sm text-muted-foreground">
          {cliente.acepto_tratamiento_datos && cliente.fecha_aceptacion
            ? `Autorizó el tratamiento de datos el ${formatearFechaHora(cliente.fecha_aceptacion, tz)}.`
            : "Sin registro de autorización de tratamiento de datos."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Datos</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormularioCliente cliente={cliente} soloLectura={!admin} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Historial de citas</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cliente.citas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin citas.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Servicio</TableHead>
                  <TableHead className="hidden sm:table-cell">Profesional</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cliente.citas.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="capitalize">{formatearFechaHora(c.inicio, tz)}</TableCell>
                    <TableCell>{c.servicios?.nombre}</TableCell>
                    <TableCell className="hidden sm:table-cell">{c.profesionales?.nombre}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{ESTADO[c.estado]}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{formatearCOP(c.precio_cop)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {admin && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Habeas data (Ley 1581)</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <a href={`/panel/clientes/${cliente.id}/exportar`} download>
                Exportar datos (JSON)
              </a>
            </Button>
            <EliminarCliente id={cliente.id} nombre={cliente.nombre} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
