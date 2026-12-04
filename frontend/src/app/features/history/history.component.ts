import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import {
  HistoryItem,
  LongitudinalPatientResponse,
} from '../../core/models/clinical.models';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="history-page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Historial Clínico y Seguimiento Longitudinal</h1>
          <p class="page-subtitle">
            Trazabilidad anonimizada por UUID para evaluar evolución antropométrica y respuesta a la suplementación.
          </p>
        </div>
      </header>

      <!-- Filtros -->
      <section class="card filter-bar">
        <div class="filter-inputs">
          <div class="form-group">
            <label class="form-label" for="searchCode">Código Anonimizado</label>
            <input
              id="searchCode"
              type="text"
              class="form-control mono"
              [(ngModel)]="searchCode"
              placeholder="Ej. PAC-PUNO0101"
              (keyup.enter)="applyFilters()"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="riskFilter">Nivel de Riesgo</label>
            <select
              id="riskFilter"
              class="form-control"
              [(ngModel)]="riskFilter"
              (change)="applyFilters()"
            >
              <option value="">Todos los niveles</option>
              <option value="MUY_ALTO">Muy Alto</option>
              <option value="ALTO">Alto</option>
              <option value="MODERADO">Moderado</option>
              <option value="BAJO">Bajo</option>
            </select>
          </div>
        </div>

        <div class="filter-actions">
          <button type="button" class="btn btn-primary" (click)="applyFilters()">
            Filtrar Historial
          </button>
          <button type="button" class="btn btn-outline" (click)="resetFilters()">
            Limpiar
          </button>
        </div>
      </section>

      <!-- Panel Longitudinal (si se seleccionó un paciente) -->
      @if (longitudinal(); as trackData) {
        <section class="card longitudinal-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">
                Evolución Longitudinal — Paciente <span class="mono">{{ trackData.codigo_anonimo }}</span>
              </h2>
              <small class="unit-hint">
                UUID: {{ trackData.paciente_id }} | Sexo: {{ trackData.sexo }} |
                Altitud: {{ trackData.altitud_residencia_msnm }} msnm
              </small>
            </div>

            <div class="long-badges">
              <span class="badge" [ngClass]="trendBadgeClass(trackData.tendencia)">
                Tendencia: {{ trackData.tendencia.replace('_', ' ') }}
                ({{ trackData.variacion_riesgo_puntos > 0 ? '+' : '' }}{{ trackData.variacion_riesgo_puntos }} pts)
              </span>
              <button type="button" class="btn btn-outline btn-sm" (click)="longitudinal.set(null)">
                Cerrar Evolución
              </button>
            </div>
          </div>

          @if (trackData.controles.length > 1) {
            <div class="svg-chart-box">
              <svg viewBox="0 0 640 180" class="trend-svg">
                <line x1="45" y1="25" x2="610" y2="25" stroke="#fee2e2" stroke-dasharray="4" />
                <line x1="45" y1="85" x2="610" y2="85" stroke="#fef3c7" stroke-dasharray="4" />
                <line x1="45" y1="145" x2="610" y2="145" stroke="#dcfce7" stroke-dasharray="4" />
                <text x="8" y="29" class="axis-txt">80%</text>
                <text x="8" y="89" class="axis-txt">50%</text>
                <text x="8" y="149" class="axis-txt">20%</text>

                <polyline
                  fill="none"
                  stroke="#0f766e"
                  stroke-width="3.5"
                  [attr.points]="buildPolylinePoints(trackData)"
                />

                @for (pt of chartCoordinates(trackData); track pt.label) {
                  <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="6" fill="#0f172a" />
                  <text [attr.x]="pt.x" [attr.y]="pt.y - 11" text-anchor="middle" class="pt-txt">
                    {{ pt.prob }}% ({{ pt.age }}m)
                  </text>
                }
              </svg>
            </div>
          }

          <div class="table-wrap">
            <table class="clinical-table">
              <thead>
                <tr>
                  <th>Fecha Control</th>
                  <th>Edad</th>
                  <th>Peso / Talla</th>
                  <th>Hb Materna</th>
                  <th>Z Talla/Edad</th>
                  <th>Suplemento Fe</th>
                  <th>Probabilidad</th>
                  <th>Nivel</th>
                </tr>
              </thead>
              <tbody>
                @for (ctrl of trackData.controles; track ctrl.tamizaje_id) {
                  <tr>
                    <td>{{ ctrl.fecha | date: 'dd/MM/yyyy' }}</td>
                    <td>{{ ctrl.edad_meses }} meses</td>
                    <td class="mono">{{ ctrl.peso_kg }} kg / {{ ctrl.talla_cm }} cm</td>
                    <td class="mono">{{ ctrl.hemoglobina_madre }} g/dL</td>
                    <td class="mono">{{ ctrl.z_score_talla_edad }} DE</td>
                    <td>{{ ctrl.recibe_suplemento_hierro ? 'Sí recibe' : 'No' }}</td>
                    <td class="mono"><strong>{{ ctrl.probabilidad_porcentaje }}%</strong></td>
                    <td>
                      <span class="badge" [ngClass]="'badge-' + ctrl.nivel_riesgo">
                        {{ ctrl.nivel_riesgo.replace('_', ' ') }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- Tabla Principal Paginada -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Registros de Tamizajes ({{ total() }})</h2>
          <span class="unit-hint">Página {{ page() }}</span>
        </div>

        @if (loading()) {
          <div class="empty-msg">Consultando historial clínico...</div>
        } @else {
          <div class="table-wrap">
            <table class="clinical-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Paciente Anónimo</th>
                  <th>Edad / Sexo</th>
                  <th>Peso / Talla</th>
                  <th>Hb Madre</th>
                  <th>Estado Nutricional</th>
                  <th>Riesgo XGBoost</th>
                  <th>Seguimiento</th>
                </tr>
              </thead>
              <tbody>
                @for (item of items(); track item.id) {
                  <tr>
                    <td>{{ item.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
                    <td class="mono"><strong>{{ item.codigo_anonimo }}</strong></td>
                    <td>{{ item.edad_meses }}m ({{ item.sexo }})</td>
                    <td class="mono">{{ item.peso_kg }} kg / {{ item.talla_cm }} cm</td>
                    <td class="mono">{{ item.hemoglobina_madre }} g/dL</td>
                    <td>{{ item.estado_nutricional }}</td>
                    <td>
                      <span class="badge" [ngClass]="'badge-' + item.nivel_riesgo">
                        {{ item.probabilidad_porcentaje }}% · {{ item.nivel_riesgo.replace('_', ' ') }}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="btn btn-soft btn-sm"
                        (click)="openLongitudinal(item.paciente_id)"
                      >
                        Evolución Longitudinal
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="empty-msg">
                      No se encontraron tamizajes con los criterios seleccionados.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="pagination-bar">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              [disabled]="page() <= 1"
              (click)="changePage(page() - 1)"
            >
              Anterior
            </button>
            <span class="unit-hint">
              Mostrando {{ items().length }} de {{ total() }} registros
            </span>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              [disabled]="page() * pageSize >= total()"
              (click)="changePage(page() + 1)"
            >
              Siguiente
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .filter-bar {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        flex-wrap: wrap;
        gap: 1rem;
        margin-bottom: 1.25rem;
      }
      .filter-inputs {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        flex: 1;
      }
      .filter-inputs .form-group {
        min-width: 220px;
      }
      .filter-actions {
        display: flex;
        gap: 0.5rem;
      }
      .longitudinal-card {
        margin-bottom: 1.25rem;
        border: 2px solid #0f766e;
      }
      .long-badges {
        display: flex;
        align-items: center;
        gap: 0.65rem;
      }
      .svg-chart-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 0.85rem;
        margin-bottom: 1rem;
      }
      .trend-svg {
        width: 100%;
        max-height: 190px;
      }
      .axis-txt {
        font-size: 10px;
        fill: #64748b;
      }
      .pt-txt {
        font-size: 10.5px;
        font-weight: 700;
        fill: #0f172a;
      }
      .empty-msg {
        text-align: center;
        padding: 2rem;
        color: #64748b;
      }
      .pagination-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 1rem;
      }
    `,
  ],
})
export class HistoryComponent implements OnInit {
  private readonly api = inject(ClinicalApiService);

  readonly items = signal<HistoryItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly loading = signal(true);
  readonly longitudinal = signal<LongitudinalPatientResponse | null>(null);

  searchCode = '';
  riskFilter = '';

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.loading.set(true);
    this.api
      .getHistory({
        page: this.page(),
        page_size: this.pageSize,
        codigo_anonimo: this.searchCode.trim() || undefined,
        nivel_riesgo: this.riskFilter || undefined,
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
        },
      });
  }

  applyFilters(): void {
    this.page.set(1);
    this.loadHistory();
  }

  resetFilters(): void {
    this.searchCode = '';
    this.riskFilter = '';
    this.page.set(1);
    this.loadHistory();
  }

  changePage(nextPage: number): void {
    this.page.set(nextPage);
    this.loadHistory();
  }

  openLongitudinal(patientId: string): void {
    this.api.getPatientLongitudinal(patientId).subscribe({
      next: (res) => this.longitudinal.set(res),
    });
  }

  trendBadgeClass(tendencia: string): string {
    if (tendencia === 'MEJORANDO') return 'badge-BAJO';
    if (tendencia === 'EMPEORANDO') return 'badge-MUY_ALTO';
    return 'badge-MODERADO';
  }

  chartCoordinates(data: LongitudinalPatientResponse): Array<{
    x: number;
    y: number;
    prob: number;
    age: number;
    label: string;
  }> {
    const n = data.controles.length;
    if (!n) return [];
    const startX = 80;
    const endX = 575;
    const step = n > 1 ? (endX - startX) / (n - 1) : 0;

    return data.controles.map((ctrl, idx) => {
      const x = Math.round(startX + idx * step);
      const y = Math.round(160 - (ctrl.probabilidad_porcentaje / 100) * 135);
      return {
        x,
        y,
        prob: ctrl.probabilidad_porcentaje,
        age: ctrl.edad_meses,
        label: ctrl.tamizaje_id,
      };
    });
  }

  buildPolylinePoints(data: LongitudinalPatientResponse): string {
    return this.chartCoordinates(data)
      .map((pt) => `${pt.x},${pt.y}`)
      .join(' ');
  }
}
