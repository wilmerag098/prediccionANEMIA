import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (isLoginRoute()) {
      <router-outlet />
    } @else {
      <div class="app-shell">
        <aside class="sidebar">
          <div class="sidebar-brand">
            <div class="logo-dot">+</div>
            <div>
              <strong>HemoGuard</strong>
              <small>Anemia Infantil ML</small>
            </div>
          </div>

          <nav class="sidebar-nav">
            @if (auth.isAuthenticated()) {
              <a routerLink="/dashboard" routerLinkActive="active" class="nav-link">
                <span>📊</span> Dashboard Principal
              </a>
              <a routerLink="/tamizaje" routerLinkActive="active" class="nav-link">
                <span>🩺</span> Formulario Clínico ML
              </a>
              <a routerLink="/historial" routerLinkActive="active" class="nav-link">
                <span>📈</span> Historial Longitudinal
              </a>
            }
            <a routerLink="/educacion" routerLinkActive="active" class="nav-link">
              <span>🥗</span> Módulo Educativo
            </a>
          </nav>

          <div class="sidebar-footer">
            @if (auth.currentUser(); as user) {
              <div class="user-card">
                <strong class="user-email">{{ user.email }}</strong>
                <small>{{ user.especialidad }} ({{ user.rol }})</small>
                @if (user.centro_salud_nombre) {
                  <small class="center-tag">{{ user.centro_salud_nombre }}</small>
                }
                <button
                  type="button"
                  class="btn btn-outline btn-sm logout-btn"
                  (click)="auth.logout()"
                >
                  Cerrar Sesión Segura
                </button>
              </div>
            } @else {
              <a routerLink="/login" class="btn btn-primary full-w">Iniciar Sesión JWT</a>
            }
          </div>
        </aside>

        <main class="main-viewport">
          <router-outlet />
        </main>
      </div>
    }
  `,
  styles: [
    `
      .app-shell {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 265px 1fr;
      }
      .sidebar {
        background: #0f172a;
        color: #f8fafc;
        padding: 1.5rem 1.15rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: sticky;
        top: 0;
        height: 100vh;
      }
      .sidebar-brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0 0.4rem 1.4rem;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      }
      .logo-dot {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        background: linear-gradient(135deg, #0f766e, #e11d48);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: 1.3rem;
      }
      .sidebar-brand strong {
        display: block;
        font-size: 1.05rem;
      }
      .sidebar-brand small {
        color: #94a3b8;
        font-size: 0.76rem;
      }
      .sidebar-nav {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        margin-top: 1.25rem;
        flex: 1;
      }
      .nav-link {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.72rem 0.9rem;
        border-radius: 10px;
        color: #cbd5e1;
        text-decoration: none;
        font-size: 0.9rem;
        font-weight: 600;
        transition: all 0.16s ease;
      }
      .nav-link:hover {
        background: #1e293b;
        color: #ffffff;
      }
      .nav-link.active {
        background: #0f766e;
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(15, 118, 110, 0.35);
      }
      .sidebar-footer {
        padding-top: 1rem;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
      }
      .user-card {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        background: rgba(30, 41, 59, 0.7);
        border-radius: 12px;
        padding: 0.85rem;
      }
      .user-email {
        font-size: 0.8rem;
        word-break: break-all;
      }
      .user-card small {
        font-size: 0.73rem;
        color: #94a3b8;
      }
      .center-tag {
        color: #5eead4 !important;
      }
      .logout-btn {
        margin-top: 0.55rem;
        width: 100%;
        background: transparent;
        color: #f8fafc;
        border-color: rgba(148, 163, 184, 0.35);
      }
      .logout-btn:hover {
        background: rgba(239, 68, 68, 0.2);
        border-color: #ef4444;
        color: #fecaca;
      }
      .full-w {
        width: 100%;
      }
      .main-viewport {
        padding: 1.85rem 2.2rem;
        max-width: 1440px;
        width: 100%;
        margin: 0 auto;
      }
      @media (max-width: 860px) {
        .app-shell {
          grid-template-columns: 1fr;
        }
        .sidebar {
          position: static;
          height: auto;
        }
        .main-viewport {
          padding: 1.2rem;
        }
      }
    `,
  ],
})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  isLoginRoute(): boolean {
    return this.router.url.startsWith('/login');
  }
}
