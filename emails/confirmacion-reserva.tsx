import { Button, Section, Text } from "@react-email/components";
import { DetalleCita, estiloBoton, Plantilla } from "./componentes";

export interface ConfirmacionReservaProps {
  clienteNombre: string;
  negocioNombre: string;
  servicioNombre: string;
  profesionalNombre: string;
  fechaHora: string;
  precio: string;
  direccion?: string | null;
  linkGestion: string;
  politicaHoras: number;
}

export default function ConfirmacionReserva(p: ConfirmacionReservaProps) {
  return (
    <Plantilla vista={`Tu cita en ${p.negocioNombre}: ${p.fechaHora}`} titulo="¡Tu cita quedó agendada!">
      <Text>
        Hola {p.clienteNombre}, estos son los datos de tu cita en {p.negocioNombre}:
      </Text>
      <DetalleCita
        filas={[
          ["Servicio", p.servicioNombre],
          ["Profesional", p.profesionalNombre],
          ["Fecha", p.fechaHora],
          ["Precio", p.precio],
          ["Dirección", p.direccion],
        ]}
      />
      <Section style={{ margin: "24px 0" }}>
        <Button href={p.linkGestion} style={estiloBoton}>
          Ver, cancelar o reprogramar
        </Button>
      </Section>
      <Text style={{ fontSize: 13 }}>
        Puedes cancelar o reprogramar en línea hasta {p.politicaHoras} horas antes de la cita. No compartas
        este enlace: es personal.
      </Text>
    </Plantilla>
  );
}

ConfirmacionReserva.PreviewProps = {
  clienteNombre: "Laura",
  negocioNombre: "Barbería Demo",
  servicioNombre: "Corte de cabello",
  profesionalNombre: "Andrés Gómez",
  fechaHora: "lunes 7 de enero, 9:00 a. m.",
  precio: "$ 25.000",
  direccion: "Calle 10 # 20-30, Medellín",
  linkGestion: "http://localhost:3000/reserva/ejemplo",
  politicaHoras: 12,
} satisfies ConfirmacionReservaProps;
