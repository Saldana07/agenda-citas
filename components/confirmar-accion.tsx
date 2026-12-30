"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Props {
  disparador: ReactNode;
  titulo: string;
  descripcion: string;
  confirmar: string;
  destructiva?: boolean;
  onConfirmar: () => Promise<void>;
}

/** Diálogo de confirmación para acciones irreversibles. */
export function ConfirmarAccion({
  disparador,
  titulo,
  descripcion,
  confirmar,
  destructiva,
  onConfirmar,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>{disparador}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descripcion}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Volver</Button>
          </DialogClose>
          <Button
            variant={destructiva ? "destructive" : "default"}
            disabled={pendiente}
            onClick={() =>
              iniciar(async () => {
                await onConfirmar();
                setAbierto(false);
              })
            }
          >
            {confirmar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
