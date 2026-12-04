import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import { DashboardSummary } from '../../core/models/clinical.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="dashboard-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Dashboard Epidemiológico Principal</h1>
          <p class="page-subtitle">
            Vigilancia activa de tamizajes pediátricos, estratificación de riesgo XGBoost y alertas tempranas.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-outline" (click)="loadSummary()">
            Actualizar Métricas
          </button>
          <a routerLink="/tamizaje" class="btn btn-primary">
            + Nuevo Tamizaje Clínico
          </a>
        </div>
      </header>

      @if (loading()) {
        <div class="card loading-state">Cargando indicadores epidemiológicos en tiempo real...</div>
      } @else if (errorMsg()) {
        <div class="alert-banner alert-error">{{ errorMsg() }}</div>
      } @else {
        @if (summary(); as data) {
        <!-- KPI Cards -->
        <section class="kpi-grid">
          <article class="card kpi-card">
            <span class="kpi-label">Tamizajes Realizados</span>
            <div class="kpi-value mono">{{ data.total_tamizajes }}</div>
            <span class="kpi-foot">
              {{ data.total_pacientes_unicos }} pacientes únicos anonimizados (UUID)
            </span>
          </article>

          <article class="card kpi-card kpi-highlight-danger">
            <span class="kpi-label">% Riesgo de Anemia Detectado</span>
            <div class="kpi-value mono text-danger">
              {{ data.porcentaje_riesgo_detectado | number: '1.1-1' }}%
            </div>
            <span class="kpi-foot">
              {{ data.casos_anemia_predichos }} casos de prioridad clínica detectados
            </span>
          </article>

          <article class="card kpi-card">
            <span class="kpi-label">Probabilidad Promedio Cohorte</span>
            <div class="kpi-value mono">
              {{ data.probabilidad_promedio_porcentaje | number: '1.1-1' }}%
            </div>
            <span class="kpi-foot">Motor activo: {{ data.version_modelo }}</span>
          </article>

          <article class="card kpi-card">
            <span class="kpi-label">Anemia Materna Asociada</span>
            <div class="kpi-value mono text-amber">
              {{ data.prevalencia_anemia_materna_porcentaje | number: '1.1-1' }}%
            </div>
            <span class="kpi-foot">
              Cobertura actual de hierro: {{ data.cobertura_suplementacion_porcentaje | number: '1.0-1' }}%
            </span>
          </article>
        </section>

        <!-- Charts Grid -->
        <section class="charts-grid">
          <article class="card">
            <div class="card-header">
              <h2 class="card-title">Distribución por Nivel de Riesgo Clínico</h2>
              <span class="unit-hint">Estratificación XGBoost</span>
            </div>

            <div class="risk-bars">
              @for (tier of riskTiers; track tier.key) {
                <div class="risk-bar-row">
                  <div class="risk-bar-meta">
                    <span class="badge" [ngClass]="'badge-' + tier.key">{{ tier.label }}</span>
                    <span class="mono">
                      {{ data.distribucion_riesgo[tier.key] || 0 }} casos
                      ({{ tierPercent(data, tier.key) | number: '1.0-1' }}%)
                    </span>
                  </div>
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      [style.width.%]="tierPercent(data, tier.key)"
                      [style.background]="tier.color"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </article>

          <article class="card">
            <div class="card-header">
              <h2 class="card-title">Vulnerabilidad por Grupo Etario (Meses)</h2>
              <span class="unit-hint">Ventana crítica: 6–23m</span>
            </div>

            <div class="age-stats-list">
              @for (age of data.estadisticas_por_edad; track age.rango_edad) {
                <div class="age-stat-row">
                  <div class="age-stat-top">
                    <strong>{{ age.rango_edad }}</strong>
                    <span class="mono">
                      {{ age.casos_riesgo_alto }}/{{ age.total_tamizajes }} en riesgo
                      ({{ age.porcentaje_riesgo }}%)
                    </span>
                  </div>
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      [style.width.%]="age.probabilidad_promedio"
                      style="background: linear-gradient(90deg, #0f766e, #ea580c);"
                    ></div>
                  </div>
                  <small class="unit-hint">
                    Probabilidad media del grupo: {{ age.probabilidad_promedio }}%
                  </small>
                </div>
              }
            </div>
          </article>
        </section>

        <!-- Bottom Tables: Priority Alerts & Health Centers -->
        <section class="bottom-grid">
          <article class="card">
            <div class="card-header">
              <h2 class="card-title">Casos Prioritarios Recientes (Seguimiento Inmediato)</h2>
              <a routerLink="/historial" class="btn btn-soft btn-sm">Ver Historial Completo</a>
            </div>

            <div class="table-wrap">
              <table class="clinical-table">
                <thead>
                  <tr>
                    <th>Código Anónimo</th>
                    <th>Edad</th>
                    <th>Hb Madre</th>
                    <th>Probabilidad</th>
                    <th>Nivel</th>
                    <th>Establecimiento</th>
                  </tr>
                </thead>
                <tbody>
                  @for (alert of data.alertas_prioritarias_recientes; track alert.tamizaje_id) {
                    <tr>
                      <td class="mono"><strong>{{ alert.codigo_anonimo }}</strong></td>
                      <td>{{ alert.edad_meses }} m</td>
                      <td class="mono">{{ alert.hemoglobina_madre | number: '1.1-1' }} g/dL</td>
                      <td class="mono"><strong>{{ alert.probabilidad_porcentaje }}%</strong></td>
                      <td>
                        <span class="badge" [ngClass]="'badge-' + alert.nivel_riesgo">
                          {{ alert.nivel_riesgo.replace('_', ' ') }}
                        </span>
                      </td>
                      <td>{{ alert.centro_salud_nombre }}</td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6">Sin alertas de riesgo alto registradas aún.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </article>

          <article class="card">
            <div class="card-header">
              <h2 class="card-title">Vigilancia por Centro de Salud y Altitud</h2>
            </div>
            <div class="table-wrap">
              <table class="clinical-table">
                <thead>
                  <tr>
                    <th>Establecimiento (IPRESS)</th>
                    <th>Altitud</th>
                    <th>Tamizajes</th>
                    <th>% Riesgo</th>
                  </tr>
                </thead>
                <tbody>
                  @for (center of data.estadisticas_por_centro; track center.centro_nombre) {
                    <tr>
                      <td>
                        <strong>{{ center.centro_nombre }}</strong>
                        <div class="unit-hint">{{ center.departamento }}</div>
                      </td>
                      <td class="mono">{{ center.altitud_msnm }} msnm</td>
                      <td class="mono">{{ center.total_tamizajes }}</td>
                      <td class="mono">
                        <strong>{{ center.porcentaje_riesgo_detectado }}%</strong>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </article>
        </section>
        }
      }
    </div>
  `,
  styles: [
    `
      .header-actions {
        display: flex;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 1rem;
        margin-bottom: 1.25rem;
      }
      .kpi-card {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .kpi-highlight-danger {
        border-left: 4px solid #dc2626;
      }
      .kpi-label {
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
      }
      .kpi-value {
        font-size: 2rem;
        font-weight: 800;
        color: #0f172a;
      }
      .text-danger {
        color: #dc2626;
      }
      .text-amber {
        color: #d97706;
      }
      .kpi-foot {
        font-size: 0.78rem;
        color: #64748b;
      }
      .charts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
        gap: 1.25rem;
        margin-bottom: 1.25rem;
      }
      .risk-bars,
      .age-stats-list {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .risk-bar-meta,
      .age-stat-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.85rem;
        margin-bottom: 0.35rem;
      }
      .bar-track {
        width: 100%;
        height: 10px;
        background: #f1f5f9;
        border-radius: 999px;
        overflow: hidden;
      }
      .bar-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.5s ease;
      }
      .bottom-grid {
        display: grid;
        grid-template-columns: 1.45fr 1fr;
        gap: 1.25rem;
      }
      .loading-state {
        text-align: center;
        padding: 3rem;
        color: #475569;
      }
      @media (max-width: 1024px) {
        .bottom-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ClinicalApiService);

  readonly summary = signal<DashboardSummary | null>(null);
  readonly loading = signal(true);
  readonly errorMsg = signal<string | null>(null);

  readonly riskTiers = [
    { key: 'MUY_ALTO', label: 'Muy Alto (>=75%)', color: '#dc2626' },
    { key: 'ALTO', label: 'Alto (50–74%)', color: '#ea580c' },
    { key: 'MODERADO', label: 'Moderado (30–49%)', color: '#d97706' },
    { key: 'BAJO', label: 'Bajo (<30%)', color: '#059669' },
  ];

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.loading.set(true);
    this.errorMsg.set(null);
    this.api.getDashboardSummary().subscribe({
      next: (res) => {
        this.summary.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(
          err?.error?.message ?? 'No fue posible cargar las métricas del Dashboard.'
        );
      },
    });
  }

  tierPercent(data: DashboardSummary, key: string): number {
    if (!data.total_tamizajes) return 0;
    const count = data.distribucion_riesgo[key] ?? 0;
    return (count / data.total_tamizajes) * 100;
  }
}
