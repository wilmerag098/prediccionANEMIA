import { render, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { ClinicalApiService } from '../../core/services/clinical-api.service';

describe('DashboardComponent (Dashboard Epidemiológico Principal)', () => {
  it('renderiza métricas de tamizajes, porcentaje de riesgo y alertas prioritarias', async () => {
    const mockApi = {
      getDashboardSummary: jest.fn().mockReturnValue(
        of({
          total_tamizajes: 24,
          total_pacientes_unicos: 15,
          casos_anemia_predichos: 9,
          porcentaje_riesgo_detectado: 37.5,
          probabilidad_promedio_porcentaje: 44.2,
          cobertura_suplementacion_porcentaje: 66.7,
          prevalencia_anemia_materna_porcentaje: 29.2,
          distribucion_riesgo: { BAJO: 8, MODERADO: 7, ALTO: 5, MUY_ALTO: 4 },
          estadisticas_por_edad: [
            {
              rango_edad: '6–11 meses',
              total_tamizajes: 8,
              casos_riesgo_alto: 5,
              porcentaje_riesgo: 62.5,
              probabilidad_promedio: 68.4,
            },
          ],
          estadisticas_por_centro: [
            {
              centro_nombre: 'C.S. Santa Adriana - Juliaca',
              departamento: 'Puno',
              altitud_msnm: 3825,
              total_tamizajes: 10,
              porcentaje_riesgo_detectado: 50.0,
            },
          ],
          alertas_prioritarias_recientes: [
            {
              tamizaje_id: 'id-1',
              paciente_id: 'pac-1',
              codigo_anonimo: 'PAC-PUNO0101',
              edad_meses: 8,
              probabilidad_porcentaje: 88.6,
              nivel_riesgo: 'MUY_ALTO' as const,
              hemoglobina_madre: 9.8,
              estado_nutricional: 'Desnutrición Crónica',
              centro_salud_nombre: 'C.S. Santa Adriana - Juliaca',
              fecha: '2026-12-04T10:00:00Z',
            },
          ],
          motor_bd_activo: 'postgresql',
          version_modelo: 'XGBoost-3.4.1',
        })
      ),
    };

    await render(DashboardComponent, {
      providers: [
        provideRouter([]),
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('37.5%')).toBeInTheDocument();
    expect(screen.getByText('PAC-PUNO0101')).toBeInTheDocument();
  });
});
