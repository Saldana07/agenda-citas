"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { ConfirmarAccion } from "@/components/confirmar-accion";
import { formatearCOP } from "@/lib/dinero";
import type { Tables } from "@/lib/database.types";
import { eliminarServicio, guardarServicio } from "../acciones";
import { servicioSchema } from "../esquemas";

type Servicio = Pick<
  Tables<"servicios">,
  "id" | "nombre" | "descripcion" | "duracion_min" | "precio_cop" | "buffer_min" | "activo"
>;

export function GestionServicios({ servicios }: { servicios: Servicio[] }) {
  const [editando, setEditando] = useState<Servicio | "nuevo" | null>(null);

  return (
    <div className="grid gap-4">
      <Button className="w-fit" onClick={() => setEditando("nuevo")}>
        Nuevo servicio
      </Button>
      {servicios.length === 0 ? (
        <p className="text-muted-foreground">Aún no tienes servicios. Crea el primero.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Servicio</TableHead>
              <TableHead>Duración</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {servicios.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.nombre}</TableCell>
                <TableCell>
                  {s.duracion_min} min{s.buffer_min > 0 && ` + ${s.buffer_min}`}
                </TableCell>
                <TableCell>{formatearCOP(s.precio_cop)}</TableCell>
                <TableCell>
                  <Badge variant={s.activo ? "secondary" : "outline"}>
                    {s.activo ? "Activo" : "Inactivo"}
                  </Badge>
                </TableCell>
                <TableCell className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditando(s)}>
                    Editar
                  </Button>
                  <ConfirmarAccion
                    disparador={
                      <Button size="sm" variant="ghost">
                        Eliminar
                      </Button>
                    }
                    titulo={`¿Eliminar "${s.nombre}"?`}
                    descripcion="Si el servicio ya tiene citas no se puede eliminar; en ese caso desactívalo."
                    confirmar="Eliminar"
                    destructiva
                    onConfirmar={async () => {
                      const r = await eliminarServicio(s.id);
                      if (r.ok) toast.success("Servicio eliminado.");
                      else toast.error(r.error);
                    }}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={editando !== null} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando === "nuevo" ? "Nuevo servicio" : "Editar servicio"}</DialogTitle>
          </DialogHeader>
          {editando !== null && (
            <FormularioServicio
              servicio={editando === "nuevo" ? null : editando}
              onListo={() => setEditando(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormularioServicio({ servicio, onListo }: { servicio: Servicio | null; onListo: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof servicioSchema>, unknown, z.output<typeof servicioSchema>>({
    mode: "onTouched",
    resolver: zodResolver(servicioSchema),
    defaultValues: {
      nombre: servicio?.nombre ?? "",
      descripcion: servicio?.descripcion ?? "",
      duracionMin: servicio?.duracion_min ?? 30,
      precioCop: servicio?.precio_cop ?? 0,
      bufferMin: servicio?.buffer_min ?? 0,
      activo: servicio?.activo ?? true,
    },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      const r = await guardarServicio(servicio?.id ?? null, form.getValues());
      if (r.ok) {
        toast.success("Servicio guardado.");
        onListo();
      } else {
        toast.error(r.error);
        aplicarErroresServidor(r.campos, form.setError);
      }
    }),
  );

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo id="nombre" etiqueta="Nombre" error={e.nombre?.message}>
        <Input
          id="nombre"
          aria-invalid={!!e.nombre}
          aria-describedby={describedBy("nombre", e.nombre?.message)}
          {...form.register("nombre")}
        />
      </Campo>
      <Campo id="descripcion" etiqueta="Descripción (opcional)" error={e.descripcion?.message}>
        <Textarea id="descripcion" rows={2} {...form.register("descripcion")} />
      </Campo>
      <div className="grid grid-cols-3 gap-3">
        <Campo id="duracionMin" etiqueta="Duración (min)" error={e.duracionMin?.message}>
          <Input
            id="duracionMin"
            type="number"
            inputMode="numeric"
            min={5}
            step={5}
            aria-invalid={!!e.duracionMin}
            {...form.register("duracionMin")}
          />
        </Campo>
        <Campo id="bufferMin" etiqueta="Entre citas (min)" error={e.bufferMin?.message}>
          <Input
            id="bufferMin"
            type="number"
            inputMode="numeric"
            min={0}
            step={5}
            aria-invalid={!!e.bufferMin}
            {...form.register("bufferMin")}
          />
        </Campo>
        <Campo id="precioCop" etiqueta="Precio (COP)" error={e.precioCop?.message}>
          <Input
            id="precioCop"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            aria-invalid={!!e.precioCop}
            {...form.register("precioCop")}
          />
        </Campo>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" {...form.register("activo")} />
        Activo (visible para reservas)
      </label>
      <Button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
