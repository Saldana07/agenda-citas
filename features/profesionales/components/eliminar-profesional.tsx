"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmarAccion } from "@/components/confirmar-accion";
import { eliminarProfesional } from "../acciones";

export function EliminarProfesional({ id, nombre }: { id: string; nombre: string }) {
  const router = useRouter();
  return (
    <ConfirmarAccion
      disparador={
        <Button variant="outline" className="w-fit text-destructive">
          Eliminar profesional
        </Button>
      }
      titulo={`¿Eliminar a ${nombre}?`}
      descripcion="Se borrarán sus horarios y bloqueos. Si tiene citas no se puede eliminar: desactívalo."
      confirmar="Eliminar"
      destructiva
      onConfirmar={async () => {
        const r = await eliminarProfesional(id);
        if (r.ok) {
          toast.success("Profesional eliminado.");
          router.push("/panel/profesionales");
        } else toast.error(r.error);
      }}
    />
  );
}
