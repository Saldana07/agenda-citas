import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sin conexión" };

export default function SinConexion() {
  return (
    <main
      id="contenido"
      className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <h1 className="text-2xl font-semibold">Sin conexión</h1>
      <p className="text-muted-foreground">
        No hay conexión a internet. La agenda y las reservas necesitan datos actualizados, así que vuelve a
        intentarlo cuando tengas conexión.
      </p>
    </main>
  );
}
