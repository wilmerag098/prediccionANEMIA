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
          <h1 class="page-title">Guía Amigable de Nutrición y Prevención para Familias</h1>
          <p class="page-subtitle">
            Descubre qué alimentos ricos en hierro, porciones y cuidados ayudan a tu niño o niña a crecer fuerte, activo y sin anemia en cada etapa.
          </p>
        </div>
      </header>

      @if (guide(); as g) {
        <!-- Selector Amigable por Etapa de Edad -->
        <section class="card stage-selector-card">
          <div class="section-caption">Elige la etapa de edad de tu niño o niña:</div>
          <div class="stage-pills">
            @for (st of g.todas_las_etapas; track st.id) {
              <button
                type="button"
                class="stage-pill"
                [class.active]="g.etapa_seleccionada.id === st.id"
                (click)="selectAge(st.edad_min_meses)"
              >
                <strong>{{ st.edad_min_meses }} a {{ st.edad_max_meses }} meses</strong>
              </button>
            }
          </div>

          <div class="stage-detail">
            <div class="stage-detail-head">
              <h2>{{ g.etapa_seleccionada.rango_etiqueta }}</h2>
              <span class="badge badge-BAJO">
                Meta diaria: {{ g.etapa_seleccionada.hierro_diario_requerido_mg }} mg de hierro
              </span>
            </div>

            <div class="stage-specs-grid">
              <div class="spec-box">
                <small>Textura de la Comidita</small>
                <strong>{{ g.etapa_seleccionada.consistencia_alimentos }}</strong>
              </div>
              <div class="spec-box">
                <small>Porción Recomendada</small>
                <strong>{{ g.etapa_seleccionada.cantidad_por_comida }}</strong>
              </div>
              <div class="spec-box">
                <small>Veces al Día</small>
                <strong>{{ g.etapa_seleccionada.frecuencia_diaria }}</strong>
              </div>
            </div>

            <div class="protocol-grid">
              <div class="protocol-card prev">
                <h4>Suplementación para Prevenir</h4>
                <p>{{ g.etapa_seleccionada.esquema_suplementacion_preventiva }}</p>
              </div>
              <div class="protocol-card ther">
                <h4>Tratamiento si ya tiene Anemia</h4>
                <p>{{ g.etapa_seleccionada.esquema_tratamiento_terapeutico }}</p>
              </div>
            </div>

            <div class="guidelines-columns">
              <div class="guide-box">
                <h4>Consejos Prácticos en Casa</h4>
                <ul>
                  @for (p of g.etapa_seleccionada.pautas_clave; track p) {
                    <li>{{ p }}</li>
                  }
                </ul>
              </div>
              <div class="guide-box">
                <h4>Señales para Acudir al Centro de Salud</h4>
                <ul>
                  @for (s of g.etapa_seleccionada.signos_alarma; track s) {
                    <li>{{ s }}</li>
                  }
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Catálogo Interactivo de Alimentos Ricos en Hierro -->
        <section class="card foods-section">
          <div class="card-header">
            <div>
              <h2 class="card-title">Súper Alimentos Ricos en Hierro</h2>
              <small class="unit-hint">Aporte de hierro por cada 100 gramos de alimento preparado</small>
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
                <option value="ALL">Todos los alimentos</option>
                <option value="HIERRO_HEMINICO">Origen Animal (Mejor absorción)</option>
                <option value="HIERRO_NO_HEMINICO">Menestras y Verduras</option>
                <option value="FACILITADOR_VIT_C">Frutas con Vitamina C</option>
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
                  <span>Porción ideal: <strong>{{ food.porcion_sugerida }}</strong></span>
                  <span>Desde los {{ food.edad_minima_meses }} meses · Absorción {{ food.biodisponibilidad.replace('_', ' ') }}</span>
                </div>
                <p class="food-prep">{{ food.preparacion_recomendada }}</p>
              </article>
            }
          </div>
        </section>

        <!-- Combinaciones y Calculadora de Altitud -->
        <section class="bottom-edu-grid">
          <article class="card">
            <h3 class="card-title">¿Cómo aprovechar mejor el hierro en las comidas?</h3>
            <div class="synergy-box good">
              <strong>Combinaciones que multiplican la absorción:</strong>
              <ul>
                @for (item of g.combinaciones_sinergicas; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            </div>
            <div class="synergy-box bad">
              <strong>Bebidas y hábitos que debemos evitar junto al almuerzo:</strong>
              <ul>
                @for (inh of g.inhibidores_absorcion_evitar; track inh) {
                  <li>{{ inh }}</li>
                }
              </ul>
            </div>
          </article>

          <article class="card">
            <h3 class="card-title">¿Vives en altura? Consulta el nivel saludable de Hemoglobina</h3>
            <p class="unit-hint">
              A mayor altitud sobre el nivel del mar, el cuerpo de tu niño necesita un poco más de hemoglobina para llevar oxígeno.
            </p>

            <div class="altitude-control">
              <label class="form-label" for="altRange">
                Altitud de tu ciudad o comunidad: <span class="mono">{{ selectedAltitude() }} msnm</span>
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
                  <small>Ajuste por Altura</small>
                  <strong class="mono">+{{ alt.ajuste_hb_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
                <div class="alt-stat highlight-stat">
                  <small>Mínimo Niño (6–59m)</small>
                  <strong class="mono text-sky">{{ alt.corte_normal_nino_6_59m_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
                <div class="alt-stat">
                  <small>Mínimo Mamá</small>
                  <strong class="mono">{{ alt.corte_normal_mujer_lactante_g_dl | number: '1.2-2' }} g/dL</strong>
                </div>
              </div>
              <div class="alert-banner alert-info" style="margin-top: 1rem; margin-bottom: 0;">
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
        margin-bottom: 1.5rem;
      }
      .section-caption {
        font-size: 0.85rem;
        font-weight: 700;
        color: #6B7280;
        margin-bottom: 0.75rem;
      }
      .stage-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 0.65rem;
        margin-bottom: 1.4rem;
      }
      .stage-pill {
        padding: 0.65rem 1.2rem;
        border-radius: 999px;
        border: 1.5px solid #E5E7EB;
        background: #FFFFFF;
        color: #374151;
        font-family: inherit;
        font-size: 0.9rem;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .stage-pill:hover {
        border-color: #38BDF8;
        background: #F0F9FF;
      }
      .stage-pill.active {
        background: #38BDF8;
        border-color: #38BDF8;
        color: #FFFFFF;
        box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3);
      }
      .stage-detail-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.85rem;
        margin-bottom: 1.15rem;
      }
      .stage-detail-head h2 {
        margin: 0;
        font-size: 1.25rem;
        color: #374151;
      }
      .stage-specs-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 1rem;
        margin-bottom: 1.15rem;
      }
      .spec-box {
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 14px;
        padding: 0.95rem 1.1rem;
      }
      .spec-box small {
        display: block;
        font-size: 0.77rem;
        font-weight: 600;
        color: #6B7280;
        margin-bottom: 0.25rem;
      }
      .spec-box strong {
        font-size: 0.92rem;
        color: #374151;
      }
      .protocol-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        margin-bottom: 1.15rem;
      }
      .protocol-card {
        border-radius: 14px;
        padding: 1rem 1.15rem;
        font-size: 0.88rem;
      }
      .protocol-card h4 {
        margin: 0 0 0.35rem;
        font-size: 0.9rem;
      }
      .protocol-card p {
        margin: 0;
      }
      .protocol-card.prev {
        background: #ECFDF5;
        border: 1px solid #A7F3D0;
        color: #065F46;
      }
      .protocol-card.ther {
        background: #FFF1F2;
        border: 1px solid #FECDD3;
        color: #9F1239;
      }
      .guidelines-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.15rem;
        font-size: 0.88rem;
      }
      .guide-box {
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 14px;
        padding: 1rem 1.15rem;
      }
      .guidelines-columns h4 {
        margin: 0 0 0.45rem;
        color: #374151;
      }
      .guidelines-columns ul {
        margin: 0;
        padding-left: 1.15rem;
        color: #6B7280;
      }
      .foods-section {
        margin-bottom: 1.5rem;
      }
      .food-filters {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .food-filters .form-control {
        width: auto;
        min-width: 230px;
      }
      .foods-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(275px, 1fr));
        gap: 1.1rem;
      }
      .food-card {
        border: 1px solid #E5E7EB;
        border-radius: 16px;
        padding: 1.15rem;
        background: #FFFFFF;
        box-shadow: 0 2px 10px rgba(55, 65, 81, 0.03);
        transition: transform 0.18s ease, border-color 0.18s ease;
      }
      .food-card:hover {
        transform: translateY(-2px);
        border-color: #38BDF8;
      }
      .food-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.6rem;
        margin-bottom: 0.55rem;
      }
      .fe-badge {
        background: #FFE4E6;
        color: #E11D48;
        border: 1px solid #FECDD3;
        font-size: 0.78rem;
        font-weight: 700;
        padding: 0.2rem 0.6rem;
        border-radius: 999px;
        white-space: nowrap;
      }
      .fe-bar-track {
        height: 8px;
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 999px;
        overflow: hidden;
        margin-bottom: 0.65rem;
      }
      .fe-bar-fill {
        height: 100%;
        background: linear-gradient(90deg, #34D399, #FB7185);
        border-radius: 999px;
      }
      .food-meta {
        display: flex;
        flex-direction: column;
        font-size: 0.8rem;
        color: #6B7280;
        gap: 0.2rem;
      }
      .food-prep {
        margin: 0.6rem 0 0;
        font-size: 0.84rem;
        color: #374151;
      }
      .bottom-edu-grid {
        display: grid;
        grid-template-columns: 1.1fr 1fr;
        gap: 1.4rem;
      }
      .synergy-box {
        border-radius: 14px;
        padding: 0.95rem 1.1rem;
        font-size: 0.86rem;
        margin-top: 0.95rem;
      }
      .synergy-box ul {
        margin: 0.4rem 0 0;
        padding-left: 1.15rem;
      }
      .synergy-box.good {
        background: #F0FDF4;
        border: 1px solid #BBF7D0;
        color: #166534;
      }
      .synergy-box.bad {
        background: #FFF1F2;
        border: 1px solid #FECDD3;
        color: #9F1239;
      }
      .altitude-control {
        margin: 1.15rem 0;
      }
      .altitude-control input[type='range'] {
        width: 100%;
        accent-color: #38BDF8;
        cursor: pointer;
      }
      .alt-results {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.75rem;
      }
      .alt-stat {
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 14px;
        padding: 0.85rem 0.7rem;
        text-align: center;
      }
      .highlight-stat {
        background: #F0F9FF;
        border-color: #BAE6FD;
      }
      .alt-stat small {
        display: block;
        font-size: 0.75rem;
        color: #6B7280;
        margin-bottom: 0.2rem;
      }
      .text-sky {
        color: #0284C7;
        font-size: 1.05rem;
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
