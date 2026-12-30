import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Inicio() {
  return (
    <main
      id="contenido"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16"
    >
      <div className="space-y-4">
        <p className="text-sm font-medium tracking-wide text-teal-700 uppercase">Agenda</p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Las citas de tu peluquería, barbería o spa, en un solo lugar.
        </h1>
        <p className="text-lg text-pretty text-muted-foreground">
          Tus clientes reservan desde un enlace sin crear cuenta. Tú ves la agenda de cada profesional en
          tiempo real.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/login">Entrar al panel</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/privacidad">Política de privacidad</Link>
        </Button>
      </div>
    </main>
  );
}
