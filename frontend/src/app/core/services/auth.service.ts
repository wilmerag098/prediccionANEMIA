import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { TokenResponse, UserProfile } from '../models/clinical.models';

const TOKEN_KEY = 'hemoguard_jwt_token';
const USER_KEY = 'hemoguard_user_profile';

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
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(TOKEN_KEY);
  }

  private loadStoredUser(): UserProfile | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${this.apiBase}/auth/login`, { email, password })
      .pipe(tap((res) => this.persistSession(res)));
  }

  register(payload: {
    email: string;
    password: string;
    rol: 'admin' | 'personal_salud' | 'usuario';
    especialidad: string;
    colegiatura_referencia?: string;
    centro_salud_id?: string | null;
  }): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${this.apiBase}/auth/register`, payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  logout(navigate = true): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    this.currentUser.set(null);
    if (navigate) {
      void this.router.navigate(['/login']);
    }
  }

  private persistSession(res: TokenResponse): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, res.access_token);
      localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    }
    this.currentUser.set(res.user);
  }
}
