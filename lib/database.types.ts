
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "accion": string,"actor_id": string | null,"created_at": string,"datos": NonNullable<Json>,"entidad": string,"entidad_id": string | null,"id": string,"negocio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"actor_id"?: string | null,"created_at"?: string,"datos"?: NonNullable<Json>,"entidad": string,"entidad_id"?: string | null,"id"?: string,"negocio_id": string
                  }
                  Update: {
                    "accion"?: string,"actor_id"?: string | null,"created_at"?: string,"datos"?: NonNullable<Json>,"entidad"?: string,"entidad_id"?: string | null,"id"?: string,"negocio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"bloqueos": {
                  Row: {
                    "created_at": string,"fin": string,"id": string,"inicio": string,"motivo": string | null,"negocio_id": string,"profesional_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fin": string,"id"?: string,"inicio": string,"motivo"?: string | null,"negocio_id": string,"profesional_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"fin"?: string,"id"?: string,"inicio"?: string,"motivo"?: string | null,"negocio_id"?: string,"profesional_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bloqueos_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bloqueos_profesional_id_negocio_id_fkey"
      columns: ["profesional_id","negocio_id"]
isOneToOne: false
      referencedRelation: "profesionales"
      referencedColumns: ["id","negocio_id"]
    }
                  ]
                },"citas": {
                  Row: {
                    "cancelada_en": string | null,"cliente_id": string | null,"created_at": string,"estado": Database["public"]['Enums']["estado_cita"],"fin": string,"id": string,"inicio": string,"negocio_id": string,"notas": string | null,"ocupado_hasta": string,"origen": Database["public"]['Enums']["origen_cita"],"precio_cop": number,"profesional_id": string,"recordatorio_enviado_en": string | null,"servicio_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelada_en"?: string | null,"cliente_id"?: string | null,"created_at"?: string,"estado"?: Database["public"]['Enums']["estado_cita"],"fin": string,"id"?: string,"inicio": string,"negocio_id": string,"notas"?: string | null,"ocupado_hasta": string,"origen"?: Database["public"]['Enums']["origen_cita"],"precio_cop": number,"profesional_id": string,"recordatorio_enviado_en"?: string | null,"servicio_id": string,"updated_at"?: string
                  }
                  Update: {
                    "cancelada_en"?: string | null,"cliente_id"?: string | null,"created_at"?: string,"estado"?: Database["public"]['Enums']["estado_cita"],"fin"?: string,"id"?: string,"inicio"?: string,"negocio_id"?: string,"notas"?: string | null,"ocupado_hasta"?: string,"origen"?: Database["public"]['Enums']["origen_cita"],"precio_cop"?: number,"profesional_id"?: string,"recordatorio_enviado_en"?: string | null,"servicio_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "citas_cliente_id_negocio_id_fkey"
      columns: ["cliente_id","negocio_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "citas_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "citas_profesional_id_negocio_id_fkey"
      columns: ["profesional_id","negocio_id"]
isOneToOne: false
      referencedRelation: "profesionales"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "citas_servicio_id_negocio_id_fkey"
      columns: ["servicio_id","negocio_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","negocio_id"]
    }
                  ]
                },"clientes": {
                  Row: {
                    "acepto_tratamiento_datos": boolean,"alergias": string | null,"created_at": string,"email": string | null,"fecha_aceptacion": string | null,"id": string,"negocio_id": string,"nombre": string,"notas": string | null,"telefono": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acepto_tratamiento_datos"?: boolean,"alergias"?: string | null,"created_at"?: string,"email"?: string | null,"fecha_aceptacion"?: string | null,"id"?: string,"negocio_id": string,"nombre": string,"notas"?: string | null,"telefono": string,"updated_at"?: string
                  }
                  Update: {
                    "acepto_tratamiento_datos"?: boolean,"alergias"?: string | null,"created_at"?: string,"email"?: string | null,"fecha_aceptacion"?: string | null,"id"?: string,"negocio_id"?: string,"nombre"?: string,"notas"?: string | null,"telefono"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clientes_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"horarios_laborales": {
                  Row: {
                    "created_at": string,"dia_semana": number,"hora_fin": string,"hora_inicio": string,"id": string,"negocio_id": string,"profesional_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dia_semana": number,"hora_fin": string,"hora_inicio": string,"id"?: string,"negocio_id": string,"profesional_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"dia_semana"?: number,"hora_fin"?: string,"hora_inicio"?: string,"id"?: string,"negocio_id"?: string,"profesional_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "horarios_laborales_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "horarios_laborales_profesional_id_negocio_id_fkey"
      columns: ["profesional_id","negocio_id"]
isOneToOne: false
      referencedRelation: "profesionales"
      referencedColumns: ["id","negocio_id"]
    }
                  ]
                },"huecos_liberados": {
                  Row: {
                    "created_at": string,"fecha": string,"id": number,"negocio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fecha": string,"id"?: never,"negocio_id": string
                  }
                  Update: {
                    "created_at"?: string,"fecha"?: string,"id"?: never,"negocio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "huecos_liberados_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"invitaciones": {
                  Row: {
                    "aceptada_en": string | null,"created_at": string,"email": string,"expira_en": string,"id": string,"invitado_por": string | null,"negocio_id": string,"rol": Database["public"]['Enums']["rol_miembro"],"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada_en"?: string | null,"created_at"?: string,"email": string,"expira_en": string,"id"?: string,"invitado_por"?: string | null,"negocio_id": string,"rol": Database["public"]['Enums']["rol_miembro"],"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "aceptada_en"?: string | null,"created_at"?: string,"email"?: string,"expira_en"?: string,"id"?: string,"invitado_por"?: string | null,"negocio_id"?: string,"rol"?: Database["public"]['Enums']["rol_miembro"],"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitaciones_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"lista_espera": {
                  Row: {
                    "avisado_en": string | null,"cita_id": string | null,"cliente_id": string,"created_at": string,"estado": Database["public"]['Enums']["estado_espera"],"fecha": string,"franja": Database["public"]['Enums']["franja_dia"],"id": string,"negocio_id": string,"profesional_id": string | null,"servicio_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avisado_en"?: string | null,"cita_id"?: string | null,"cliente_id": string,"created_at"?: string,"estado"?: Database["public"]['Enums']["estado_espera"],"fecha": string,"franja"?: Database["public"]['Enums']["franja_dia"],"id"?: string,"negocio_id": string,"profesional_id"?: string | null,"servicio_id": string,"updated_at"?: string
                  }
                  Update: {
                    "avisado_en"?: string | null,"cita_id"?: string | null,"cliente_id"?: string,"created_at"?: string,"estado"?: Database["public"]['Enums']["estado_espera"],"fecha"?: string,"franja"?: Database["public"]['Enums']["franja_dia"],"id"?: string,"negocio_id"?: string,"profesional_id"?: string | null,"servicio_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lista_espera_cita_id_fkey"
      columns: ["cita_id"]
isOneToOne: false
      referencedRelation: "citas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lista_espera_cliente_id_negocio_id_fkey"
      columns: ["cliente_id","negocio_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "lista_espera_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lista_espera_profesional_id_negocio_id_fkey"
      columns: ["profesional_id","negocio_id"]
isOneToOne: false
      referencedRelation: "profesionales"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "lista_espera_servicio_id_negocio_id_fkey"
      columns: ["servicio_id","negocio_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","negocio_id"]
    }
                  ]
                },"miembros": {
                  Row: {
                    "activo": boolean,"created_at": string,"id": string,"negocio_id": string,"rol": Database["public"]['Enums']["rol_miembro"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"id"?: string,"negocio_id": string,"rol"?: Database["public"]['Enums']["rol_miembro"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"id"?: string,"negocio_id"?: string,"rol"?: Database["public"]['Enums']["rol_miembro"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "miembros_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"negocios": {
                  Row: {
                    "activo": boolean,"antelacion_minima_min": number,"created_at": string,"direccion": string | null,"id": string,"logo_url": string | null,"nombre": string,"politica_cancelacion_horas": number,"slug": string,"telefono_whatsapp": string | null,"tipo": Database["public"]['Enums']["tipo_negocio"],"updated_at": string,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"antelacion_minima_min"?: number,"created_at"?: string,"direccion"?: string | null,"id"?: string,"logo_url"?: string | null,"nombre": string,"politica_cancelacion_horas"?: number,"slug": string,"telefono_whatsapp"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_negocio"],"updated_at"?: string,"zona_horaria"?: string
                  }
                  Update: {
                    "activo"?: boolean,"antelacion_minima_min"?: number,"created_at"?: string,"direccion"?: string | null,"id"?: string,"logo_url"?: string | null,"nombre"?: string,"politica_cancelacion_horas"?: number,"slug"?: string,"telefono_whatsapp"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_negocio"],"updated_at"?: string,"zona_horaria"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profesional_servicios": {
                  Row: {
                    "created_at": string,"negocio_id": string,"profesional_id": string,"servicio_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"negocio_id": string,"profesional_id": string,"servicio_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"negocio_id"?: string,"profesional_id"?: string,"servicio_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profesional_servicios_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profesional_servicios_profesional_id_negocio_id_fkey"
      columns: ["profesional_id","negocio_id"]
isOneToOne: false
      referencedRelation: "profesionales"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "profesional_servicios_servicio_id_negocio_id_fkey"
      columns: ["servicio_id","negocio_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","negocio_id"]
    }
                  ]
                },"profesionales": {
                  Row: {
                    "activo": boolean,"bio": string | null,"created_at": string,"foto_url": string | null,"id": string,"intervalo_min": number | null,"miembro_id": string | null,"negocio_id": string,"nombre": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"bio"?: string | null,"created_at"?: string,"foto_url"?: string | null,"id"?: string,"intervalo_min"?: number | null,"miembro_id"?: string | null,"negocio_id": string,"nombre": string,"updated_at"?: string
                  }
                  Update: {
                    "activo"?: boolean,"bio"?: string | null,"created_at"?: string,"foto_url"?: string | null,"id"?: string,"intervalo_min"?: number | null,"miembro_id"?: string | null,"negocio_id"?: string,"nombre"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profesionales_miembro_id_negocio_id_fkey"
      columns: ["miembro_id","negocio_id"]
isOneToOne: false
      referencedRelation: "miembros"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "profesionales_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"servicios": {
                  Row: {
                    "activo": boolean,"buffer_min": number,"created_at": string,"descripcion": string | null,"duracion_min": number,"id": string,"negocio_id": string,"nombre": string,"precio_cop": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"buffer_min"?: number,"created_at"?: string,"descripcion"?: string | null,"duracion_min": number,"id"?: string,"negocio_id": string,"nombre": string,"precio_cop": number,"updated_at"?: string
                  }
                  Update: {
                    "activo"?: boolean,"buffer_min"?: number,"created_at"?: string,"descripcion"?: string | null,"duracion_min"?: number,"id"?: string,"negocio_id"?: string,"nombre"?: string,"precio_cop"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "servicios_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"tokens_gestion_cita": {
                  Row: {
                    "cita_id": string,"created_at": string,"expira_en": string,"id": string,"negocio_id": string,"token_hash": string,"updated_at": string,"usado_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cita_id": string,"created_at"?: string,"expira_en": string,"id"?: string,"negocio_id": string,"token_hash": string,"updated_at"?: string,"usado_en"?: string | null
                  }
                  Update: {
                    "cita_id"?: string,"created_at"?: string,"expira_en"?: string,"id"?: string,"negocio_id"?: string,"token_hash"?: string,"updated_at"?: string,"usado_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tokens_gestion_cita_cita_id_negocio_id_fkey"
      columns: ["cita_id","negocio_id"]
isOneToOne: false
      referencedRelation: "citas"
      referencedColumns: ["id","negocio_id"]
    },{
      foreignKeyName: "tokens_gestion_cita_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                },"tokens_lista_espera": {
                  Row: {
                    "created_at": string,"entrada_id": string,"expira_en": string,"id": string,"negocio_id": string,"token_hash": string,"usado_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entrada_id": string,"expira_en": string,"id"?: string,"negocio_id": string,"token_hash": string,"usado_en"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"entrada_id"?: string,"expira_en"?: string,"id"?: string,"negocio_id"?: string,"token_hash"?: string,"usado_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tokens_lista_espera_entrada_id_fkey"
      columns: ["entrada_id"]
isOneToOne: false
      referencedRelation: "lista_espera"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tokens_lista_espera_negocio_id_fkey"
      columns: ["negocio_id"]
isOneToOne: false
      referencedRelation: "negocios"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "aceptar_invitacion":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"cancelar_cita_por_token":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"crear_aviso_lista_espera_panel":
{ Args: { "p_entrada_id": string,"p_token_hash": string }; Returns: undefined
                           },
"crear_negocio":
{ Args: { "p_nombre": string,"p_slug": string,"p_telefono_whatsapp"?: string,"p_tipo"?: Database["public"]['Enums']["tipo_negocio"],"p_zona_horaria"?: string }; Returns: string
                           },
"crear_reserva_publica":
{ Args: { "p_acepta_tratamiento_datos": boolean,"p_email": string,"p_inicio": string,"p_nombre": string,"p_notas": string,"p_profesional_id": string,"p_servicio_id": string,"p_slug": string,"p_telefono": string,"p_token_hash": string }; Returns: Json
                           },
"crear_token_gestion_panel":
{ Args: { "p_cita_id": string,"p_token_hash": string }; Returns: undefined
                           },
"dia_con_horario":
{ Args: { "p_fecha": string,"p_profesional_id": string,"p_servicio_id": string,"p_slug": string }; Returns: boolean
                           },
"guardar_horario_semana":
{ Args: { "p_franjas": Json,"p_intervalo_min"?: number,"p_profesional_id": string }; Returns: number
                           },
"liberar_recordatorio":
{ Args: { "p_cita_id": string }; Returns: undefined
                           },
"listar_miembros":
{ Args: { "p_negocio_id": string }; Returns: {
              "activo": boolean,"created_at": string,"email": string,"id": string,"rol": Database["public"]['Enums']["rol_miembro"],"user_id": string
            }[]
                           },
"obtener_cita_por_token":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"obtener_disponibilidad":
{ Args: { "p_fecha": string,"p_profesional_id": string,"p_servicio_id": string,"p_slug": string }; Returns: {
              "fin": string,"inicio": string,"profesional_id": string
            }[]
                           },
"obtener_lista_espera_por_token":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"obtener_negocio_publico":
{ Args: { "p_slug": string }; Returns: Json
                           },
"procesar_huecos_lista_espera":
{ Args: { "p_limite"?: number }; Returns: {
              "cliente_email": string,"cliente_nombre": string,"entrada_id": string,"fecha": string,"negocio_id": string,"negocio_nombre": string,"negocio_tipo": Database["public"]['Enums']["tipo_negocio"],"negocio_zona_horaria": string,"profesional_nombre": string,"servicio_nombre": string
            }[]
                           },
"rango_hora_multirange":
{ Args: Record<PropertyKey, never>; Returns: unknown
                           },
"reclamar_recordatorios":
{ Args: { "p_desde": string,"p_hasta": string,"p_limite"?: number }; Returns: {
              "cita_id": string,"cliente_email": string,"cliente_nombre": string,"inicio": string,"negocio_direccion": string,"negocio_nombre": string,"negocio_zona_horaria": string,"profesional_nombre": string,"servicio_nombre": string
            }[]
                           },
"registrar_aviso_lista_espera":
{ Args: { "p_entrada_id": string,"p_token_hash": string }; Returns: undefined
                           },
"registrar_token_gestion":
{ Args: { "p_cita_id": string,"p_token_hash": string }; Returns: undefined
                           },
"reprogramar_cita_por_token":
{ Args: { "p_nuevo_inicio": string,"p_nuevo_token_hash": string,"p_token_hash": string }; Returns: Json
                           },
"salir_lista_espera":
{ Args: { "p_token_hash": string }; Returns: undefined
                           },
"tomar_turno_lista_espera":
{ Args: { "p_inicio": string,"p_token_gestion_hash": string,"p_token_hash": string }; Returns: Json
                           },
"unirse_lista_espera":
{ Args: { "p_acepta_tratamiento_datos": boolean,"p_email": string,"p_fecha": string,"p_franja": Database["public"]['Enums']["franja_dia"],"p_nombre": string,"p_profesional_id": string,"p_servicio_id": string,"p_slug": string,"p_telefono": string,"p_token_hash": string }; Returns: string
                           }
          }
          Enums: {
            "estado_cita": "pendiente"|"confirmada"|"cancelada"|"completada"|"no_asistio","estado_espera": "esperando"|"por_avisar"|"avisado"|"reservado"|"retirado","franja_dia": "manana"|"tarde"|"cualquiera","origen_cita": "publico"|"panel","rol_miembro": "owner"|"admin"|"staff","tipo_negocio": "barberia"|"salon_belleza"|"spa"|"unas"|"estetica"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "estado_cita": ["pendiente", "confirmada", "cancelada", "completada", "no_asistio"],"estado_espera": ["esperando", "por_avisar", "avisado", "reservado", "retirado"],"franja_dia": ["manana", "tarde", "cualquiera"],"origen_cita": ["publico", "panel"],"rol_miembro": ["owner", "admin", "staff"],"tipo_negocio": ["barberia", "salon_belleza", "spa", "unas", "estetica"]
          }
        }
} as const
