import type { Metadata } from "next";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NuevoCliente } from "@/features/clientes/components/nuevo-cliente";
import { limpiarBusqueda } from "@/features/clientes/esquemas";
import { obtenerContextoPanel } from "@/lib/auth/sesion";
import { formatearTelefono } from "@/lib/telefono";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: PageProps<"/panel/clientes">) {
  const ctx = await obtenerContextoPanel();
  const { q } = await searchParams;
  const busqueda = limpiarBusqueda(typeof q === "string" ? q : "");

  const supabase = await createClient();
  let consulta = supabase
    .from("clientes")
    .select("id, nombre, telefono, email")
    .eq("negocio_id", ctx.negocio.id)
    .order("nombre")
    .limit(100);
  if (busqueda) consulta = consulta.or(`nombre.ilike.*${busqueda}*,telefono.ilike.*${busqueda}*`);
  const { data: clientes } = await consulta;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Clientes</h1>
        <NuevoCliente />
      </div>
      <form role="search" className="flex max-w-md gap-2">
        <label htmlFor="q" className="sr-only">
          Buscar por nombre o teléfono
        </label>
        <Input id="q" name="q" defaultValue={busqueda} placeholder="Buscar por nombre o teléfono" />
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>
      {(clientes ?? []).length === 0 ? (
        <p className="text-muted-foreground">No hay clientes{busqueda && " que coincidan"}.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Celular</TableHead>
              <TableHead className="hidden sm:table-cell">Correo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(clientes ?? []).map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link
                    href={`/panel/clientes/${c.id}` as never}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {c.nombre}
                  </Link>
                </TableCell>
                <TableCell>{formatearTelefono(c.telefono)}</TableCell>
                <TableCell className="hidden sm:table-cell">{c.email ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
