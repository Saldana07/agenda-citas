import { Body, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

export function Plantilla({
  vista,
  titulo,
  children,
}: {
  vista: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <Html lang="es">
      <Head />
      <Preview>{vista}</Preview>
      <Body style={{ backgroundColor: "#f8fafc", fontFamily: "Arial, sans-serif", color: "#0f172a" }}>
        <Container
          style={{
            maxWidth: 480,
            margin: "0 auto",
            padding: 24,
            backgroundColor: "#ffffff",
            borderRadius: 12,
          }}
        >
          <Heading as="h1" style={{ fontSize: 20, margin: "0 0 16px" }}>
            {titulo}
          </Heading>
          {children}
          <Text style={{ fontSize: 12, color: "#475569", marginTop: 32 }}>
            Recibes este correo porque reservaste una cita. Tus datos se tratan según la política de
            privacidad del negocio (Ley 1581 de 2012).
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export function DetalleCita({ filas }: { filas: [string, string | null | undefined][] }) {
  return (
    <Section style={{ backgroundColor: "#f1f5f9", borderRadius: 8, padding: "8px 16px" }}>
      {filas
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <Text key={k} style={{ margin: "8px 0" }}>
            <strong>{k}:</strong> {v}
          </Text>
        ))}
    </Section>
  );
}

export const estiloBoton = {
  backgroundColor: "#0f172a",
  color: "#ffffff",
  padding: "12px 20px",
  borderRadius: 8,
  textDecoration: "none",
  display: "inline-block",
} as const;
