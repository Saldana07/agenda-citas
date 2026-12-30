import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de tratamiento de datos personales" };

/**
 * PLANTILLA. Debe revisarla un abogado y completarse con los datos reales del
 * responsable del tratamiento antes de salir a producción.
 */
export default function Privacidad() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-3xl px-6 py-12">
      <article className="space-y-6 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-6 [&_li]:list-disc [&_p]:leading-relaxed">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold">Política de tratamiento de datos personales</h1>
          <p className="text-sm text-muted-foreground">
            Plantilla conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074
            de 2015). Última actualización: [FECHA].
          </p>
        </header>

        <section>
          <h2>1. Responsables del tratamiento</h2>
          <p>
            Cada negocio que usa esta plataforma para agendar citas (peluquería, barbería, spa, etc.) es{" "}
            <strong>responsable</strong> del tratamiento de los datos de sus clientes. [NOMBRE DE LA EMPRESA
            PROVEEDORA], NIT [NIT], con domicilio en [CIUDAD], dirección [DIRECCIÓN], correo [CORREO] y
            teléfono [TELÉFONO], actúa como <strong>encargado</strong> del tratamiento por cuenta de cada
            negocio.
          </p>
        </section>

        <section>
          <h2>2. Datos que tratamos</h2>
          <ul>
            <li>
              Datos de identificación y contacto: nombre, teléfono celular y correo electrónico (opcional).
            </li>
            <li>Datos de la cita: servicio, profesional, fecha, hora, estado y notas.</li>
            <li>
              Información sobre alergias o condiciones relevantes para la prestación del servicio, solo si el
              negocio la registra. Este dato puede ser <strong>sensible</strong>: su suministro es
              facultativo.
            </li>
          </ul>
        </section>

        <section>
          <h2>3. Finalidades</h2>
          <ul>
            <li>Agendar, confirmar, recordar, reprogramar y cancelar citas.</li>
            <li>Comunicarnos contigo por correo electrónico o WhatsApp sobre tus citas.</li>
            <li>Mantener el historial de servicios del negocio.</li>
            <li>Cumplir obligaciones legales y atender requerimientos de autoridades.</li>
          </ul>
          <p>No vendemos ni cedemos tus datos a terceros para fines publicitarios.</p>
        </section>

        <section>
          <h2>4. Derechos del titular</h2>
          <p>Como titular de los datos tienes derecho a:</p>
          <ul>
            <li>Conocer, actualizar y rectificar tus datos personales.</li>
            <li>Solicitar prueba de la autorización otorgada.</li>
            <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
            <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC).</li>
            <li>
              Revocar la autorización y solicitar la supresión de tus datos cuando no exista un deber legal de
              conservarlos.
            </li>
            <li>Acceder en forma gratuita a tus datos personales.</li>
          </ul>
        </section>

        <section>
          <h2>5. Cómo ejercer tus derechos</h2>
          <p>
            Puedes dirigir consultas y reclamos al negocio donde reservaste o a [CORREO DE CONTACTO]. Las
            consultas se atienden en máximo diez (10) días hábiles y los reclamos en máximo quince (15) días
            hábiles, según los artículos 14 y 15 de la Ley 1581 de 2012. Los negocios pueden exportar o
            eliminar tus datos desde su panel.
          </p>
        </section>

        <section>
          <h2>6. Seguridad y transferencia</h2>
          <p>
            Aplicamos medidas técnicas como cifrado en tránsito, control de acceso por negocio y rol,
            registros de auditoría y minimización de datos en registros técnicos. Los datos se almacenan en
            proveedores de nube ([REGIÓN DEL PROVEEDOR]); cuando esto implique transferencia internacional, se
            realiza conforme al artículo 26 de la Ley 1581 de 2012.
          </p>
        </section>

        <section>
          <h2>7. Vigencia</h2>
          <p>
            Esta política rige desde [FECHA]. Los datos se conservarán mientras sean necesarios para las
            finalidades descritas o mientras exista una obligación legal.
          </p>
        </section>
      </article>
    </main>
  );
}
