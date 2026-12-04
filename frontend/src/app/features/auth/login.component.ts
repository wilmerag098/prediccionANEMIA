import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import { HealthCenter } from '../../core/models/clinical.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="auth-layout">
      <section class="auth-hero">
        <div class="hero-brand">
          <div class="brand-badge">ML + SALUD PÚBLICA INFANTIL</div>
          <h1>HemoGuard Infantil</h1>
          <p>
            Sistema inteligente de predicción temprana y prevención de anemia en niños de
            6 a 59 meses impulsado por <strong>XGBoost</strong> y explicabilidad clínica
            <strong>Tree-SHAP</strong>.
          </p>
        </div>

        <div class="hero-pillars">
          <div class="pillar-item">
            <span class="pillar-num mono">07</span>
            <div>
              <strong>Biomarcadores Antropométricos y Maternos</strong>
              <small>Edad, peso, talla, Hb materna y puntajes Z OMS validados en tiempo real.</small>
            </div>
          </div>
          <div class="pillar-item">
            <span class="pillar-num mono">UUID</span>
            <div>
              <strong>Privacidad y Anonimización Clínica</strong>
              <small>Cumplimiento de protección de datos médicos sin almacenar nombres reales.</small>
            </div>
          </div>
          <div class="pillar-item">
            <span class="pillar-num mono">OMS</span>
            <div>
              <strong>Corrección por Altitud y Plan Nutricional</strong>
              <small>Guías de hierro hemínico, suplementación y seguimiento longitudinal CRED.</small>
            </div>
          </div>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-card card">
          <div class="mode-tabs">
            <button
              type="button"
              class="tab-btn"
              [class.active]="mode() === 'login'"
              (click)="setMode('login')"
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              class="tab-btn"
              [class.active]="mode() === 'register'"
              (click)="setMode('register')"
            >
              Registrar Personal
            </button>
          </div>

          @if (errorMsg()) {
            <div class="alert-banner alert-error" role="alert">
              {{ errorMsg() }}
            </div>
          }

          @if (mode() === 'login') {
            <form [formGroup]="loginForm" (ngSubmit)="submitLogin()" class="auth-form">
              <div class="form-group">
                <label class="form-label" for="loginEmail">Correo Institucional / Usuario</label>
                <input
                  id="loginEmail"
                  type="email"
                  class="form-control"
                  formControlName="email"
                  placeholder="medico@salud-infantil.gob.pe"
                />
              </div>

              <div class="form-group">
                <label class="form-label" for="loginPassword">Contraseña</label>
                <input
                  id="loginPassword"
                  type="password"
                  class="form-control"
                  formControlName="password"
                  placeholder="••••••••••••"
                />
              </div>

              <button
                type="submit"
                class="btn btn-primary full-btn"
                [disabled]="loginForm.invalid || loading()"
              >
                {{ loading() ? 'Autenticando con JWT...' : 'Ingresar a Plataforma Clínica' }}
              </button>

              <div class="demo-box">
                <div class="demo-title">Acceso Rápido de Evaluación (Cuentas Demo):</div>
                <div class="demo-actions">
                  <button
                    type="button"
                    class="btn btn-soft btn-sm"
                    (click)="fillDemo('staff')"
                  >
                    Personal CRED (Médico/Enfermería)
                  </button>
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    (click)="fillDemo('admin')"
                  >
                    Administrador Epidemiológico
                  </button>
                </div>
              </div>
            </form>
          } @else {
            <form [formGroup]="registerForm" (ngSubmit)="submitRegister()" class="auth-form">
              <div class="form-group">
                <label class="form-label" for="regEmail">Correo Electrónico</label>
                <input
                  id="regEmail"
                  type="email"
                  class="form-control"
                  formControlName="email"
                  placeholder="obstetra@redsalud.gob.pe"
                />
              </div>

              <div class="form-group">
                <label class="form-label" for="regPass">
                  Contraseña Segura
                  <span class="unit-hint">Mín. 8 caracteres, letras y números</span>
                </label>
                <input
                  id="regPass"
                  type="password"
                  class="form-control"
                  formControlName="password"
                  placeholder="Salud2026!"
                />
              </div>

              <div class="form-group">
                <label class="form-label" for="regSpec">Especialidad / Servicio</label>
                <input
                  id="regSpec"
                  type="text"
                  class="form-control"
                  formControlName="especialidad"
                />
              </div>

              <div class="form-group">
                <label class="form-label" for="regCenter">Establecimiento de Salud (IPRESS)</label>
                <select id="regCenter" class="form-control" formControlName="centro_salud_id">
                  <option value="">-- Seleccionar Centro de Salud --</option>
                  @for (center of centers(); track center.id) {
                    <option [value]="center.id">
                      {{ center.nombre }} ({{ center.departamento }} - {{ center.altitud_msnm }} msnm)
                    </option>
                  }
                </select>
              </div>

              <button
                type="submit"
                class="btn btn-primary full-btn"
                [disabled]="registerForm.invalid || loading()"
              >
                {{ loading() ? 'Registrando...' : 'Crear Cuenta y Acceder' }}
              </button>
            </form>
          }
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .auth-layout {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 1.15fr 1fr;
      }
      .auth-hero {
        background: linear-gradient(145deg, #0f172a 0%, #134e4a 65%, #0f766e 100%);
        color: #f8fafc;
        padding: 3.5rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .brand-badge {
        display: inline-block;
        padding: 0.3rem 0.75rem;
        border-radius: 999px;
        background: rgba(20, 184, 166, 0.22);
        border: 1px solid rgba(94, 234, 212, 0.35);
        color: #99f6e4;
        font-size: 0.74rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        margin-bottom: 1rem;
      }
      .hero-brand h1 {
        font-size: 2.5rem;
        font-weight: 800;
        margin: 0 0 0.9rem;
        letter-spacing: -0.03em;
      }
      .hero-brand p {
        font-size: 1.05rem;
        color: #cbd5e1;
        max-width: 520px;
        line-height: 1.65;
      }
      .hero-pillars {
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
        margin-top: 2rem;
      }
      .pillar-item {
        display: flex;
        align-items: flex-start;
        gap: 1rem;
        background: rgba(15, 23, 42, 0.42);
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 14px;
        padding: 1rem 1.15rem;
      }
      .pillar-num {
        background: rgba(45, 212, 191, 0.18);
        color: #5eead4;
        padding: 0.35rem 0.6rem;
        border-radius: 8px;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .pillar-item strong {
        display: block;
        font-size: 0.94rem;
        margin-bottom: 0.18rem;
      }
      .pillar-item small {
        color: #cbd5e1;
        font-size: 0.82rem;
      }
      .auth-panel {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 2rem;
        background: #f1f5f9;
      }
      .auth-card {
        width: 100%;
        max-width: 440px;
        padding: 2rem;
      }
      .mode-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        background: #f1f5f9;
        padding: 0.3rem;
        border-radius: 10px;
        margin-bottom: 1.4rem;
      }
      .tab-btn {
        border: none;
        background: transparent;
        padding: 0.55rem;
        font-weight: 600;
        font-size: 0.88rem;
        color: #64748b;
        border-radius: 8px;
        cursor: pointer;
      }
      .tab-btn.active {
        background: #ffffff;
        color: #0f172a;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      }
      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .full-btn {
        width: 100%;
        margin-top: 0.4rem;
        padding: 0.75rem;
      }
      .demo-box {
        margin-top: 0.75rem;
        padding-top: 1rem;
        border-top: 1px dashed #cbd5e1;
      }
      .demo-title {
        font-size: 0.78rem;
        font-weight: 600;
        color: #475569;
        margin-bottom: 0.55rem;
      }
      .demo-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      @media (max-width: 920px) {
        .auth-layout {
          grid-template-columns: 1fr;
        }
        .auth-hero {
          padding: 2rem;
        }
      }
    `,
  ],
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly clinicalApi = inject(ClinicalApiService);
  private readonly router = inject(Router);

  readonly mode = signal<'login' | 'register'>('login');
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly centers = signal<HealthCenter[]>([]);

  readonly loginForm = this.fb.nonNullable.group({
    email: ['medico@salud-infantil.gob.pe', [Validators.required, Validators.email]],
    password: ['Salud2026!Secure', [Validators.required, Validators.minLength(6)]],
  });

  readonly registerForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    especialidad: ['Enfermería CRED / Pediatría', [Validators.required, Validators.minLength(3)]],
    centro_salud_id: [''],
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      void this.router.navigate(['/dashboard']);
      return;
    }
    this.clinicalApi.getHealthCenters().subscribe({
      next: (list) => this.centers.set(list),
      error: () => this.centers.set([]),
    });
  }

  setMode(nextMode: 'login' | 'register'): void {
    this.errorMsg.set(null);
    this.mode.set(nextMode);
  }

  fillDemo(kind: 'staff' | 'admin'): void {
    this.errorMsg.set(null);
    if (kind === 'staff') {
      this.loginForm.patchValue({
        email: 'medico@salud-infantil.gob.pe',
        password: 'Salud2026!Secure',
      });
    } else {
      this.loginForm.patchValue({
        email: 'admin@salud-infantil.gob.pe',
        password: 'Admin2026!Secure',
      });
    }
  }

  submitLogin(): void {
    if (this.loginForm.invalid) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    const { email, password } = this.loginForm.getRawValue();
    this.authService.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(
          err?.error?.message ?? 'No fue posible iniciar sesión. Verifique sus credenciales.'
        );
      },
    });
  }

  submitRegister(): void {
    if (this.registerForm.invalid) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    const val = this.registerForm.getRawValue();
    this.authService
      .register({
        email: val.email,
        password: val.password,
        rol: 'personal_salud',
        especialidad: val.especialidad,
        centro_salud_id: val.centro_salud_id || null,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigate(['/dashboard']);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMsg.set(
            err?.error?.message ?? 'Error al registrar usuario. Verifique los requisitos.'
          );
        },
      });
  }
}
