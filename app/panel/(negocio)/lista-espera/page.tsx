import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AccionesEntrada } from "@/features/lista-espera/components/acciones-entrada";
import { FRANJAS } from "@/features/lista-espera/esquemas";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { formatearCOP } from "@/lib/dinero";
import { aInstante, fechaEnZona, formatearFechaLarga } from "@/lib/fechas";
import { createClient } from "@/lib/supabase/server";
import { formatearTelefono } from "@/lib/telefono";

export const metadata: Metadata = { title: "Lista de espera" };

const ESTADOS = {
  esperando: { texto: "Esperando", variante: "secondary" },
  por_avisar: { texto: "Turno libre: avísale", variante: "default" },
  avisado: { texto: "Avisado", variante: "outline" },
} as const;

export default async function ListaEspera() {
  const ctx = await requerirPermiso(permisos.gestionarCatalogo);
  const tz = ctx.negocio.zona_horaria;
  const hoy = fechaEnZona(new Date(), tz);
  const inicioMes = aInstante(`${hoy.slice(0, 8)}01`, "00:00", tz).toISOString();
  const supabase = await createClient();

  const [{ data: entradas }, { data: recuperadas }] = await Promise.all([
    supabase
      .from("lista_espera")
      .select(
        "id, fecha, franja, estado, avisado_en, clientes!inner(nombre, telefono), servicios!inner(nombre), profesionales(nombre)",
      )
      .eq("negocio_id", ctx.negocio.id)
      .gte("fecha", hoy)
      .in("estado", ["esperando", "por_avisar", "avisado"])
      .order("fecha")
      .order("created_at"),
    supabase
      .from("lista_espera")
      .select("id, citas!inner(precio_cop, estado)")
      .eq("negocio_id", ctx.negocio.id)
      .eq("estado", "reservado")
      .gte("updated_at", inicioMes)
      .neq("citas.estado", "cancelada"),
  ]);

  const lista = entradas ?? [];
  const porAvisar = lista.filter((e) => e.estado === "por_avisar").length;
  const recuperadasMes = recuperadas ?? [];
  const totalRecuperado = recuperadasMes.reduce((t, r) => t + (r.citas?.precio_cop ?? 0), 0);

  const porFecha = new Map<string, typeof lista>();
  for (const e of lista) porFecha.set(e.fecha, [...(porFecha.get(e.fecha) ?? []), e]);

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">Lista de espera</h1>
        <p className="text-muted-foreground">
          Clientes que pidieron un turno en un día lleno. Cuando alguien cancela, les avisamos para que tomen
          el hueco; quien confirme primero se queda con él.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Huecos recuperados este mes</CardDescription>
            <CardTitle className="text-3xl">{recuperadasMes.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {formatearCOP(totalRecuperado)} en citas
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Personas esperando</CardDescription>
            <CardTitle className="text-3xl">{lista.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Desde hoy en adelante</CardContent>
        </Card>
        <Card className={porAvisar > 0 ? "border-primary" : undefined}>
          <CardHeader>
            <CardDescription>Por avisar</CardDescription>
            <CardTitle className="text-3xl">{porAvisar}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Hay turno libre pero no dejaron correo: avísales por WhatsApp.
          </CardContent>
        </Card>
      </div>

      {lista.length === 0 ? (
        <p className="rounded-lg border p-6 text-center text-muted-foreground">
          Nadie está esperando por ahora. Cuando un día se llene, tus clientes verán la opción «Avísame si se
          libera un turno».
        </p>
      ) : (
        [...porFecha.entries()].map(([fecha, items]) => (
          <section key={fecha} aria-labelledby={`dia-${fecha}`} className="grid gap-2">
            <h2 id={`dia-${fecha}`} className="font-semibold first-letter:uppercase">
              {formatearFechaLarga(`${fecha}T17:00:00Z`, "UTC")}
            </h2>
            <ul className="divide-y rounded-lg border">
              {items.map((e) => {
                const estado = ESTADOS[e.estado as keyof typeof ESTADOS];
                return (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 p-3">
                    <div className="grid min-w-48 flex-1 gap-0.5">
                      <span className="font-medium">
                        {e.clientes.nombre}{" "}
                        <span className="font-normal text-muted-foreground">
                          · {formatearTelefono(e.clientes.telefono)}
                        </span>
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {e.servicios.nombre} · {e.profesionales?.nombre ?? "Cualquier profesional"} ·{" "}
                        {FRANJAS.find((f) => f.valor === e.franja)?.nombre}
                      </span>
                    </div>
                    <Badge variant={estado.variante}>{estado.texto}</Badge>
                    <AccionesEntrada
                      id={e.id}
                      nombre={e.clientes.nombre}
                      destacar={e.estado === "por_avisar"}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
