import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import {
  AvailabilityResponse,
  ForgotPasswordResponse,
  TokenResponse,
  UserProfile,
} from '../models/clinical.models';

const TOKEN_KEY = 'predisalud_jwt_token';
const USER_KEY = 'predisalud_user_profile';
const LEGACY_TOKEN_KEY = 'hemoguard_jwt_token';
const LEGACY_USER_KEY = 'hemoguard_user_profile';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBase = this.resolveApiBase();

  readonly currentUser = signal<UserProfile | null>(this.loadStoredUser());
  readonly isAuthenticated = computed(() => !!this.currentUser() && !!this.getToken());

  private resolveApiBase(): string {
    if (typeof window !== 'undefined' && window.location.port === '4200') {
      return '/api';
    }
    return 'http://localhost:8000/api';
  }

  get apiUrl(): string {
    return this.apiBase;
  }

  getToken(): string | null {
    if (typeof localStorage !== 'undefined') {
      const persistent =
        localStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(LEGACY_TOKEN_KEY);
      if (persistent) return persistent;
    }
    if (typeof sessionStorage !== 'undefined') {
      return (
        sessionStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(LEGACY_TOKEN_KEY)
      );
    }
    return null;
  }

  private loadStoredUser(): UserProfile | null {
    let raw: string | null = null;
    if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(USER_KEY) ?? localStorage.getItem(LEGACY_USER_KEY);
    }
    if (!raw && typeof sessionStorage !== 'undefined') {
      raw =
        sessionStorage.getItem(USER_KEY) ?? sessionStorage.getItem(LEGACY_USER_KEY);
    }
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  login(
    identifier: string,
    password: string,
    rememberSession = true
  ): Observable<TokenResponse> {
    const cleaned = identifier.trim();
    return this.http
      .post<TokenResponse>(`${this.apiBase}/auth/login`, {
        email: cleaned,
        identifier: cleaned,
        password,
      })
      .pipe(tap((res) => this.persistSession(res, rememberSession)));
  }

  register(payload: {
    email: string;
    username?: string | null;
    username_auto?: boolean;
    nombre_completo?: string | null;
    password: string;
    rol: 'admin' | 'personal_salud' | 'usuario';
    especialidad: string;
    colegiatura_referencia?: string | null;
    centro_salud_id?: string | null;
  }): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${this.apiBase}/auth/register`, payload)
      .pipe(tap((res) => this.persistSession(res, true)));
  }

  checkAvailability(query: {
    email?: string;
    username?: string;
  }): Observable<AvailabilityResponse> {
    let params = new HttpParams();
    if (query.email) params = params.set('email', query.email.trim());
    if (query.username) params = params.set('username', query.username.trim());
    return this.http.get<AvailabilityResponse>(
      `${this.apiBase}/auth/check-availability`,
      { params }
    );
  }

  requestPasswordRecovery(identifier: string): Observable<ForgotPasswordResponse> {
    return this.http.post<ForgotPasswordResponse>(
      `${this.apiBase}/auth/forgot-password`,
      { identifier: identifier.trim() }
    );
  }

  logout(navigate = true): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(LEGACY_TOKEN_KEY);
      sessionStorage.removeItem(LEGACY_USER_KEY);
    }
    this.currentUser.set(null);
    if (navigate) {
      void this.router.navigate(['/login']);
    }
  }

  private persistSession(res: TokenResponse, remember = true): void {
    if (typeof localStorage !== 'undefined' && typeof sessionStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
      sessionStorage.removeItem(LEGACY_TOKEN_KEY);
      sessionStorage.removeItem(LEGACY_USER_KEY);

      if (remember) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        localStorage.setItem(TOKEN_KEY, res.access_token);
        localStorage.setItem(USER_KEY, JSON.stringify(res.user));
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        sessionStorage.setItem(TOKEN_KEY, res.access_token);
        sessionStorage.setItem(USER_KEY, JSON.stringify(res.user));
      }
    }
    this.currentUser.set(res.user);
  }
}
