import { Button, Section, Text } from "@react-email/components";
import { DetalleCita, estiloBoton, Plantilla } from "./componentes";

export interface RecordatorioCitaProps {
  clienteNombre: string;
  negocioNombre: string;
  servicioNombre: string;
  profesionalNombre: string;
  fechaHora: string;
  direccion?: string | null;
  linkGestion: string;
}

export default function RecordatorioCita(p: RecordatorioCitaProps) {
  return (
    <Plantilla vista={`Mañana: ${p.servicioNombre} en ${p.negocioNombre}`} titulo="Recordatorio de tu cita">
      <Text>
        Hola {p.clienteNombre}, te recordamos tu cita de mañana en {p.negocioNombre}:
      </Text>
      <DetalleCita
        filas={[
          ["Servicio", p.servicioNombre],
          ["Profesional", p.profesionalNombre],
          ["Fecha", p.fechaHora],
          ["Dirección", p.direccion],
        ]}
      />
      <Section style={{ margin: "24px 0" }}>
        <Button href={p.linkGestion} style={estiloBoton}>
          Ver o gestionar mi cita
        </Button>
      </Section>
    </Plantilla>
  );
}

RecordatorioCita.PreviewProps = {
  clienteNombre: "Laura",
  negocioNombre: "Barbería Demo",
  servicioNombre: "Corte de cabello",
  profesionalNombre: "Andrés Gómez",
  fechaHora: "martes 8 de enero, 9:00 a. m.",
  direccion: "Calle 10 # 20-30, Medellín",
  linkGestion: "http://localhost:3000/reserva/ejemplo",
} satisfies RecordatorioCitaProps;
