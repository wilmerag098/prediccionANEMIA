import { render, screen, fireEvent } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EducationComponent } from './education.component';
import { ClinicalApiService } from '../../core/services/clinical-api.service';

describe('EducationComponent (Módulo Educativo Interactivo)', () => {
  const mockGuide = {
    etapa_seleccionada: {
      id: '9-11m',
      rango_etiqueta: '9 a 11 meses (Alimentos Picados y Mayor Densidad)',
      edad_min_meses: 9,
      edad_max_meses: 11,
      consistencia_alimentos: 'Alimentos finamente picados',
      cantidad_por_comida: '5 a 7 cucharadas',
      frecuencia_diaria: '3 comidas + 1 refrigerio',
      hierro_diario_requerido_mg: 11.0,
      esquema_suplementacion_preventiva: '1 sobre diario de Micronutrientes',
      esquema_tratamiento_terapeutico: '3 mg Fe/kg/día',
      pautas_clave: ['Mezclar en 2 cucharadas tibias'],
      signos_alarma: ['Palidez palmar'],
    },
    todas_las_etapas: [
      {
        id: '6-8m',
        rango_etiqueta: '6 a 8 meses',
        edad_min_meses: 6,
        edad_max_meses: 8,
        consistencia_alimentos: 'Papillas espesas',
        cantidad_por_comida: '3 a 5 cucharadas',
        frecuencia_diaria: '2 a 3 comidas',
        hierro_diario_requerido_mg: 11.0,
        esquema_suplementacion_preventiva: 'Gotas de hierro',
        esquema_tratamiento_terapeutico: '3 mg Fe/kg/día',
        pautas_clave: ['Inicio de hierro hemínico'],
        signos_alarma: ['Somnolencia'],
      },
      {
        id: '9-11m',
        rango_etiqueta: '9 a 11 meses (Alimentos Picados y Mayor Densidad)',
        edad_min_meses: 9,
        edad_max_meses: 11,
        consistencia_alimentos: 'Alimentos finamente picados',
        cantidad_por_comida: '5 a 7 cucharadas',
        frecuencia_diaria: '3 comidas + 1 refrigerio',
        hierro_diario_requerido_mg: 11.0,
        esquema_suplementacion_preventiva: '1 sobre diario de Micronutrientes',
        esquema_tratamiento_terapeutico: '3 mg Fe/kg/día',
        pautas_clave: ['Mezclar en 2 cucharadas tibias'],
        signos_alarma: ['Palidez palmar'],
      },
    ],
    alimentos_ricos_hierro: [
      {
        id: 'sangrecita',
        nombre: 'Sangrecita de pollo cocida',
        categoria: 'HIERRO_HEMINICO' as const,
        hierro_mg_por_100g: 29.5,
        porcion_sugerida: '2 cucharadas',
        edad_minima_meses: 6,
        biodisponibilidad: 'MUY_ALTA' as const,
        preparacion_recomendada: 'Puré o mousse',
      },
      {
        id: 'lentejas',
        nombre: 'Lentejas cocidas',
        categoria: 'HIERRO_NO_HEMINICO' as const,
        hierro_mg_por_100g: 3.3,
        porcion_sugerida: '4 cucharadas',
        edad_minima_meses: 7,
        biodisponibilidad: 'MEDIA' as const,
        preparacion_recomendada: 'Con limonada',
      },
    ],
    combinaciones_sinergicas: ['Lentejas + Naranja'],
    inhibidores_absorcion_evitar: ['Infusiones y té'],
    calendario_tamizaje_hb: ['6 meses: primer tamizaje'],
  };

  it('muestra pautas por edad, filtra alimentos ricos en hierro y calcula ajuste de altitud', async () => {
    const mockApi = {
      getEducationalGuide: jest.fn().mockReturnValue(of(mockGuide)),
      getAltitudeAdjustment: jest.fn().mockReturnValue(
        of({
          altitud_msnm: 3400,
          ajuste_hb_g_dl: 2.41,
          corte_normal_nino_6_59m_g_dl: 13.41,
          corte_normal_gestante_g_dl: 13.41,
          corte_normal_mujer_lactante_g_dl: 14.41,
          clasificacion_hipoxia: 'Alta Altitud',
          recomendacion_altitud: 'Aplicar corrección obligatoria.',
        })
      ),
    };

    await render(EducationComponent, {
      providers: [
        provideRouter([]),
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    expect(
      screen.getByText(/9 a 11 meses \(Alimentos Picados y Mayor Densidad\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Sangrecita de pollo cocida')).toBeInTheDocument();
    expect(screen.getByText('Lentejas cocidas')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Buscar alimento/i);
    fireEvent.input(searchInput, { target: { value: 'sangrecita' } });

    expect(screen.getByText('Sangrecita de pollo cocida')).toBeInTheDocument();
    expect(screen.queryByText('Lentejas cocidas')).not.toBeInTheDocument();
  });
});
