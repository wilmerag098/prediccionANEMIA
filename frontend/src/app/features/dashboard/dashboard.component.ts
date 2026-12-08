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
          <h1 class="page-title">Panel de Bienestar y Vigilancia Infantil</h1>
          <p class="page-subtitle">
            Resumen claro de evaluaciones preventivas, detección temprana de anemia y seguimiento oportuno para familias y personal médico.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-outline" (click)="loadSummary()">
            Actualizar Datos
          </button>
          <a routerLink="/tamizaje" class="btn btn-primary">
            + Nueva Evaluación Infantil
          </a>
        </div>
      </header>

      @if (loading()) {
        <div class="card loading-state">Cargando resumen de bienestar infantil...</div>
      } @else if (errorMsg()) {
        <div class="alert-banner alert-error">{{ errorMsg() }}</div>
      } @else {
        @if (summary(); as data) {
          <!-- Tarjetas Resumen (Cards blancas con sombras suaves) -->
          <section class="kpi-grid">
            <article class="card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Evaluaciones Realizadas</span>
                <span class="kpi-dot dot-sky"></span>
              </div>
              <div class="kpi-value mono">{{ data.total_tamizajes }}</div>
              <span class="kpi-foot">
                {{ data.total_pacientes_unicos }} niños registrados con código protegido
              </span>
            </article>

            <article class="card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">% Riesgo Detectado</span>
                <span class="kpi-dot dot-coral"></span>
              </div>
              <div class="kpi-value mono text-coral">
                {{ data.porcentaje_riesgo_detectado | number: '1.1-1' }}%
              </div>
              <span class="kpi-foot">
                {{ data.casos_anemia_predichos }} casos que requieren atención prioritaria
              </span>
            </article>

            <article class="card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Cobertura de Hierro</span>
                <span class="kpi-dot dot-mint"></span>
              </div>
              <div class="kpi-value mono text-mint">
                {{ data.cobertura_suplementacion_porcentaje | number: '1.0-1' }}%
              </div>
              <span class="kpi-foot">
                Probabilidad media del grupo: {{ data.probabilidad_promedio_porcentaje | number: '1.1-1' }}%
              </span>
            </article>

            <article class="card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Salud Materna Asociada</span>
                <span class="kpi-dot dot-amber"></span>
              </div>
              <div class="kpi-value mono text-amber">
                {{ data.prevalencia_anemia_materna_porcentaje | number: '1.1-1' }}%
              </div>
              <span class="kpi-foot">Madres con Hb menor a 12.0 g/dL</span>
            </article>
          </section>

          <!-- Gráficos de Distribución -->
          <section class="charts-grid">
            <article class="card">
              <div class="card-header">
                <h2 class="card-title">Niveles de Riesgo en Evaluaciones</h2>
                <span class="unit-hint">Modelo {{ data.version_modelo }}</span>
              </div>

              <div class="risk-bars">
                @for (tier of riskTiers; track tier.key) {
                  <div class="risk-bar-row">
                    <div class="risk-bar-meta">
                      <span class="badge" [ngClass]="'badge-' + tier.key">{{ tier.label }}</span>
                      <span class="mono count-text">
                        {{ data.distribucion_riesgo[tier.key] || 0 }} niños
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
                <h2 class="card-title">Prevención por Etapa de Crecimiento</h2>
                <span class="unit-hint">Etapa clave: 6 a 23 meses</span>
              </div>

              <div class="age-stats-list">
                @for (age of data.estadisticas_por_edad; track age.rango_edad) {
                  <div class="age-stat-row">
                    <div class="age-stat-top">
                      <strong>{{ age.rango_edad }}</strong>
                      <span class="mono count-text">
                        {{ age.casos_riesgo_alto }}/{{ age.total_tamizajes }} en alerta
                        ({{ age.porcentaje_riesgo }}%)
                      </span>
                    </div>
                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        [style.width.%]="age.probabilidad_promedio"
                        style="background: linear-gradient(90deg, #38BDF8, #34D399);"
                      ></div>
                    </div>
                    <small class="unit-hint">
                      Riesgo promedio estimado: {{ age.probabilidad_promedio }}%
                    </small>
                  </div>
                }
              </div>
            </article>
          </section>

          <!-- Tablas con Encabezados Celestes y Filas Alternadas Suaves -->
          <section class="bottom-grid">
            <article class="card">
              <div class="card-header">
                <h2 class="card-title">Niños con Atención Prioritaria Reciente</h2>
                <a routerLink="/historial" class="btn btn-secondary btn-sm">
                  Ver Seguimiento Completo
                </a>
              </div>

              <div class="table-wrap">
                <table class="clinical-table">
                  <thead>
                    <tr>
                      <th>Código Niño</th>
                      <th>Edad</th>
                      <th>Hb Materna</th>
                      <th>Probabilidad</th>
                      <th>Estado</th>
                      <th>Centro de Salud</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (alert of data.alertas_prioritarias_recientes; track alert.tamizaje_id) {
                      <tr>
                        <td class="mono"><strong>{{ alert.codigo_anonimo }}</strong></td>
                        <td>{{ alert.edad_meses }} meses</td>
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
                        <td colspan="6">¡Excelente! No hay alertas de riesgo alto pendientes.</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </article>

            <article class="card">
              <div class="card-header">
                <h2 class="card-title">Resumen por Centro de Salud</h2>
              </div>
              <div class="table-wrap">
                <table class="clinical-table">
                  <thead>
                    <tr>
                      <th>Centro de Salud</th>
                      <th>Altitud</th>
                      <th>Niños</th>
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
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
        gap: 1.25rem;
        margin-bottom: 1.5rem;
      }
      .kpi-card {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
      }
      .kpi-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .kpi-dot {
        width: 12px;
        height: 12px;
        border-radius: 50%;
      }
      .dot-sky {
        background-color: #38BDF8;
      }
      .dot-mint {
        background-color: #34D399;
      }
      .dot-coral {
        background-color: #FB7185;
      }
      .dot-amber {
        background-color: #F59E0B;
      }
      .kpi-label {
        font-size: 0.82rem;
        font-weight: 700;
        color: #6B7280;
      }
      .kpi-value {
        font-size: 2.1rem;
        font-weight: 800;
        color: #374151;
      }
      .text-coral {
        color: #EF4444;
      }
      .text-mint {
        color: #10B981;
      }
      .text-amber {
        color: #F59E0B;
      }
      .kpi-foot {
        font-size: 0.81rem;
        color: #6B7280;
      }
      .charts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
        gap: 1.4rem;
        margin-bottom: 1.5rem;
      }
      .risk-bars,
      .age-stats-list {
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
      }
      .risk-bar-meta,
      .age-stat-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.88rem;
        margin-bottom: 0.42rem;
      }
      .count-text {
        color: #6B7280;
        font-weight: 600;
      }
      .bar-track {
        width: 100%;
        height: 11px;
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 999px;
        overflow: hidden;
      }
      .bar-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.55s ease;
      }
      .bottom-grid {
        display: grid;
        grid-template-columns: 1.45fr 1fr;
        gap: 1.4rem;
      }
      .loading-state {
        text-align: center;
        padding: 3.2rem;
        color: #6B7280;
      }
      @media (max-width: 1080px) {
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
    { key: 'BAJO', label: 'Riesgo Bajo (<30%)', color: '#22C55E' },
    { key: 'MODERADO', label: 'Riesgo Moderado (30–49%)', color: '#F59E0B' },
    { key: 'ALTO', label: 'Riesgo Alto (50–74%)', color: '#FB7185' },
    { key: 'MUY_ALTO', label: 'Riesgo Muy Alto (>=75%)', color: '#EF4444' },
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
          err?.error?.message ?? 'No fue posible cargar el resumen en este momento.'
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
