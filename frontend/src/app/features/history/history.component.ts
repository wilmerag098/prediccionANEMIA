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
          <h1 class="page-title">Seguimiento Infantil e Historial de Controles</h1>
          <p class="page-subtitle">
            Revisa el progreso de crecimiento y prevención de cada niño mediante su código protegido a lo largo del tiempo.
          </p>
        </div>
      </header>

      <!-- Barra de Búsqueda y Filtros -->
      <section class="card filter-bar">
        <div class="filter-inputs">
          <div class="form-group">
            <label class="form-label" for="searchCode">Código del Niño/a</label>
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
              <option value="BAJO">Riesgo Bajo</option>
              <option value="MODERADO">Riesgo Moderado</option>
              <option value="ALTO">Riesgo Alto</option>
              <option value="MUY_ALTO">Riesgo Muy Alto</option>
            </select>
          </div>
        </div>

        <div class="filter-actions">
          <button type="button" class="btn btn-primary" (click)="applyFilters()">
            Buscar Controles
          </button>
          <button type="button" class="btn btn-outline" (click)="resetFilters()">
            Limpiar
          </button>
        </div>
      </section>

      <!-- Tarjeta de Evolución Longitudinal -->
      @if (longitudinal(); as trackData) {
        <section class="card longitudinal-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">
                Progreso en el Tiempo — Código <span class="mono">{{ trackData.codigo_anonimo }}</span>
              </h2>
              <small class="unit-hint">
                Sexo: {{ trackData.sexo === 'F' ? 'Niña' : 'Niño' }} ·
                Altitud: {{ trackData.altitud_residencia_msnm }} msnm ·
                {{ trackData.total_controles }} controles registrados
              </small>
            </div>

            <div class="long-badges">
              <span class="badge" [ngClass]="trendBadgeClass(trackData.tendencia)">
                Evolución: {{ trackData.tendencia.replace('_', ' ') }}
                ({{ trackData.variacion_riesgo_puntos > 0 ? '+' : '' }}{{ trackData.variacion_riesgo_puntos }} pts)
              </span>
              <button type="button" class="btn btn-danger btn-sm" (click)="longitudinal.set(null)">
                Cerrar Vista
              </button>
            </div>
          </div>

          @if (trackData.controles.length > 1) {
            <div class="svg-chart-box">
              <svg viewBox="0 0 640 185" class="trend-svg">
                <line x1="48" y1="28" x2="610" y2="28" stroke="#FECACA" stroke-dasharray="5" />
                <line x1="48" y1="88" x2="610" y2="88" stroke="#FDE68A" stroke-dasharray="5" />
                <line x1="48" y1="148" x2="610" y2="148" stroke="#BBF7D0" stroke-dasharray="5" />
                <text x="8" y="32" class="axis-txt">80%</text>
                <text x="8" y="92" class="axis-txt">50%</text>
                <text x="8" y="152" class="axis-txt">20%</text>

                <polyline
                  fill="none"
                  stroke="#38BDF8"
                  stroke-width="4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  [attr.points]="buildPolylinePoints(trackData)"
                />

                @for (pt of chartCoordinates(trackData); track pt.label) {
                  <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="7" fill="#34D399" stroke="#FFFFFF" stroke-width="2.5" />
                  <text [attr.x]="pt.x" [attr.y]="pt.y - 12" text-anchor="middle" class="pt-txt">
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
                  <th>Fecha</th>
                  <th>Edad</th>
                  <th>Peso / Talla</th>
                  <th>Hb Mamá</th>
                  <th>Z Talla/Edad</th>
                  <th>Suplemento Hierro</th>
                  <th>Probabilidad</th>
                  <th>Estado</th>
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
                    <td>{{ ctrl.recibe_suplemento_hierro ? 'Sí recibe' : 'Pendiente' }}</td>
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

      <!-- Tabla Principal con Encabezados Celestes y Filas Alternadas Suaves -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Evaluaciones Registradas ({{ total() }})</h2>
          <span class="unit-hint">Página {{ page() }}</span>
        </div>

        @if (loading()) {
          <div class="empty-msg">Cargando historial de controles...</div>
        } @else {
          <div class="table-wrap">
            <table class="clinical-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Código Niño/a</th>
                  <th>Edad / Sexo</th>
                  <th>Peso / Talla</th>
                  <th>Hb Mamá</th>
                  <th>Crecimiento</th>
                  <th>Nivel de Riesgo</th>
                  <th>Progreso</th>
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
                        class="btn btn-secondary btn-sm"
                        (click)="openLongitudinal(item.paciente_id)"
                      >
                        Ver Evolución
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="empty-msg">
                      No se encontraron controles con los filtros seleccionados.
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
              Mostrando {{ items().length }} de {{ total() }} evaluaciones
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
        gap: 1.15rem;
        margin-bottom: 1.4rem;
      }
      .filter-inputs {
        display: flex;
        flex-wrap: wrap;
        gap: 1.15rem;
        flex: 1;
      }
      .filter-inputs .form-group {
        min-width: 225px;
      }
      .filter-actions {
        display: flex;
        gap: 0.6rem;
      }
      .longitudinal-card {
        margin-bottom: 1.4rem;
        border: 2px solid #38BDF8;
      }
      .long-badges {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.7rem;
      }
      .svg-chart-box {
        background: #F8FAFC;
        border: 1px solid #E5E7EB;
        border-radius: 14px;
        padding: 1rem;
        margin-bottom: 1.15rem;
      }
      .trend-svg {
        width: 100%;
        max-height: 195px;
      }
      .axis-txt {
        font-size: 10.5px;
        font-weight: 600;
        fill: #6B7280;
      }
      .pt-txt {
        font-size: 11px;
        font-weight: 700;
        fill: #374151;
      }
      .empty-msg {
        text-align: center;
        padding: 2.2rem;
        color: #6B7280;
      }
      .pagination-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 1.15rem;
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
    if (tendencia === 'EMPEORANDO') return 'badge-ALTO';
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
