"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormularioCliente } from "./formulario-cliente";

export function NuevoCliente() {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button>Nuevo cliente</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo cliente</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Registra solo clientes que hayan autorizado el tratamiento de sus datos (Ley 1581).
        </p>
        <FormularioCliente cliente={null} onListo={() => setAbierto(false)} />
      </DialogContent>
    </Dialog>
  );
}
