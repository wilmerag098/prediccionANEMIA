import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import {
  HealthCenter,
  PredictionRequest,
  PredictionResponse,
} from '../../core/models/clinical.models';
import { RiskGaugeComponent } from '../../shared/components/risk-gauge/risk-gauge.component';

function anonymousCodeValidator(control: AbstractControl): ValidationErrors | null {
  const val = String(control.value ?? '').trim();
  if (!val) return null;
  const regex = /^[A-Z0-9][A-Z0-9\-_]{3,31}$/i;
  return regex.test(val)
    ? null
    : {
        anonymousFormat:
          'Use solo código seudonimizado sin espacios (ej. PAC-8F3A29). Prohibido ingresar nombres reales.',
      };
}

@Component({
  selector: 'app-screening',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, RiskGaugeComponent],
  template: `
    <div class="screening-page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Formulario Clínico y Predicción XGBoost</h1>
          <p class="page-subtitle">
            Evaluación de los 7 biomarcadores pediátricos y maternos con validación fisiológica en tiempo real.
          </p>
        </div>

        <div class="preset-bar">
          <span class="unit-hint">Perfiles Clínicos Rápidos:</span>
          <button type="button" class="btn btn-outline btn-sm" (click)="applyPreset('high')">
            Lactante Alto Riesgo (9m)
          </button>
          <button type="button" class="btn btn-outline btn-sm" (click)="applyPreset('moderate')">
            Vigilancia Altitud (18m)
          </button>
          <button type="button" class="btn btn-outline btn-sm" (click)="applyPreset('low')">
            Control Eutrófico (42m)
          </button>
        </div>
      </header>

      <div class="screening-grid">
        <!-- Columna Izquierda: Formulario Clínico -->
        <section class="card form-panel">
          <form [formGroup]="clinicalForm" (ngSubmit)="submitPrediction()" novalidate>
            <div class="section-label">1. Identificación Anonimizada y Contexto Epidemiológico</div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="codigo_anonimo">
                  Código Paciente Anonimizado
                  <span class="unit-hint">Opcional (Autogenera UUID)</span>
                </label>
                <input
                  id="codigo_anonimo"
                  type="text"
                  class="form-control mono"
                  [class.invalid]="isInvalid('codigo_anonimo')"
                  formControlName="codigo_anonimo"
                  placeholder="Ej. PAC-PUNO0101"
                />
                @if (isInvalid('codigo_anonimo')) {
                  <span class="field-error">
                    Use código sin espacios ni nombres reales (ej. PAC-8F3A29).
                  </span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="sexo">Sexo Biológico</label>
                <select id="sexo" class="form-control" formControlName="sexo">
                  <option value="F">Femenino (F)</option>
                  <option value="M">Masculino (M)</option>
                </select>
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="centro_salud_id">Establecimiento de Salud</label>
                <select
                  id="centro_salud_id"
                  class="form-control"
                  formControlName="centro_salud_id"
                  (change)="onCenterChange()"
                >
                  <option value="">-- Atención General / Seleccionar --</option>
                  @for (c of centers(); track c.id) {
                    <option [value]="c.id">{{ c.nombre }} ({{ c.altitud_msnm }} msnm)</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="altitud_msnm">
                  Altitud de Residencia
                  <span class="unit-hint">0 – 5500 msnm</span>
                </label>
                <input
                  id="altitud_msnm"
                  type="number"
                  class="form-control"
                  [class.invalid]="isInvalid('altitud_msnm')"
                  formControlName="altitud_msnm"
                />
                @if (isInvalid('altitud_msnm')) {
                  <span class="field-error">La altitud debe estar entre 0 y 5500 msnm.</span>
                }
              </div>
            </div>

            <div class="section-divider"></div>
            <div class="section-header-inline">
              <div class="section-label">2. Los 7 Biomarcadores del Modelo XGBoost</div>
              <button
                type="button"
                class="btn btn-soft btn-sm"
                (click)="autoEstimateZScores()"
                [disabled]="estimatingZ()"
              >
                {{ estimatingZ() ? 'Calculando...' : 'Calcular Z-Scores OMS Sugeridos' }}
              </button>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="edad_meses">
                  1. Edad del Niño/a
                  <span class="unit-hint">1 – 60 meses</span>
                </label>
                <input
                  id="edad_meses"
                  type="number"
                  step="1"
                  class="form-control"
                  [class.invalid]="isInvalid('edad_meses')"
                  formControlName="edad_meses"
                />
                @if (isInvalid('edad_meses')) {
                  <span class="field-error">Ingrese una edad real entre 1 y 60 meses.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="hemoglobina_madre">
                  4. Hemoglobina Materna
                  <span class="unit-hint">4.0 – 20.0 g/dL</span>
                </label>
                <input
                  id="hemoglobina_madre"
                  type="number"
                  step="0.1"
                  class="form-control"
                  [class.invalid]="isInvalid('hemoglobina_madre')"
                  formControlName="hemoglobina_madre"
                />
                @if (isInvalid('hemoglobina_madre')) {
                  <span class="field-error">Hemoglobina materna válida: 4.0 a 20.0 g/dL.</span>
                }
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="peso_kg">
                  2. Peso Corporal
                  <span class="unit-hint">2.0 – 35.0 kg</span>
                </label>
                <input
                  id="peso_kg"
                  type="number"
                  step="0.1"
                  class="form-control"
                  [class.invalid]="isInvalid('peso_kg')"
                  formControlName="peso_kg"
                />
                @if (isInvalid('peso_kg')) {
                  <span class="field-error">Peso inválido: ingrese un valor positivo entre 2.0 y 35.0 kg.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="talla_cm">
                  3. Talla / Longitud
                  <span class="unit-hint">45.0 – 130.0 cm</span>
                </label>
                <input
                  id="talla_cm"
                  type="number"
                  step="0.1"
                  class="form-control"
                  [class.invalid]="isInvalid('talla_cm')"
                  formControlName="talla_cm"
                />
                @if (isInvalid('talla_cm')) {
                  <span class="field-error">Talla inválida: ingrese un valor entre 45.0 y 130.0 cm.</span>
                }
              </div>
            </div>

            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label" for="z_score_talla_edad">
                  5. Z-Score Talla/Edad
                  <span class="unit-hint">-6 a +6 DE</span>
                </label>
                <input
                  id="z_score_talla_edad"
                  type="number"
                  step="0.01"
                  class="form-control"
                  [class.invalid]="isInvalid('z_score_talla_edad')"
                  formControlName="z_score_talla_edad"
                />
                @if (isInvalid('z_score_talla_edad')) {
                  <span class="field-error">Rango OMS: -6.0 a +6.0 DE.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="z_score_peso_edad">
                  6. Z-Score Peso/Edad
                  <span class="unit-hint">-6 a +6 DE</span>
                </label>
                <input
                  id="z_score_peso_edad"
                  type="number"
                  step="0.01"
                  class="form-control"
                  [class.invalid]="isInvalid('z_score_peso_edad')"
                  formControlName="z_score_peso_edad"
                />
                @if (isInvalid('z_score_peso_edad')) {
                  <span class="field-error">Rango OMS: -6.0 a +6.0 DE.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="z_score_peso_talla">
                  7. Z-Score Peso/Talla
                  <span class="unit-hint">-6 a +6 DE</span>
                </label>
                <input
                  id="z_score_peso_talla"
                  type="number"
                  step="0.01"
                  class="form-control"
                  [class.invalid]="isInvalid('z_score_peso_talla')"
                  formControlName="z_score_peso_talla"
                />
                @if (isInvalid('z_score_peso_talla')) {
                  <span class="field-error">Rango OMS: -6.0 a +6.0 DE.</span>
                }
              </div>
            </div>

            @if (zScoreHint()) {
              <div class="alert-banner alert-info">{{ zScoreHint() }}</div>
            }

            <div class="section-divider"></div>
            <div class="section-label">3. Factores Preventivos y Clínicos Complementarios</div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="lactancia_tipo">Alimentación / Lactancia</label>
                <select id="lactancia_tipo" class="form-control" formControlName="lactancia_tipo">
                  <option value="COMPLEMENTARIA">Alimentación Complementaria + LM</option>
                  <option value="EXCLUSIVA">Lactancia Materna Exclusiva</option>
                  <option value="MIXTA">Lactancia Mixta</option>
                  <option value="FORMULA">Sucedáneo / Fórmula Infantil</option>
                  <option value="DESTETADO">Olla Familiar (Destetado)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="adherencia_suplementacion">Adherencia a Hierro</label>
                <select
                  id="adherencia_suplementacion"
                  class="form-control"
                  formControlName="adherencia_suplementacion"
                >
                  <option value="NO_APLICA">Sin suplementación activa</option>
                  <option value="ALTA">Alta (>= 80% de dosis cumplidas)</option>
                  <option value="MEDIA">Media (50% – 79%)</option>
                  <option value="BAJA">Baja (< 50% o interrumpida)</option>
                </select>
              </div>
            </div>

            <div class="checkbox-row">
              <label class="check-item">
                <input type="checkbox" formControlName="recibe_suplemento_hierro" />
                <span>Recibe actualmente suplemento de hierro / micronutrientes</span>
              </label>

              <label class="check-item">
                <input type="checkbox" formControlName="episodios_infeccion_recientes" />
                <span>Episodios recientes de diarrea (EDA) o infección respiratoria (15 días)</span>
              </label>
            </div>

            @if (apiError()) {
              <div class="alert-banner alert-error" role="alert">{{ apiError() }}</div>
            }

            <button
              type="submit"
              class="btn btn-primary submit-predict-btn"
              [disabled]="clinicalForm.invalid || submitting()"
            >
              {{ submitting() ? 'Ejecutando Modelo XGBoost...' : 'Ejecutar Predicción de Riesgo de Anemia' }}
            </button>
          </form>
        </section>

        <!-- Columna Derecha: Visualización de Resultados -->
        <section class="results-panel">
          @if (result(); as res) {
            <article class="card verdict-card" [ngClass]="'verdict-' + res.nivel_riesgo">
              <div class="verdict-top">
                <div>
                  <span class="mono patient-chip">Paciente: {{ res.codigo_anonimo }}</span>
                  <h2 class="verdict-title">{{ res.diagnostico_texto }}</h2>
                </div>
                <a
                  [routerLink]="['/educacion']"
                  [queryParams]="{ edad: res.biomarcadores['edad_meses'] }"
                  class="btn btn-soft btn-sm"
                >
                  Ver Guía Nutricional por Edad
                </a>
              </div>

              <app-risk-gauge
                [percentage]="res.probabilidad_porcentaje"
                [riskLevel]="res.nivel_riesgo"
              />

              <div class="diagnostic-chips">
                <div class="diag-chip">
                  <small>Estado Nutricional OMS</small>
                  <strong>{{ res.estado_nutricional }}</strong>
                </div>
                <div class="diag-chip">
                  <small>Reserva Materna</small>
                  <strong>{{ res.estado_hb_materna }}</strong>
                </div>
                <div class="diag-chip">
                  <small>Corte Hb Ajustado ({{ res.altitud_msnm }} msnm)</small>
                  <strong class="mono">
                    {{ res.punto_corte_hb_ajustado_nino | number: '1.2-2' }} g/dL
                    (+{{ res.ajuste_hb_altitud_g_dl }})
                  </strong>
                </div>
              </div>
            </article>

            <!-- Plan Preventivo y Correctivo -->
            <article class="card">
              <div class="card-header">
                <h3 class="card-title">Plan de Intervención Preventiva y Correctiva</h3>
                <span class="badge badge-MODERADO">
                  Control en {{ res.plan_intervencion.frecuencia_seguimiento_dias }} días
                </span>
              </div>

              <div class="priority-banner">{{ res.plan_intervencion.prioridad_clinica }}</div>
              <p class="plan-summary">{{ res.plan_intervencion.resumen_ejecutivo }}</p>

              @if (res.plan_intervencion.alertas_clinicas.length) {
                <div class="alerts-box">
                  <strong>Alertas Clínicas Detectadas:</strong>
                  <ul>
                    @for (alerta of res.plan_intervencion.alertas_clinicas; track alerta) {
                      <li>{{ alerta }}</li>
                    }
                  </ul>
                </div>
              }

              <div class="plan-columns">
                <div>
                  <h4>Acciones Clínicas Inmediatas</h4>
                  <ul>
                    @for (acc of res.plan_intervencion.acciones_inmediatas; track acc) {
                      <li>{{ acc }}</li>
                    }
                  </ul>
                </div>
                <div>
                  <h4>Alimentos Ricos en Hierro Recomendados</h4>
                  <ul>
                    @for (food of res.plan_intervencion.alimentos_clave_hierro; track food) {
                      <li>{{ food }}</li>
                    }
                  </ul>
                </div>
              </div>

              <div class="supp-box">
                <strong>Esquema de Suplementación Sugerido:</strong>
                <p>{{ res.plan_intervencion.suplementacion_recomendada }}</p>
              </div>
            </article>

            <!-- Explicabilidad Tree-SHAP -->
            <article class="card">
              <div class="card-header">
                <h3 class="card-title">Explicabilidad del Modelo (Impacto Biomarcadores Tree-SHAP)</h3>
                <span class="unit-hint">{{ res.version_modelo }}</span>
              </div>

              <div class="shap-list">
                @for (item of res.factores_impacto; track item.feature) {
                  <div class="shap-row">
                    <div class="shap-header">
                      <span>
                        <strong>{{ item.etiqueta }}:</strong>
                        <span class="mono">{{ item.valor_ingresado }} {{ item.unidad }}</span>
                      </span>
                      <span
                        class="shap-tag mono"
                        [class.shap-up]="item.direccion === 'AUMENTA_RIESGO'"
                        [class.shap-down]="item.direccion === 'REDUCE_RIESGO'"
                      >
                        {{ item.impacto_shap > 0 ? '+' : '' }}{{ item.impacto_shap | number: '1.3-3' }}
                      </span>
                    </div>
                    <small class="unit-hint">{{ item.interpretacion }}</small>
                  </div>
                }
              </div>
            </article>
          } @else {
            <article class="card empty-results">
              <div class="empty-icon">🩺</div>
              <h3>Listo para Evaluación Clínica</h3>
              <p>
                Complete los 7 biomarcadores del niño/a en el formulario o utilice uno de los
                perfiles clínicos rápidos superiores para visualizar el velocímetro de probabilidad
                XGBoost, el desglose Tree-SHAP y el plan nutricional personalizado.
              </p>
            </article>
          }
        </section>
      </div>
    </div>
  `,
  styles: [
    `
      .preset-bar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.45rem;
      }
      .screening-grid {
        display: grid;
        grid-template-columns: 1.05fr 1fr;
        gap: 1.35rem;
        align-items: start;
      }
      .section-label {
        font-size: 0.84rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #0f766e;
        margin-bottom: 0.75rem;
      }
      .section-header-inline {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-bottom: 0.75rem;
      }
      .section-header-inline .section-label {
        margin-bottom: 0;
      }
      .section-divider {
        height: 1px;
        background: #e2e8f0;
        margin: 1.15rem 0;
      }
      .form-row-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.85rem;
        margin-bottom: 0.85rem;
      }
      .form-row-3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.75rem;
        margin-bottom: 0.85rem;
      }
      .checkbox-row {
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
        margin: 0.85rem 0 1.1rem;
      }
      .check-item {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        font-size: 0.86rem;
        color: #334155;
        cursor: pointer;
      }
      .submit-predict-btn {
        width: 100%;
        padding: 0.82rem;
        font-size: 0.96rem;
      }
      .results-panel {
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
      }
      .verdict-card {
        border-top: 5px solid #059669;
      }
      .verdict-BAJO {
        border-top-color: #059669;
      }
      .verdict-MODERADO {
        border-top-color: #d97706;
      }
      .verdict-ALTO {
        border-top-color: #ea580c;
      }
      .verdict-MUY_ALTO {
        border-top-color: #dc2626;
      }
      .verdict-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.75rem;
      }
      .patient-chip {
        font-size: 0.76rem;
        background: #f1f5f9;
        padding: 0.2rem 0.55rem;
        border-radius: 6px;
        color: #334155;
      }
      .verdict-title {
        margin: 0.45rem 0 0.2rem;
        font-size: 1.1rem;
        font-weight: 800;
      }
      .diagnostic-chips {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.65rem;
        margin-top: 1rem;
      }
      .diag-chip {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.65rem 0.75rem;
      }
      .diag-chip small {
        display: block;
        font-size: 0.72rem;
        color: #64748b;
      }
      .diag-chip strong {
        font-size: 0.84rem;
        color: #0f172a;
      }
      .priority-banner {
        font-size: 0.8rem;
        font-weight: 800;
        color: #0f766e;
        letter-spacing: 0.03em;
        margin-bottom: 0.35rem;
      }
      .plan-summary {
        font-size: 0.88rem;
        color: #334155;
        margin: 0 0 0.9rem;
      }
      .alerts-box {
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: 10px;
        padding: 0.75rem 0.95rem;
        font-size: 0.84rem;
        color: #92400e;
        margin-bottom: 0.95rem;
      }
      .alerts-box ul,
      .plan-columns ul {
        margin: 0.35rem 0 0;
        padding-left: 1.15rem;
      }
      .plan-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        font-size: 0.85rem;
      }
      .plan-columns h4 {
        margin: 0;
        font-size: 0.84rem;
        color: #0f172a;
      }
      .supp-box {
        margin-top: 0.95rem;
        background: #f0fdfa;
        border: 1px solid #99f6e4;
        border-radius: 10px;
        padding: 0.75rem 0.95rem;
        font-size: 0.84rem;
      }
      .supp-box p {
        margin: 0.25rem 0 0;
        color: #115e59;
      }
      .shap-list {
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
      }
      .shap-row {
        padding: 0.6rem 0.75rem;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .shap-header {
        display: flex;
        justify-content: space-between;
        font-size: 0.85rem;
        margin-bottom: 0.15rem;
      }
      .shap-tag {
        font-size: 0.78rem;
        font-weight: 700;
        padding: 0.1rem 0.45rem;
        border-radius: 5px;
        background: #e2e8f0;
      }
      .shap-up {
        background: #fee2e2;
        color: #b91c1c;
      }
      .shap-down {
        background: #dcfce7;
        color: #15803d;
      }
      .empty-results {
        text-align: center;
        padding: 3.5rem 2rem;
        color: #475569;
      }
      .empty-icon {
        font-size: 2.8rem;
        margin-bottom: 0.5rem;
      }
      @media (max-width: 1024px) {
        .screening-grid,
        .plan-columns {
          grid-template-columns: 1fr;
        }
        .form-row-3 {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ScreeningComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ClinicalApiService);

  readonly centers = signal<HealthCenter[]>([]);
  readonly submitting = signal(false);
  readonly estimatingZ = signal(false);
  readonly apiError = signal<string | null>(null);
  readonly zScoreHint = signal<string | null>(null);
  readonly result = signal<PredictionResponse | null>(null);

  readonly clinicalForm = this.fb.group({
    codigo_anonimo: ['', [anonymousCodeValidator]],
    sexo: this.fb.nonNullable.control<'F' | 'M'>('F'),
    centro_salud_id: [''],
    altitud_msnm: this.fb.nonNullable.control(220, [
      Validators.required,
      Validators.min(0),
      Validators.max(5500),
    ]),
    edad_meses: this.fb.nonNullable.control(10, [
      Validators.required,
      Validators.min(1),
      Validators.max(60),
    ]),
    peso_kg: this.fb.nonNullable.control(8.1, [
      Validators.required,
      Validators.min(2.0),
      Validators.max(35.0),
    ]),
    talla_cm: this.fb.nonNullable.control(69.5, [
      Validators.required,
      Validators.min(45.0),
      Validators.max(130.0),
    ]),
    hemoglobina_madre: this.fb.nonNullable.control(10.4, [
      Validators.required,
      Validators.min(4.0),
      Validators.max(20.0),
    ]),
    z_score_talla_edad: this.fb.nonNullable.control(-1.8, [
      Validators.required,
      Validators.min(-6.0),
      Validators.max(6.0),
    ]),
    z_score_peso_edad: this.fb.nonNullable.control(-1.3, [
      Validators.required,
      Validators.min(-6.0),
      Validators.max(6.0),
    ]),
    z_score_peso_talla: this.fb.nonNullable.control(-0.4, [
      Validators.required,
      Validators.min(-6.0),
      Validators.max(6.0),
    ]),
    lactancia_tipo: this.fb.nonNullable.control<
      'EXCLUSIVA' | 'MIXTA' | 'COMPLEMENTARIA' | 'FORMULA' | 'DESTETADO'
    >('COMPLEMENTARIA'),
    recibe_suplemento_hierro: this.fb.nonNullable.control(false),
    adherencia_suplementacion: this.fb.nonNullable.control<
      'ALTA' | 'MEDIA' | 'BAJA' | 'NO_APLICA'
    >('NO_APLICA'),
    episodios_infeccion_recientes: this.fb.nonNullable.control(false),
  });

  ngOnInit(): void {
    this.api.getHealthCenters().subscribe({
      next: (list) => this.centers.set(list),
      error: () => this.centers.set([]),
    });
  }

  isInvalid(controlName: string): boolean {
    const ctrl = this.clinicalForm.get(controlName);
    return !!ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  onCenterChange(): void {
    const selectedId = this.clinicalForm.get('centro_salud_id')?.value;
    const found = this.centers().find((c) => c.id === selectedId);
    if (found) {
      this.clinicalForm.patchValue({ altitud_msnm: found.altitud_msnm });
    }
  }

  applyPreset(kind: 'high' | 'moderate' | 'low'): void {
    this.apiError.set(null);
    this.zScoreHint.set(null);
    if (kind === 'high') {
      this.clinicalForm.patchValue({
        edad_meses: 9,
        sexo: 'F',
        peso_kg: 7.4,
        talla_cm: 67.5,
        hemoglobina_madre: 9.5,
        z_score_talla_edad: -2.4,
        z_score_peso_edad: -1.9,
        z_score_peso_talla: -0.7,
        altitud_msnm: 3825,
        recibe_suplemento_hierro: false,
        adherencia_suplementacion: 'NO_APLICA',
        episodios_infeccion_recientes: true,
      });
    } else if (kind === 'moderate') {
      this.clinicalForm.patchValue({
        edad_meses: 18,
        sexo: 'M',
        peso_kg: 10.3,
        talla_cm: 79.2,
        hemoglobina_madre: 11.6,
        z_score_talla_edad: -1.3,
        z_score_peso_edad: -0.8,
        z_score_peso_talla: -0.2,
        altitud_msnm: 2761,
        recibe_suplemento_hierro: true,
        adherencia_suplementacion: 'MEDIA',
        episodios_infeccion_recientes: false,
      });
    } else {
      this.clinicalForm.patchValue({
        edad_meses: 42,
        sexo: 'F',
        peso_kg: 16.0,
        talla_cm: 100.2,
        hemoglobina_madre: 13.9,
        z_score_talla_edad: 0.3,
        z_score_peso_edad: 0.2,
        z_score_peso_talla: 0.1,
        altitud_msnm: 220,
        recibe_suplemento_hierro: true,
        adherencia_suplementacion: 'ALTA',
        episodios_infeccion_recientes: false,
      });
    }
  }

  autoEstimateZScores(): void {
    const raw = this.clinicalForm.getRawValue();
    if (raw.edad_meses < 1 || raw.peso_kg < 2 || raw.talla_cm < 45) {
      this.apiError.set('Ingrese edad, peso y talla válidos antes de estimar Z-Scores OMS.');
      return;
    }
    this.estimatingZ.set(true);
    this.apiError.set(null);
    this.api
      .estimateWhoZScores({
        edad_meses: Number(raw.edad_meses),
        sexo: raw.sexo,
        peso_kg: Number(raw.peso_kg),
        talla_cm: Number(raw.talla_cm),
      })
      .subscribe({
        next: (est) => {
          this.estimatingZ.set(false);
          this.clinicalForm.patchValue({
            z_score_talla_edad: est.z_score_talla_edad,
            z_score_peso_edad: est.z_score_peso_edad,
            z_score_peso_talla: est.z_score_peso_talla,
          });
          this.zScoreHint.set(
            `Z-Scores OMS actualizados (${est.estado_nutricional}): HAZ=${est.z_score_talla_edad}, WAZ=${est.z_score_peso_edad}, WHZ=${est.z_score_peso_talla}`
          );
        },
        error: (err) => {
          this.estimatingZ.set(false);
          this.apiError.set(err?.error?.message ?? 'No se pudo estimar los Z-Scores OMS.');
        },
      });
  }

  submitPrediction(): void {
    if (this.clinicalForm.invalid) {
      this.clinicalForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.apiError.set(null);
    const val = this.clinicalForm.getRawValue();

    const payload: PredictionRequest = {
      codigo_anonimo: val.codigo_anonimo?.trim() ? val.codigo_anonimo.trim().toUpperCase() : null,
      sexo: val.sexo,
      centro_salud_id: val.centro_salud_id || null,
      altitud_msnm: Number(val.altitud_msnm),
      edad_meses: Number(val.edad_meses),
      peso_kg: Number(val.peso_kg),
      talla_cm: Number(val.talla_cm),
      hemoglobina_madre: Number(val.hemoglobina_madre),
      z_score_talla_edad: Number(val.z_score_talla_edad),
      z_score_peso_edad: Number(val.z_score_peso_edad),
      z_score_peso_talla: Number(val.z_score_peso_talla),
      lactancia_tipo: val.lactancia_tipo,
      recibe_suplemento_hierro: val.recibe_suplemento_hierro,
      adherencia_suplementacion: val.adherencia_suplementacion,
      episodios_infeccion_recientes: val.episodios_infeccion_recientes,
      guardar_en_historial: true,
    };

    this.api.predictAnemia(payload).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.result.set(res);
      },
      error: (err) => {
        this.submitting.set(false);
        this.apiError.set(
          err?.error?.message ??
            'Ocurrió un error al validar o procesar la predicción clínica.'
        );
      },
    });
  }
}
