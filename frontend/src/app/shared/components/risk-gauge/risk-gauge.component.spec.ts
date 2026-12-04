import { render, screen } from '@testing-library/angular';
import { RiskGaugeComponent } from './risk-gauge.component';

describe('RiskGaugeComponent', () => {
  it('renderiza la probabilidad exacta y etiqueta de riesgo MUY ALTO', async () => {
    const { fixture } = await render(RiskGaugeComponent, {
      componentInputs: {
        percentage: 88.6,
        riskLevel: 'MUY_ALTO',
      },
    });

    expect(screen.getByText('88.6%')).toBeInTheDocument();
    expect(screen.getByText(/RIESGO MUY ALTO/i)).toBeInTheDocument();
    expect(fixture.componentInstance.needleAngle).toBeCloseTo(69.48, 1);
  });

  it('limita el ángulo de la aguja entre -90 y +90 grados', async () => {
    const { fixture } = await render(RiskGaugeComponent, {
      componentInputs: {
        percentage: 0,
        riskLevel: 'BAJO',
      },
    });
    expect(fixture.componentInstance.needleAngle).toBe(-90);
  });
});
