"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormularioProfesional, type MiembroOpcion } from "./formulario-profesional";

export function NuevoProfesional({ miembros }: { miembros: MiembroOpcion[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button className="w-fit">Nuevo profesional</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo profesional</DialogTitle>
        </DialogHeader>
        <FormularioProfesional profesional={null} miembros={miembros} onListo={() => setAbierto(false)} />
      </DialogContent>
    </Dialog>
  );
}
