export type NivelRiesgo = 'BAJO' | 'MODERADO' | 'ALTO' | 'MUY_ALTO';
export type Sexo = 'M' | 'F';
export type LactanciaTipo = 'EXCLUSIVA' | 'MIXTA' | 'COMPLEMENTARIA' | 'FORMULA' | 'DESTETADO';
export type AdherenciaTipo = 'ALTA' | 'MEDIA' | 'BAJA' | 'NO_APLICA';

export interface UserProfile {
  id: string;
  email: string;
  username?: string | null;
  nombre_completo?: string | null;
  rol: 'admin' | 'personal_salud' | 'usuario';
  especialidad: string;
  centro_salud_id?: string | null;
  centro_salud_nombre?: string | null;
  activo: boolean;
  ultimo_acceso?: string | null;
  created_at: string;
}

export interface ForgotPasswordResponse {
  status: string;
  message: string;
}

export interface AvailabilityResponse {
  email_available: boolean;
  username_available: boolean;
  suggested_username?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: UserProfile;
}

export interface HealthCenter {
  id: string;
  codigo_renipress: string;
  nombre: string;
  red_salud: string;
  departamento: string;
  provincia: string;
  distrito: string;
  altitud_msnm: number;
  categoria: string;
  activo: boolean;
}

export interface PredictionRequest {
  paciente_id?: string | null;
  codigo_anonimo?: string | null;
  edad_meses: number;
  peso_kg: number;
  talla_cm: number;
  hemoglobina_madre: number;
  z_score_talla_edad: number;
  z_score_peso_edad: number;
  z_score_peso_talla: number;
  sexo: Sexo;
  centro_salud_id?: string | null;
  altitud_msnm: number;
  lactancia_tipo: LactanciaTipo;
  recibe_suplemento_hierro: boolean;
  adherencia_suplementacion: AdherenciaTipo;
  episodios_infeccion_recientes: boolean;
  observaciones_clinicas?: string | null;
  guardar_en_historial?: boolean;
}

export interface ZScoreEstimateResponse {
  z_score_talla_edad: number;
  z_score_peso_edad: number;
  z_score_peso_talla: number;
  estado_nutricional: string;
  nota_metodologica: string;
}

export interface FeatureImpactItem {
  feature: string;
  etiqueta: string;
  valor_ingresado: number;
  unidad: string;
  impacto_shap: number;
  direccion: 'AUMENTA_RIESGO' | 'REDUCE_RIESGO' | 'NEUTRO';
  interpretacion: string;
}

export interface ClinicalActionPlan {
  prioridad_clinica: string;
  resumen_ejecutivo: string;
  suplementacion_recomendada: string;
  acciones_inmediatas: string[];
  recomendaciones_nutricionales: string[];
  alimentos_clave_hierro: string[];
  frecuencia_seguimiento_dias: number;
  alertas_clinicas: string[];
}

export interface PredictionResponse {
  id?: string | null;
  paciente_id: string;
  codigo_anonimo: string;
  centro_salud_id?: string | null;
  centro_salud_nombre?: string | null;
  prediccion_anemia: boolean;
  probabilidad_riesgo: number;
  probabilidad_porcentaje: number;
  nivel_riesgo: NivelRiesgo;
  diagnostico_texto: string;
  semaforo_color: 'green' | 'amber' | 'orange' | 'red';
  estado_nutricional: string;
  diagnostico_talla_edad: string;
  diagnostico_peso_edad: string;
  diagnostico_peso_talla: string;
  estado_hb_materna: string;
  altitud_msnm: number;
  ajuste_hb_altitud_g_dl: number;
  punto_corte_hb_ajustado_nino: number;
  biomarcadores: Record<string, number>;
  factores_impacto: FeatureImpactItem[];
  plan_intervencion: ClinicalActionPlan;
  version_modelo: string;
  created_at: string;
}

export interface HistoryItem {
  id: string;
  paciente_id: string;
  codigo_anonimo: string;
  centro_salud_nombre?: string | null;
  edad_meses: number;
  sexo: string;
  peso_kg: number;
  talla_cm: number;
  hemoglobina_madre: number;
  z_score_talla_edad: number;
  z_score_peso_edad: number;
  z_score_peso_talla: number;
  altitud_msnm: number;
  recibe_suplemento_hierro: boolean;
  prediccion_anemia: boolean;
  probabilidad_riesgo: number;
  probabilidad_porcentaje: number;
  nivel_riesgo: NivelRiesgo;
  diagnostico_texto: string;
  estado_nutricional: string;
  factores_impacto: FeatureImpactItem[];
  plan_intervencion: ClinicalActionPlan;
  created_at: string;
}

