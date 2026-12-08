import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { NivelRiesgo } from '../../../core/models/clinical.models';

@Component({
  selector: 'app-risk-gauge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="gauge-wrapper" [attr.data-testid]="'risk-gauge'">
      <svg
        viewBox="0 0 260 158"
        class="gauge-svg"
        role="img"
        [attr.aria-label]="'Velocímetro de riesgo ' + percentage + '%'"
      >
        <!-- Riesgo Bajo (#22C55E): 0% - 30% -->
        <path
          d="M 25 130 A 105 105 0 0 1 68.3 45.1"
          fill="none"
          stroke="#22C55E"
          stroke-width="20"
          stroke-linecap="round"
        />
        <!-- Riesgo Moderado (#F59E0B): 30% - 50% -->
        <path
          d="M 72.5 42.3 A 105 105 0 0 1 130 25"
          fill="none"
          stroke="#F59E0B"
          stroke-width="20"
        />
        <!-- Transición Preventiva Coral Suave (#FB7185): 50% - 75% -->
        <path
          d="M 130 25 A 105 105 0 0 1 204.2 55.8"
          fill="none"
          stroke="#FB7185"
          stroke-width="20"
        />
        <!-- Riesgo Alto (#EF4444): 75% - 100% -->
        <path
          d="M 207.5 59.4 A 105 105 0 0 1 235 130"
          fill="none"
          stroke="#EF4444"
          stroke-width="20"
          stroke-linecap="round"
        />

        <!-- Marcas amigables y legibles -->
        <text x="15" y="149" class="scale-label">0%</text>
        <text x="56" y="34" class="scale-label">30%</text>
        <text x="120" y="16" class="scale-label">50%</text>
        <text x="205" y="46" class="scale-label">75%</text>
        <text x="221" y="149" class="scale-label">100%</text>

        <!-- Aguja animada en tono Texto Principal (#374151) -->
        <g
          class="needle-group"
          [style.transform]="'rotate(' + needleAngle + 'deg)'"
          style="transform-origin: 130px 130px;"
        >
          <polygon points="126.5,130 130,38 133.5,130" fill="#374151" />
          <circle cx="130" cy="130" r="11" fill="#38BDF8" />
          <circle cx="130" cy="130" r="5" fill="#FFFFFF" />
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
        padding: 0.5rem 0;
      }
      .gauge-svg {
        width: 100%;
        max-width: 285px;
        height: auto;
        overflow: visible;
      }
      .needle-group {
        transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .scale-label {
        font-size: 10px;
        font-weight: 700;
        fill: #6B7280;
      }
      .gauge-readout {
        text-align: center;
        margin-top: -0.2rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.4rem;
      }
      .gauge-percent {
        font-size: 2.2rem;
        font-weight: 800;
        color: #374151;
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
