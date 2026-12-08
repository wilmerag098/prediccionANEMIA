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
        <aside class="sidebar" aria-label="Navegación principal">
          <div>
            <div class="sidebar-brand">
              <div class="brand-icon" aria-hidden="true">
                <img
                  src="assets/logo/predisalud-icon.png"
                  alt="Logo PrediSalud"
                  class="sidebar-logo-img"
                />
              </div>
              <div class="brand-copy">
                <strong class="brand-wordmark">
                  <span class="predi-blue">Predi</span><span class="salud-green">Salud</span>
                </strong>
                <small>Predicción y Prevención Infantil</small>
              </div>
            </div>

            <nav class="sidebar-nav">
              @if (auth.isAuthenticated()) {
                <a routerLink="/dashboard" routerLinkActive="active" class="nav-link">
                  <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="7" height="9" rx="2" />
                    <rect x="14" y="3" width="7" height="5" rx="2" />
                    <rect x="14" y="12" width="7" height="9" rx="2" />
                    <rect x="3" y="16" width="7" height="5" rx="2" />
                  </svg>
                  <span>Dashboard Médico</span>
                </a>

                <a routerLink="/tamizaje" routerLinkActive="active" class="nav-link">
                  <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 12h6M12 9v6" stroke-linecap="round" />
                    <rect x="4" y="3" width="16" height="18" rx="3" />
                  </svg>
                  <span>Evaluación de Anemia</span>
                </a>

                <a routerLink="/historial" routerLinkActive="active" class="nav-link">
                  <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M3 17l6-6 4 4 8-8" stroke-linecap="round" stroke-linejoin="round" />
                    <path d="M17 7h4v4" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <span>Seguimiento Infantil</span>
                </a>
              }

              <a routerLink="/educacion" routerLinkActive="active" class="nav-link">
                <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 6.5c-2.5-2-6-2-8.5 0v12c2.5-2 6-2 8.5 0 2.5-2 6-2 8.5 0v-12c-2.5-2-6-2-8.5 0Z" stroke-linejoin="round" />
                </svg>
                <span>Guía para Familias</span>
              </a>
            </nav>
          </div>

          <div class="sidebar-footer">
            @if (auth.currentUser(); as user) {
              <div class="user-card">
                <div class="user-badge-row">
                  <span class="role-dot"></span>
                  <strong class="user-email">{{ user.nombre_completo || user.email }}</strong>
                </div>
                @if (user.username) {
                  <small class="user-handle">&#64;{{ user.username }} · {{ user.email }}</small>
                } @else if (user.nombre_completo) {
                  <small class="user-handle">{{ user.email }}</small>
                }
                <small>{{ user.especialidad }}</small>
                @if (user.centro_salud_nombre) {
                  <small class="center-tag">{{ user.centro_salud_nombre }}</small>
                }
                <button
                  type="button"
                  class="btn btn-danger btn-sm logout-btn"
                  (click)="auth.logout()"
                >
                  Cerrar Sesión
                </button>
              </div>
            } @else {
              <a routerLink="/login" class="btn btn-secondary full-w">Ingresar al Portal</a>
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
        grid-template-columns: 276px 1fr;
        background-color: var(--bg-alt);
      }

      /* SIDEBAR OFICIAL: #38BDF8 (Celeste) */
      .sidebar {
        background-color: #38BDF8;
        color: #FFFFFF;
        padding: 1.65rem 1.25rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: sticky;
        top: 0;
        height: 100vh;
        box-shadow: 4px 0 20px rgba(56, 189, 248, 0.16);
        z-index: 10;
      }

      .sidebar-brand {
        display: flex;
        align-items: center;
        gap: 0.78rem;
        padding: 0.72rem 0.85rem;
        background: #FFFFFF;
        border-radius: 16px;
        box-shadow: 0 6px 18px rgba(15, 41, 66, 0.1);
        margin-bottom: 0.25rem;
      }

      .brand-icon {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: #F0F9FF;
        border: 1px solid #E0F2FE;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        padding: 4px;
      }

      .sidebar-logo-img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .brand-wordmark {
        display: block;
        font-size: 1.24rem;
        font-weight: 800;
        letter-spacing: -0.025em;
        line-height: 1.1;
      }

      .predi-blue {
        color: #0058B8;
      }

      .salud-green {
        color: #00C48C;
      }

      .brand-copy small {
        display: block;
        color: #475569;
        font-size: 0.73rem;
        font-weight: 600;
        margin-top: 0.12rem;
        line-height: 1.2;
      }

      .sidebar-nav {
        display: flex;
        flex-direction: column;
        gap: 0.48rem;
        margin-top: 1.45rem;
      }

      .nav-link {
        display: flex;
        align-items: center;
        gap: 0.78rem;
        padding: 0.82rem 1rem;
        border-radius: 14px;
        color: #FFFFFF;
        text-decoration: none;
        font-size: 0.94rem;
        font-weight: 600;
        transition: all 0.2s ease;
      }

      .nav-svg {
        width: 20px;
        height: 20px;
        flex-shrink: 0;
      }

      .nav-link:hover {
        background: rgba(255, 255, 255, 0.2);
        transform: translateX(2px);
      }

      .nav-link.active {
        background: #FFFFFF;
        color: #374151;
        box-shadow: 0 6px 16px rgba(55, 65, 81, 0.1);
      }

      .nav-link.active .nav-svg {
        color: #38BDF8;
      }

      .sidebar-footer {
        padding-top: 1.15rem;
        border-top: 1px solid rgba(255, 255, 255, 0.28);
      }

      .user-card {
        display: flex;
        flex-direction: column;
        gap: 0.28rem;
        background: rgba(255, 255, 255, 0.95);
        color: #374151;
        border-radius: 16px;
        padding: 1rem;
        box-shadow: 0 4px 14px rgba(55, 65, 81, 0.08);
      }

      .user-badge-row {
        display: flex;
        align-items: center;
        gap: 0.45rem;
      }

      .role-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background-color: #34D399;
        flex-shrink: 0;
      }

      .user-email {
        font-size: 0.84rem;
        color: #1E293B;
        word-break: break-word;
      }

      .user-handle {
        font-size: 0.73rem !important;
        color: #0284C7 !important;
        font-weight: 600;
        word-break: break-all;
      }

      .user-card small {
        font-size: 0.76rem;
        color: #6B7280;
      }

      .center-tag {
        color: #0284C7 !important;
        font-weight: 600;
      }

      .logout-btn {
        margin-top: 0.6rem;
        width: 100%;
      }

      .full-w {
        width: 100%;
      }

      .main-viewport {
        padding: 2.1rem 2.5rem;
        max-width: 1440px;
        width: 100%;
        margin: 0 auto;
      }

      @media (max-width: 900px) {
        .app-shell {
          grid-template-columns: 1fr;
        }
        .sidebar {
          position: static;
          height: auto;
          padding: 1.2rem;
          gap: 1rem;
        }
        .sidebar-nav {
          flex-direction: row;
          flex-wrap: wrap;
          margin-top: 1rem;
        }
        .nav-link {
          flex: 1 1 auto;
          justify-content: center;
          padding: 0.65rem 0.85rem;
        }
        .main-viewport {
          padding: 1.35rem;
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