export interface PaginatedHistory {
  total: number;
  page: number;
  page_size: number;
  items: HistoryItem[];
}

export interface LongitudinalPoint {
  tamizaje_id: string;
  fecha: string;
  edad_meses: number;
  peso_kg: number;
  talla_cm: number;
  hemoglobina_madre: number;
  z_score_talla_edad: number;
  z_score_peso_edad: number;
  z_score_peso_talla: number;
  probabilidad_porcentaje: number;
  nivel_riesgo: NivelRiesgo;
  recibe_suplemento_hierro: boolean;
}

export interface LongitudinalPatientResponse {
  paciente_id: string;
  codigo_anonimo: string;
  sexo: string;
  altitud_residencia_msnm: number;
  total_controles: number;
  variacion_riesgo_puntos: number;
  tendencia: 'MEJORANDO' | 'ESTABLE' | 'EMPEORANDO' | 'PRIMER_CONTROL';
  controles: LongitudinalPoint[];
}

export interface DashboardSummary {
  total_tamizajes: number;
  total_pacientes_unicos: number;
  casos_anemia_predichos: number;
  porcentaje_riesgo_detectado: number;
  probabilidad_promedio_porcentaje: number;
  cobertura_suplementacion_porcentaje: number;
  prevalencia_anemia_materna_porcentaje: number;
  distribucion_riesgo: Record<string, number>;
  estadisticas_por_edad: Array<{
    rango_edad: string;
    total_tamizajes: number;
    casos_riesgo_alto: number;
    porcentaje_riesgo: number;
    probabilidad_promedio: number;
  }>;
  estadisticas_por_centro: Array<{
    centro_nombre: string;
    departamento: string;
    altitud_msnm: number;
    total_tamizajes: number;
    porcentaje_riesgo_detectado: number;
  }>;
  alertas_prioritarias_recientes: Array<{
    tamizaje_id: string;
    paciente_id: string;
    codigo_anonimo: string;
    edad_meses: number;
    probabilidad_porcentaje: number;
    nivel_riesgo: NivelRiesgo;
    hemoglobina_madre: number;
    estado_nutricional: string;
    centro_salud_nombre: string;
    fecha: string;
  }>;
  motor_bd_activo: string;
  version_modelo: string;
}

export interface IronFoodItem {
  id: string;
  nombre: string;
  categoria: 'HIERRO_HEMINICO' | 'HIERRO_NO_HEMINICO' | 'FACILITADOR_VIT_C';
  hierro_mg_por_100g: number;
  porcion_sugerida: string;
  edad_minima_meses: number;
  biodisponibilidad: 'MUY_ALTA' | 'ALTA' | 'MEDIA';
  preparacion_recomendada: string;
}

export interface AgeNutritionStage {
  id: string;
  rango_etiqueta: string;
  edad_min_meses: number;
  edad_max_meses: number;
  consistencia_alimentos: string;
  cantidad_por_comida: string;
  frecuencia_diaria: string;
  hierro_diario_requerido_mg: number;
  esquema_suplementacion_preventiva: string;
  esquema_tratamiento_terapeutico: string;
  pautas_clave: string[];
  signos_alarma: string[];
}

export interface EducationModuleResponse {
  etapa_seleccionada: AgeNutritionStage;
  todas_las_etapas: AgeNutritionStage[];
  alimentos_ricos_hierro: IronFoodItem[];
  combinaciones_sinergicas: string[];
  inhibidores_absorcion_evitar: string[];
  calendario_tamizaje_hb: string[];
}

export interface AltitudeAdjustmentResponse {
  altitud_msnm: number;
  ajuste_hb_g_dl: number;
  corte_normal_nino_6_59m_g_dl: number;
  corte_normal_gestante_g_dl: number;
  corte_normal_mujer_lactante_g_dl: number;
  clasificacion_hipoxia: string;
  recomendacion_altitud: string;
}
