import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import {
  AltitudeAdjustmentResponse,
  DashboardSummary,
  EducationModuleResponse,
  HealthCenter,
  LongitudinalPatientResponse,
  PaginatedHistory,
  PredictionRequest,
  PredictionResponse,
  Sexo,
  ZScoreEstimateResponse,
} from '../models/clinical.models';

@Injectable({ providedIn: 'root' })
export class ClinicalApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private get base(): string {
    return this.auth.apiUrl;
  }

  getDashboardSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.base}/dashboard/summary`);
  }

  predictAnemia(payload: PredictionRequest): Observable<PredictionResponse> {
    return this.http.post<PredictionResponse>(`${this.base}/predict`, payload);
  }

  estimateWhoZScores(payload: {
    edad_meses: number;
    sexo: Sexo;
    peso_kg: number;
    talla_cm: number;
  }): Observable<ZScoreEstimateResponse> {
    return this.http.post<ZScoreEstimateResponse>(`${this.base}/predict/zscore-estimate`, payload);
  }

  getHistory(filters: {
    page?: number;
    page_size?: number;
    nivel_riesgo?: string;
    codigo_anonimo?: string;
    centro_salud_id?: string;
  }): Observable<PaginatedHistory> {
    let params = new HttpParams()
      .set('page', String(filters.page ?? 1))
      .set('page_size', String(filters.page_size ?? 12));

    if (filters.nivel_riesgo) {
      params = params.set('nivel_riesgo', filters.nivel_riesgo);
    }
    if (filters.codigo_anonimo) {
      params = params.set('codigo_anonimo', filters.codigo_anonimo);
    }
    if (filters.centro_salud_id) {
      params = params.set('centro_salud_id', filters.centro_salud_id);
    }

    return this.http.get<PaginatedHistory>(`${this.base}/history`, { params });
  }

  getPatientLongitudinal(patientIdentifier: string): Observable<LongitudinalPatientResponse> {
    return this.http.get<LongitudinalPatientResponse>(
      `${this.base}/history/patient/${encodeURIComponent(patientIdentifier)}`
    );
  }

  getEducationalGuide(edadMeses: number): Observable<EducationModuleResponse> {
    const params = new HttpParams().set('edad_meses', String(edadMeses));
    return this.http.get<EducationModuleResponse>(`${this.base}/education/guide`, { params });
  }

  getAltitudeAdjustment(altitudMsnm: number): Observable<AltitudeAdjustmentResponse> {
    const params = new HttpParams().set('altitud_msnm', String(altitudMsnm));
    return this.http.get<AltitudeAdjustmentResponse>(
      `${this.base}/education/altitude-adjustment`,
      { params }
    );
  }

  getHealthCenters(): Observable<HealthCenter[]> {
    return this.http.get<HealthCenter[]>(`${this.base}/health-centers`);
  }
}
