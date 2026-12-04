import { render, screen, fireEvent } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ScreeningComponent } from './screening.component';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import { PredictionResponse } from '../../core/models/clinical.models';

describe('ScreeningComponent (Formulario Clínico 7 Biomarcadores)', () => {
  const mockPredictionResponse: PredictionResponse = {
    id: '99f412bc-11aa-45e0-9911-abcdef123456',
    paciente_id: '77e201aa-22bb-49f1-8811-123456abcdef',
    codigo_anonimo: 'PAC-TEST8899',
    prediccion_anemia: true,
    probabilidad_riesgo: 0.864,
    probabilidad_porcentaje: 86.4,
    nivel_riesgo: 'MUY_ALTO',
    diagnostico_texto: 'Riesgo Muy Alto de Anemia Infantil — Evaluación y Dosaje Inmediato',
    semaforo_color: 'red',
    estado_nutricional: 'Desnutrición Crónica',
    diagnostico_talla_edad: 'Talla Baja (< -2 DE)',
    diagnostico_peso_edad: 'Peso Adecuado',
    diagnostico_peso_talla: 'Peso Adecuado para la Talla',
    estado_hb_materna: 'Anemia Materna Moderada',
    altitud_msnm: 3825,
    ajuste_hb_altitud_g_dl: 3.1,
    punto_corte_hb_ajustado_nino: 14.1,
    biomarcadores: {
      edad_meses: 9,
      peso_kg: 7.4,
      talla_cm: 67.5,
      hemoglobina_madre: 9.5,
      z_score_talla_edad: -2.4,
      z_score_peso_edad: -1.9,
      z_score_peso_talla: -0.7,
    },
    factores_impacto: [
      {
        feature: 'hemoglobina_madre',
        etiqueta: 'Hemoglobina Materna',
        valor_ingresado: 9.5,
        unidad: 'g/dL',
        impacto_shap: 0.62,
        direccion: 'AUMENTA_RIESGO',
        interpretacion: 'Anemia materna moderada asociada a menores reservas.',
      },
    ],
    plan_intervencion: {
      prioridad_clinica: 'PRIORIDAD I — INTERVENCIÓN CLÍNICA INMEDIATA',
      resumen_ejecutivo: 'Probabilidad muy elevada.',
      suplementacion_recomendada: '3 mg Fe/kg/día por 6 meses.',
      acciones_inmediatas: ['Realizar dosaje inmediato de hemoglobina capilar.'],
      recomendaciones_nutricionales: ['2 cucharadas diarias de sangrecita.'],
      alimentos_clave_hierro: ['Sangrecita de pollo cocida (29.5 mg Fe/100g)'],
      frecuencia_seguimiento_dias: 15,
      alertas_clinicas: ['Hemoglobina materna baja detectada.'],
    },
    version_modelo: 'XGBoost-3.4.1',
    created_at: '2026-12-04T18:00:00Z',
  };

  const createMockApi = () => ({
    getHealthCenters: jest.fn().mockReturnValue(of([])),
    predictAnemia: jest.fn().mockReturnValue(of(mockPredictionResponse)),
    estimateWhoZScores: jest.fn().mockReturnValue(
      of({
        z_score_talla_edad: -1.5,
        z_score_peso_edad: -1.1,
        z_score_peso_talla: -0.2,
        estado_nutricional: 'Riesgo Nutricional Antropométrico',
        nota_metodologica: 'OMS',
      })
    ),
  });

  it('valida en tiempo real pesos negativos, edades irreales y nombres reales no anonimizados', async () => {
    const mockApi = createMockApi();
    await render(ScreeningComponent, {
      providers: [
        provideRouter([]),
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    const pesoInput = screen.getByLabelText(/2\. Peso Corporal/i);
    fireEvent.input(pesoInput, { target: { value: '-5' } });
    fireEvent.blur(pesoInput);

    expect(
      screen.getByText(/Peso inválido: ingrese un valor positivo entre 2\.0 y 35\.0 kg/i)
    ).toBeInTheDocument();

    const edadInput = screen.getByLabelText(/1\. Edad del Niño/i);
    fireEvent.input(edadInput, { target: { value: '120' } });
    fireEvent.blur(edadInput);

    expect(
      screen.getByText(/Ingrese una edad real entre 1 y 60 meses/i)
    ).toBeInTheDocument();

    const codeInput = screen.getByLabelText(/Código Paciente Anonimizado/i);
    fireEvent.input(codeInput, { target: { value: 'Juan Perez' } });
    fireEvent.blur(codeInput);

    expect(
      screen.getByText(/Use código sin espacios ni nombres reales/i)
    ).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', {
      name: /Ejecutar Predicción de Riesgo de Anemia/i,
    });
    expect(submitBtn).toBeDisabled();
  });

  it('ejecuta predicción con los 7 biomarcadores y renderiza velocímetro y plan clínico', async () => {
    const mockApi = createMockApi();
    await render(ScreeningComponent, {
      providers: [
        provideRouter([]),
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    const submitBtn = screen.getByRole('button', {
      name: /Ejecutar Predicción de Riesgo de Anemia/i,
    });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    expect(mockApi.predictAnemia).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('risk-gauge')).toBeInTheDocument();
    expect(screen.getByText('86.4%')).toBeInTheDocument();
    expect(
      screen.getByText(/PRIORIDAD I — INTERVENCIÓN CLÍNICA INMEDIATA/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sangrecita de pollo cocida/i)
    ).toBeInTheDocument();
  });
});
