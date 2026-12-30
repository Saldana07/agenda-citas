"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmarAccion } from "@/components/confirmar-accion";
import { eliminarCliente } from "../acciones";

export function EliminarCliente({ id, nombre }: { id: string; nombre: string }) {
  return (
    <ConfirmarAccion
      disparador={
        <Button variant="outline" className="text-destructive">
          Eliminar datos del cliente
        </Button>
      }
      titulo={`¿Eliminar los datos de ${nombre}?`}
      descripcion="Se borran de forma permanente su nombre, teléfono, correo, notas y alergias. Sus citas se conservan de forma anónima para tus reportes. Esta acción queda registrada y no se puede deshacer."
      confirmar="Eliminar definitivamente"
      destructiva
      onConfirmar={async () => {
        const r = await eliminarCliente(id);
        if (r && !r.ok) toast.error(r.error);
      }}
    />
  );
}
