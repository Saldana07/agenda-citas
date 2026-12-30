import { Button, Section, Text } from "@react-email/components";
import { DetalleCita, estiloBoton, Plantilla } from "./componentes";

export interface AvisoListaEsperaProps {
  clienteNombre: string;
  negocioNombre: string;
  servicioNombre: string;
  profesionalNombre?: string | null;
  fecha: string;
  linkTomar: string;
}

export default function AvisoListaEspera(p: AvisoListaEsperaProps) {
  return (
    <Plantilla vista={`Se liberó un turno en ${p.negocioNombre}`} titulo="¡Se liberó un turno!">
      <Text>
        Hola {p.clienteNombre}, se liberó un turno para el día que pediste en {p.negocioNombre}. Se lo
        avisamos a las primeras personas de la lista: quien lo confirme primero se queda con él.
      </Text>
      <DetalleCita
        filas={[
          ["Servicio", p.servicioNombre],
          ["Profesional", p.profesionalNombre ?? "Cualquier profesional"],
          ["Día", p.fecha],
        ]}
      />
      <Section style={{ margin: "24px 0" }}>
        <Button href={p.linkTomar} style={estiloBoton}>
          Ver horarios y reservar
        </Button>
      </Section>
      <Text style={{ color: "#555", fontSize: 13 }}>
        Si ya no lo necesitas, desde el mismo enlace puedes salir de la lista de espera.
      </Text>
    </Plantilla>
  );
}

AvisoListaEspera.PreviewProps = {
  clienteNombre: "Laura",
  negocioNombre: "Barbería Demo",
  servicioNombre: "Corte de cabello",
  profesionalNombre: null,
  fecha: "lunes 14 de diciembre",
  linkTomar: "http://localhost:3000/espera/ejemplo",
} satisfies AvisoListaEsperaProps;
