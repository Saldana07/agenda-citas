/**
 * Traducción de errores de la base de datos a mensajes amables en español.
 * Nunca se muestran al usuario mensajes internos de PostgreSQL.
 */
export const MENSAJES_ERROR: Record<string, string> = {
  horario_no_disponible: "Ese horario acaba de ser reservado, elige otro.",
  consentimiento_requerido: "Debes autorizar el tratamiento de tus datos personales para reservar.",
  datos_invalidos: "Revisa los datos del formulario.",
  horarios_cruzados: "Hay franjas que se cruzan el mismo día.",
  profesional_no_encontrado: "No encontramos ese profesional en tu negocio.",
  negocio_no_encontrado: "No encontramos este negocio.",
  token_invalido: "Este enlace ya no es válido. Puede que haya expirado o ya se haya usado.",
  cita_no_modificable: "Esta cita ya no se puede modificar.",
  fuera_de_politica:
    "Ya no es posible cancelar o reprogramar en línea según la política del negocio. Comunícate directamente con el negocio.",
  slug_en_uso: "Esa dirección ya está en uso. Prueba con otra.",
  tipo_no_disponible: "Ese tipo de negocio todavía no está disponible.",
  limite_negocios: "Alcanzaste el número máximo de negocios por cuenta.",
  invitacion_invalida: "La invitación no es válida, expiró o fue enviada a otro correo.",
  no_autenticado: "Tu sesión expiró. Vuelve a iniciar sesión.",
  ya_en_lista_espera: "Ya estás en la lista de espera para ese día y servicio.",
  limite_lista_espera: "Ya tienes 3 solicitudes activas en la lista de espera de este negocio.",
  fecha_invalida: "Esa fecha no está disponible.",
  entrada_no_disponible: "Esta solicitud ya no está activa.",
};

export const MENSAJE_GENERICO = "Ocurrió un error inesperado. Intenta de nuevo en unos minutos.";

interface ErrorPostgrest {
  code?: string;
  message?: string;
}

/** Devuelve un mensaje para el usuario a partir de un error de Supabase/PostgREST. */
export function mensajeDeError(error: ErrorPostgrest | null | undefined): string {
  if (!error) return MENSAJE_GENERICO;
  if (error.message && error.message in MENSAJES_ERROR) return MENSAJES_ERROR[error.message]!;
  switch (error.code) {
    case "23P01": // exclusion_violation: el constraint de la BD tiene la última palabra
      return MENSAJES_ERROR.horario_no_disponible!;
    case "23505":
      return "Ya existe un registro con esos datos.";
    case "23503":
      return "El registro está relacionado con otros datos y no se puede completar la operación.";
    case "23514":
      return "Los datos no cumplen las reglas del negocio.";
    case "42501":
      return "No tienes permiso para realizar esta acción.";
    default:
      return MENSAJE_GENERICO;
  }
}
