import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import {
  AltitudeAdjustmentResponse,
  EducationModuleResponse,
  IronFoodItem,
} from '../../core/models/clinical.models';

@Component({
  selector: 'app-education',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="education-page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Módulo Educativo y Prevención Nutricional</h1>
          <p class="page-subtitle">
            Pautas interactivas de alimentación rica en hierro hemínico, suplementación y corrección por altitud según la edad del niño.
          </p>
        </div>
      </header>

      @if (guide(); as g) {
        <!-- Selector Interactivo de Etapa Etaria -->
        <section class="card stage-selector-card">
          <div class="section-caption">Seleccione la Edad / Etapa de Desarrollo del Niño:</div>
          <div class="stage-pills">
            @for (st of g.todas_las_etapas; track st.id) {
              <button
                type="button"
                class="stage-pill"
                [class.active]="g.etapa_seleccionada.id === st.id"
                (click)="selectAge(st.edad_min_meses)"
              >
                <strong>{{ st.edad_min_meses }} – {{ st.edad_max_meses }} meses</strong>
              </button>
            }
          </div>

          <div class="stage-detail">
            <div class="stage-detail-head">
              <h2>{{ g.etapa_seleccionada.rango_etiqueta }}</h2>
              <span class="badge badge-BAJO">
                Requerimiento diario: {{ g.etapa_seleccionada.hierro_diario_requerido_mg }} mg Fe/día
              </span>
            </div>

            <div class="stage-specs-grid">
              <div class="spec-box">
                <small>Consistencia Recomendada</small>
                <strong>{{ g.etapa_seleccionada.consistencia_alimentos }}</strong>
              </div>
              <div class="spec-box">
                <small>Cantidad por Comida</small>
                <strong>{{ g.etapa_seleccionada.cantidad_por_comida }}</strong>
              </div>
              <div class="spec-box">
                <small>Frecuencia Diaria</small>
                <strong>{{ g.etapa_seleccionada.frecuencia_diaria }}</strong>
              </div>
            </div>

            <div class="protocol-grid">
              <div class="protocol-card prev">
                <h4>Suplementación Preventiva</h4>
                <p>{{ g.etapa_seleccionada.esquema_suplementacion_preventiva }}</p>
              </div>
              <div class="protocol-card ther">
                <h4>Esquema Terapéutico (si hay Anemia Confirmada)</h4>
                <p>{{ g.etapa_seleccionada.esquema_tratamiento_terapeutico }}</p>
              </div>
            </div>

            <div class="guidelines-columns">
              <div>
                <h4>Pautas Clave de Prevención</h4>
                <ul>
                  @for (p of g.etapa_seleccionada.pautas_clave; track p) {
                    <li>{{ p }}</li>
                  }
                </ul>
              </div>
              <div>
                <h4>Signos Clínicos de Alarma</h4>
                <ul>
                  @for (s of g.etapa_seleccionada.signos_alarma; track s) {
                    <li>{{ s }}</li>
                  }
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Explorador Interactivo de Alimentos Ricos en Hierro -->
        <section class="card foods-section">
          <div class="card-header">
            <div>
              <h2 class="card-title">Catálogo Interactivo de Alimentos Ricos en Hierro</h2>
              <small class="unit-hint">Contenido de hierro elemental (mg por cada 100 g de porción comestible)</small>
            </div>

            <div class="food-filters">
              <input
                type="text"
                class="form-control"
                placeholder="Buscar alimento (ej. sangrecita, lentejas)..."
                [ngModel]="foodQuery()"
                (ngModelChange)="foodQuery.set($event)"
              />
              <select
                class="form-control"
                [ngModel]="categoryFilter()"
                (ngModelChange)="categoryFilter.set($event)"
              >
                <option value="ALL">Todas las categorías</option>
                <option value="HIERRO_HEMINICO">Hierro Hemínico (Origen Animal)</option>
                <option value="HIERRO_NO_HEMINICO">Hierro No Hemínico (Vegetal)</option>
                <option value="FACILITADOR_VIT_C">Facilitadores Vitamina C</option>
              </select>
            </div>
          </div>

          <div class="foods-grid">
            @for (food of filteredFoods(); track food.id) {
              <article class="food-card">
                <div class="food-top">
                  <strong>{{ food.nombre }}</strong>
                  <span class="fe-badge mono">{{ food.hierro_mg_por_100g }} mg Fe</span>
                </div>
                <div class="fe-bar-track">
                  <div
                    class="fe-bar-fill"
                    [style.width.%]="(food.hierro_mg_por_100g / 30) * 100"
                  ></div>
                </div>
                <div class="food-meta">
                  <span>Porción: <strong>{{ food.porcion_sugerida }}</strong></span>
                  <span>Desde: {{ food.edad_minima_meses }}m · Absorción {{ food.biodisponibilidad.replace('_', ' ') }}</span>
                </div>
                <p class="food-prep">{{ food.preparacion_recomendada }}</p>
              </article>
            }
          </div>
        </section>

        <!-- Sinergias, Inhibidores y Calculadora de Altitud -->
        <section class="bottom-edu-grid">
          <article class="card">
            <h3 class="card-title">Combinaciones Sinérgicas vs. Inhibidores de Hierro</h3>
            <div class="synergy-box good">
              <strong>Potenciadores de Absorción (Sí combinar):</strong>
              <ul>
                @for (item of g.combinaciones_sinergicas; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            </div>
            <div class="synergy-box bad">
              <strong>Inhibidores a Evitar en Comidas Infantiles:</strong>
              <ul>
                @for (inh of g.inhibidores_absorcion_evitar; track inh) {
                  <li>{{ inh }}</li>
                }
              </ul>
            </div>
          </article>

          <article class="card">
            <h3 class="card-title">Calculadora OMS/MINSA de Ajuste de Hb por Altitud</h3>
            <p class="unit-hint">
              Deslice o ingrese la altitud de la localidad para conocer el punto de corte real de diagnóstico de anemia.
            </p>

            <div class="altitude-control">
              <label class="form-label" for="altRange">
                Altitud Localidad: <span class="mono">{{ selectedAltitude() }} msnm</span>
              </label>
              <input
                id="altRange"
                type="range"
                min="0"
                max="5000"
                step="50"
                [ngModel]="selectedAltitude()"
                (ngModelChange)="updateAltitude($event)"
              />
            </div>

            @if (altitudeInfo(); as alt) {
              <div class="alt-results">
                <div class="alt-stat">
                  <small>Factor de Corrección</small>
                  <strong class="mono">+{{ alt.ajuste_hb_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
                <div class="alt-stat">
                  <small>Corte Niño 6–59m</small>
                  <strong class="mono text-teal">{{ alt.corte_normal_nino_6_59m_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
                <div class="alt-stat">
                  <small>Corte Madre Lactante</small>
                  <strong class="mono">{{ alt.corte_normal_mujer_lactante_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
              </div>
              <div class="alert-banner alert-info" style="margin-top: 0.9rem; margin-bottom: 0;">
                <strong>{{ alt.clasificacion_hipoxia }}:</strong> {{ alt.recomendacion_altitud }}
              </div>
            }
          </article>
        </section>
      }
    </div>
  `,
  styles: [
    `
      .stage-selector-card {
        margin-bottom: 1.3rem;
      }
      .section-caption {
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 0.65rem;
      }
      .stage-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
        margin-bottom: 1.25rem;
      }
      .stage-pill {
        padding: 0.6rem 1.05rem;
        border-radius: 999px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .stage-pill.active {
        background: #0f766e;
        border-color: #0f766e;
        color: #ffffff;
        box-shadow: 0 3px 10px rgba(15, 118, 110, 0.25);
      }
      .stage-detail-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .stage-detail-head h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .stage-specs-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 0.85rem;
        margin-bottom: 1rem;
      }
      .spec-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.8rem 0.95rem;
      }
      .spec-box small {
        display: block;
        font-size: 0.75rem;
        color: #64748b;
        margin-bottom: 0.2rem;
      }
      .spec-box strong {
        font-size: 0.88rem;
      }
      .protocol-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.9rem;
        margin-bottom: 1rem;
      }
      .protocol-card {
        border-radius: 10px;
        padding: 0.85rem 1rem;
        font-size: 0.86rem;
      }
      .protocol-card h4 {
        margin: 0 0 0.3rem;
        font-size: 0.86rem;
      }
      .protocol-card p {
        margin: 0;
      }
      .protocol-card.prev {
        background: #f0fdfa;
        border: 1px solid #99f6e4;
        color: #115e59;
      }
      .protocol-card.ther {
        background: #fff7ed;
        border: 1px solid #fed7aa;
        color: #9a3412;
      }
      .guidelines-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        font-size: 0.86rem;
      }
      .guidelines-columns h4 {
        margin: 0 0 0.35rem;
      }
      .guidelines-columns ul {
        margin: 0;
        padding-left: 1.15rem;
      }
      .foods-section {
        margin-bottom: 1.3rem;
      }
      .food-filters {
        display: flex;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .food-filters .form-control {
        width: auto;
        min-width: 220px;
      }
      .foods-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
        gap: 0.95rem;
      }
      .food-card {
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 0.95rem;
        background: #ffffff;
      }
      .food-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.5rem;
        margin-bottom: 0.45rem;
      }
      .fe-badge {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
        font-size: 0.76rem;
        font-weight: 700;
        padding: 0.15rem 0.5rem;
        border-radius: 6px;
        white-space: nowrap;
      }
      .fe-bar-track {
        height: 7px;
        background: #f1f5f9;
        border-radius: 999px;
        overflow: hidden;
        margin-bottom: 0.55rem;
      }
      .fe-bar-fill {
        height: 100%;
        background: linear-gradient(90deg, #dc2626, #0f766e);
      }
      .food-meta {
        display: flex;
        flex-direction: column;
        font-size: 0.78rem;
        color: #475569;
        gap: 0.15rem;
      }
      .food-prep {
        margin: 0.5rem 0 0;
        font-size: 0.81rem;
        color: #334155;
      }
      .bottom-edu-grid {
        display: grid;
        grid-template-columns: 1.1fr 1fr;
        gap: 1.25rem;
      }
      .synergy-box {
        border-radius: 10px;
        padding: 0.8rem 0.95rem;
        font-size: 0.84rem;
        margin-top: 0.8rem;
      }
      .synergy-box ul {
        margin: 0.35rem 0 0;
        padding-left: 1.15rem;
      }
      .synergy-box.good {
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #065f46;
      }
      .synergy-box.bad {
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #991b1b;
      }
      .altitude-control {
        margin: 1rem 0;
      }
      .altitude-control input[type='range'] {
        width: 100%;
        accent-color: #0f766e;
      }
      .alt-results {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.65rem;
      }
      .alt-stat {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.7rem;
        text-align: center;
      }
      .alt-stat small {
        display: block;
        font-size: 0.73rem;
        color: #64748b;
      }
      .text-teal {
        color: #0f766e;
      }
      @media (max-width: 960px) {
        .protocol-grid,
        .guidelines-columns,
        .bottom-edu-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class EducationComponent implements OnInit {
  private readonly api = inject(ClinicalApiService);
  private readonly route = inject(ActivatedRoute);

  readonly guide = signal<EducationModuleResponse | null>(null);
  readonly foodQuery = signal('');
  readonly categoryFilter = signal('ALL');
  readonly selectedAltitude = signal(3400);
  readonly altitudeInfo = signal<AltitudeAdjustmentResponse | null>(null);

  readonly filteredFoods = computed<IronFoodItem[]>(() => {
    const data = this.guide();
    if (!data) return [];
    const q = this.foodQuery().trim().toLowerCase();
    const cat = this.categoryFilter();
    return data.alimentos_ricos_hierro.filter((item) => {
      const matchCat = cat === 'ALL' || item.categoria === cat;
      const matchQuery =
        !q ||
        item.nombre.toLowerCase().includes(q) ||
        item.preparacion_recomendada.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  });

  ngOnInit(): void {
    const paramAge = Number(this.route.snapshot.queryParamMap.get('edad') || 10);
    const initialAge = Number.isFinite(paramAge) && paramAge >= 1 && paramAge <= 60 ? paramAge : 10;
    this.selectAge(initialAge);
    this.updateAltitude(3400);
  }

  selectAge(edadMeses: number): void {
    this.api.getEducationalGuide(edadMeses).subscribe({
      next: (res) => this.guide.set(res),
    });
  }

  updateAltitude(msnm: number): void {
    const val = Number(msnm);
    this.selectedAltitude.set(val);
    this.api.getAltitudeAdjustment(val).subscribe({
      next: (res) => this.altitudeInfo.set(res),
    });
  }
}
