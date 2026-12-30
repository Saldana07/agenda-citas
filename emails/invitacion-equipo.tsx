import { Button, Section, Text } from "@react-email/components";
import { estiloBoton, Plantilla } from "./componentes";

export interface InvitacionEquipoProps {
  negocioNombre: string;
  rol: string;
  link: string;
}

export default function InvitacionEquipo(p: InvitacionEquipoProps) {
  return (
    <Plantilla vista={`Te invitaron a ${p.negocioNombre}`} titulo={`Únete a ${p.negocioNombre}`}>
      <Text>
        Te invitaron a unirte al equipo de {p.negocioNombre} como <strong>{p.rol}</strong>. Para aceptar,
        entra o crea tu cuenta con este mismo correo.
      </Text>
      <Section style={{ margin: "24px 0" }}>
        <Button href={p.link} style={estiloBoton}>
          Aceptar invitación
        </Button>
      </Section>
      <Text style={{ fontSize: 13 }}>
        La invitación vence en 7 días. Si no la esperabas, ignora este correo.
      </Text>
    </Plantilla>
  );
}

InvitacionEquipo.PreviewProps = {
  negocioNombre: "Barbería Demo",
  rol: "Profesional",
  link: "http://localhost:3000/invitacion/ejemplo",
} satisfies InvitacionEquipoProps;
