import Link from "next/link";

export default function NegocioNoEncontrado() {
  return (
    <main
      id="contenido"
      className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <h1 className="text-2xl font-semibold">No encontramos este negocio</h1>
      <p className="text-muted-foreground">Revisa el enlace o pide al negocio su dirección de reservas.</p>
      <Link href="/" className="underline underline-offset-4">
        Ir al inicio
      </Link>
    </main>
  );
}
