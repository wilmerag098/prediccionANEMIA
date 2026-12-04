import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { NivelRiesgo } from '../../../core/models/clinical.models';

@Component({
  selector: 'app-risk-gauge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="gauge-wrapper" [attr.data-testid]="'risk-gauge'">
      <svg viewBox="0 0 260 155" class="gauge-svg" role="img" [attr.aria-label]="'Velocímetro de riesgo ' + percentage + '%'">
        <!-- Arco Verde: 0% - 30% -->
        <path
          d="M 25 130 A 105 105 0 0 1 68.3 45.1"
          fill="none"
          stroke="#10b981"
          stroke-width="20"
          stroke-linecap="round"
        />
        <!-- Arco Ámbar: 30% - 50% -->
        <path
          d="M 72.5 42.3 A 105 105 0 0 1 130 25"
          fill="none"
          stroke="#f59e0b"
          stroke-width="20"
        />
        <!-- Arco Naranja: 50% - 75% -->
        <path
          d="M 130 25 A 105 105 0 0 1 204.2 55.8"
          fill="none"
          stroke="#f97316"
          stroke-width="20"
        />
        <!-- Arco Rojo: 75% - 100% -->
        <path
          d="M 207.5 59.4 A 105 105 0 0 1 235 130"
          fill="none"
          stroke="#dc2626"
          stroke-width="20"
          stroke-linecap="round"
        />

        <!-- Marcas de escala -->
        <text x="16" y="148" class="scale-label">0%</text>
        <text x="58" y="34" class="scale-label">30%</text>
        <text x="121" y="16" class="scale-label">50%</text>
        <text x="205" y="46" class="scale-label">75%</text>
        <text x="223" y="148" class="scale-label">100%</text>

        <!-- Aguja animada -->
        <g
          class="needle-group"
          [style.transform]="'rotate(' + needleAngle + 'deg)'"
          style="transform-origin: 130px 130px;"
        >
          <polygon points="126,130 130,38 134,130" fill="#0f172a" />
          <circle cx="130" cy="130" r="10" fill="#0f172a" />
          <circle cx="130" cy="130" r="4.5" fill="#ffffff" />
        </g>
      </svg>

      <div class="gauge-readout">
        <div class="gauge-percent mono">{{ percentage | number: '1.1-1' }}%</div>
        <span class="badge" [ngClass]="'badge-' + riskLevel">
          RIESGO {{ formatRiskLabel(riskLevel) }}
        </span>
      </div>
    </div>
  `,
  styles: [
    `
      .gauge-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 0.4rem 0;
      }
      .gauge-svg {
        width: 100%;
        max-width: 280px;
        height: auto;
        overflow: visible;
      }
      .needle-group {
        transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .scale-label {
        font-size: 9.5px;
        font-weight: 700;
        fill: #64748b;
      }
      .gauge-readout {
        text-align: center;
        margin-top: -0.3rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.35rem;
      }
      .gauge-percent {
        font-size: 2.15rem;
        font-weight: 800;
        color: #0f172a;
        letter-spacing: -0.03em;
      }
    `,
  ],
})
export class RiskGaugeComponent {
  @Input() percentage = 0;
  @Input() riskLevel: NivelRiesgo = 'BAJO';

  get needleAngle(): number {
    const clamped = Math.max(0, Math.min(100, this.percentage));
    return -90 + (clamped / 100) * 180;
  }

  formatRiskLabel(level: NivelRiesgo): string {
    return level.replace('_', ' ');
  }
}
