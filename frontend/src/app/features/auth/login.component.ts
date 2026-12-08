import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ClinicalApiService } from '../../core/services/clinical-api.service';
import { HealthCenter } from '../../core/models/clinical.models';

type AuthMode = 'login' | 'register' | 'forgot';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,60}$/;

function sanitizeUsername(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/\.{2,}/g, '.')
    .slice(0, 48);
}

function identifierValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '').trim();
  if (!raw) {
    return { required: true };
  }
  if (raw.includes('@')) {
    return EMAIL_REGEX.test(raw) ? null : { invalidEmail: true };
  }
  const normalized = sanitizeUsername(raw);
  if (normalized.length < 3) {
    return { minUsername: true };
  }
  return USERNAME_REGEX.test(normalized) ? null : { invalidUsername: true };
}

function optionalUsernameValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '').trim();
  if (!raw) {
    return null; // Opcional: si queda vacío, el backend genera uno único automáticamente
  }
  const cleaned = sanitizeUsername(raw).replace(/^[._-]+|[._-]+$/g, '');
  if (cleaned.length < 3) {
    return { minUsername: true };
  }
  return USERNAME_REGEX.test(cleaned) ? null : { invalidUsername: true };
}

function strongPasswordValidator(control: AbstractControl): ValidationErrors | null {
  const val = String(control.value ?? '');
  if (!val) {
    return { required: true };
  }
  const errors: ValidationErrors = {};
  if (val.length < 8) {
    errors['minlength'] = true;
  }
  if (!/[a-zA-Z]/.test(val)) {
    errors['missingAlpha'] = true;
  }
  if (!/\d/.test(val)) {
    errors['missingDigit'] = true;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

function passwordMatchGroupValidator(group: AbstractControl): ValidationErrors | null {
  const pass = String(group.get('password')?.value ?? '');
  const confirm = String(group.get('confirmPassword')?.value ?? '');
  if (!confirm) {
    return null;
  }
  return pass === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="predi-viewport">
      <div class="predi-card" [class.compact-card]="mode() === 'register'">
        <!-- COLUMNA IZQUIERDA: HERO PREDISALUD FIEL AL DISEÑO -->
        <section class="predi-hero" aria-label="Mensaje de prevención infantil">
          <img
            src="assets/auth/predisalud-hero.png"
            alt="Juntos prevenimos la anemia infantil - Niños saludables, futuro más fuerte"
            class="hero-artwork"
          />
          <div class="sr-only">
            <h2>Juntos prevenimos la anemia infantil</h2>
            <p>Niños saludables, futuro más fuerte</p>
          </div>
        </section>

        <!-- COLUMNA DERECHA: AUTENTICACIÓN PREDISALUD -->
        <section class="predi-form-pane">
          <div class="form-shell">
            <header class="brand-header" [class.compact-header]="mode() === 'register'">
              <img
                src="assets/logo/predisalud-icon.png"
                alt="Logotipo Oficial PrediSalud"
                class="brand-emblem"
              />
              <h1 class="brand-wordmark">
                <span class="word-predi">Predi</span><span class="word-salud">Salud</span>
              </h1>
              <p class="brand-tagline">
                Sistema de Predicción y<br />
                Prevención de Anemia Infantil
              </p>
            </header>

            @if (errorMsg()) {
              <div class="status-banner status-error" role="alert">
                <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="10" cy="10" r="8" />
                  <path d="M10 6.5v4M10 13.5h.01" stroke-linecap="round" />
                </svg>
                <span>{{ errorMsg() }}</span>
              </div>
            }

            @if (infoMsg()) {
              <div class="status-banner status-success" role="status">
                <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="10" cy="10" r="8" />
                  <path d="m6.8 10.2 2.1 2.1 4.4-4.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ infoMsg() }}</span>
              </div>
            }

            <!-- ==================== MODO 1: INICIAR SESIÓN ==================== -->
            @if (mode() === 'login') {
              <form [formGroup]="loginForm" (ngSubmit)="submitLogin()" class="predi-form" novalidate>
                <!-- Campo mejorado: Usuario o correo electrónico -->
                <div class="field-block">
                  <label class="sr-only" for="loginIdentifier">Usuario o correo electrónico</label>
                  <div
                    class="input-pill"
                    [class.focused]="focusedField() === 'loginId'"
                    [class.invalid]="isControlInvalid(loginForm.controls.identifier)"
                    [class.valid]="loginForm.controls.identifier.valid && loginIdentifierValue().length > 0"
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" stroke-linecap="round" />
                      </svg>
                    </span>

                    <input
                      id="loginIdentifier"
                      type="text"
                      formControlName="identifier"
                      placeholder="Usuario o correo electrónico"
                      autocomplete="username"
                      spellcheck="false"
                      (focus)="focusedField.set('loginId')"
                      (blur)="onLoginIdentifierBlur()"
                      (input)="onLoginIdentifierInput()"
                    />

                    @if (loginIdentifierValue()) {
                      @if (loginForm.controls.identifier.valid) {
                        <span
                          class="id-mode-badge"
                          [title]="isEmailIdentifier() ? 'Correo electrónico válido' : 'Usuario válido'"
                        >
                          {{ isEmailIdentifier() ? 'Correo' : 'Usuario' }}
                        </span>
                      }
                      <button
                        type="button"
                        class="icon-action-btn subtle-clear"
                        aria-label="Limpiar usuario o correo"
                        (click)="clearLoginIdentifier()"
                      >
                        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="m6 6 8 8M14 6l-8 8" stroke-linecap="round" />
                        </svg>
                      </button>
                    }
                  </div>

                  @if (loginDomainSuggestions().length > 0) {
                    <div class="domain-chips" aria-label="Sugerencias de dominio de correo">
                      @for (domain of loginDomainSuggestions(); track domain) {
                        <button
                          type="button"
                          class="domain-chip"
                          (mousedown)="$event.preventDefault()"
                          (click)="applyDomainSuggestion('login', domain)"
                        >
                          {{ domain }}
                        </button>
                      }
                    </div>
                  }

                  @if (isControlInvalid(loginForm.controls.identifier)) {
                    <p class="field-feedback error-text">{{ getIdentifierErrorMessage(loginForm.controls.identifier) }}</p>
                  }
                </div>

                <!-- Campo mejorado: Contraseña -->
                <div class="field-block">
                  <label class="sr-only" for="loginPassword">Contraseña</label>
                  <div
                    class="input-pill"
                    [class.focused]="focusedField() === 'loginPass'"
                    [class.invalid]="isControlInvalid(loginForm.controls.password)"
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="5" y="11" width="14" height="10" rx="2.5" />
                        <path d="M8 11V7.5a4 4 0 0 1 8 0V11" stroke-linecap="round" />
                        <circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none" />
                      </svg>
                    </span>

                    <input
                      id="loginPassword"
                      [type]="showLoginPassword() ? 'text' : 'password'"
                      formControlName="password"
                      placeholder="Contraseña"
                      autocomplete="current-password"
                      (focus)="focusedField.set('loginPass')"
                      (blur)="focusedField.set(null)"
                      (keydown)="checkCapsLock($event)"
                      (keyup)="checkCapsLock($event)"
                    />

                    <button
                      type="button"
                      class="icon-action-btn eye-toggle"
                      [attr.aria-label]="showLoginPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                      [attr.aria-pressed]="showLoginPassword()"
                      (click)="toggleLoginPassword()"
                    >
                      @if (showLoginPassword()) {
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M3 3l18 18" stroke-linecap="round" />
                          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" stroke-linecap="round" />
                          <path d="M9.9 5.1A10.7 10.7 0 0 1 12 4.9c5.2 0 9.3 4.1 10.5 7.1a11.7 11.7 0 0 1-4.1 5.2" stroke-linecap="round" />
                          <path d="M6.3 6.3C4.1 7.8 2.5 10 1.5 12c1.2 3 5.3 7.1 10.5 7.1 1.9 0 3.7-.5 5.3-1.4" stroke-linecap="round" />
                        </svg>
                      } @else {
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1.5 12C2.8 8.8 6.8 5 12 5s9.2 3.8 10.5 7c-1.3 3.2-5.3 7-10.5 7S2.8 15.2 1.5 12Z" />
                          <circle cx="12" cy="12" r="3.2" />
                        </svg>
                      }
                    </button>
                  </div>

                  @if (capsLockActive() && focusedField() === 'loginPass') {
                    <p class="field-feedback warn-text">Bloq Mayús está activado.</p>
                  } @else if (isControlInvalid(loginForm.controls.password)) {
                    <p class="field-feedback error-text">Ingresa tu contraseña (mínimo 6 caracteres).</p>
                  } @else if (hasPasswordEdgeSpaces(loginForm.controls.password.value)) {
                    <p class="field-feedback warn-text">Tu contraseña contiene espacios al inicio o al final.</p>
                  }
                </div>

                <!-- Botón Principal -->
                <button
                  type="submit"
                  class="btn-predi-primary"
                  [disabled]="loading()"
                >
                  @if (loading()) {
                    <span class="spinner" aria-hidden="true"></span>
                    <span>Iniciando sesión...</span>
                  } @else {
                    <span>Iniciar Sesión</span>
                  }
                </button>

                <!-- Separador o ingresa con -->
                <div class="social-divider" role="separator">
                  <span>o ingresa con</span>
                </div>

                <!-- Botones Google y Microsoft -->
                <div class="social-row">
                  <button
                    type="button"
                    class="social-card-btn"
                    aria-label="Continuar con Google"
                    title="Acceso institucional con Google"
                    (click)="openSocialQuickAccess('Google')"
                  >
                    <svg viewBox="0 0 48 48" width="25" height="25" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    class="social-card-btn"
                    aria-label="Continuar con Microsoft"
                    title="Acceso institucional con Microsoft"
                    (click)="openSocialQuickAccess('Microsoft')"
                  >
                    <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
                      <rect x="2.5" y="2.5" width="8.8" height="8.8" fill="#F25022" />
                      <rect x="12.7" y="2.5" width="8.8" height="8.8" fill="#7FBA00" />
                      <rect x="2.5" y="12.7" width="8.8" height="8.8" fill="#00A4EF" />
                      <rect x="12.7" y="12.7" width="8.8" height="8.8" fill="#FFB900" />
                    </svg>
                  </button>
                </div>

                @if (socialHelperProvider()) {
                  <div class="quick-demo-drawer">
                    <div class="drawer-head">
                      <strong>Acceso rápido {{ socialHelperProvider() }} / Demo CRED</strong>
                      <button type="button" class="drawer-close" (click)="socialHelperProvider.set(null)" aria-label="Cerrar panel rápido">×</button>
                    </div>
                    <p>Selecciona un perfil institucional verificado para ingresar de inmediato:</p>
                    <div class="drawer-btns">
                      <button type="button" class="demo-chip-btn" (click)="loginWithDemo('staff')">
                        Personal CRED (medico)
                      </button>
                      <button type="button" class="demo-chip-btn alt" (click)="loginWithDemo('admin')">
                        Coordinador (admin)
                      </button>
                    </div>
                  </div>
                }

                <!-- Enlaces Inferiores: Olvidaste tu contraseña + Crear Cuenta -->
                <div class="auth-links-footer">
                  <button
                    type="button"
                    class="forgot-link-btn"
                    (click)="setMode('forgot')"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>

                  <div class="register-cta-row">
                    <span>¿No tienes una cuenta?</span>
                    <button
                      type="button"
                      class="create-account-btn"
                      (click)="setMode('register')"
                    >
                      Crear Cuenta
                    </button>
                  </div>
                </div>
              </form>
            }

            <!-- ==================== MODO 2: CREAR CUENTA ==================== -->
            @if (mode() === 'register') {
              <form [formGroup]="registerForm" (ngSubmit)="submitRegister()" class="predi-form register-form" novalidate>
                <div class="section-pill-bar">
                  <span class="section-pill-title">Registro de Nueva Cuenta</span>
                  <button type="button" class="back-inline-link" (click)="setMode('login')">
                    Iniciar Sesión →
                  </button>
                </div>

                <!-- Fila compacta: Nombre completo y Usuario -->
                <div class="two-col-row">
                  <div class="field-block">
                    <label class="mini-label" for="regFullName">Nombre completo</label>
                    <div
                      class="input-pill compact-pill"
                      [class.focused]="focusedField() === 'regName'"
                      [class.invalid]="isControlInvalid(registerForm.controls.nombre_completo)"
                      [class.valid]="registerForm.controls.nombre_completo.valid && registerForm.controls.nombre_completo.value.trim().length >= 2"
                    >
                      <input
                        id="regFullName"
                        type="text"
                        formControlName="nombre_completo"
                        placeholder="Ej. Lic. Ana Quispe"
                        autocomplete="name"
                        (focus)="focusedField.set('regName')"
                        (blur)="onRegisterNameBlur()"
                        (input)="onRegisterNameInput()"
                      />
                    </div>
                    @if (isControlInvalid(registerForm.controls.nombre_completo)) {
                      <p class="field-feedback error-text">Ingresa tu nombre (mín. 2 letras).</p>
                    }
                  </div>

                  <div class="field-block">
                    <label class="mini-label" for="regUsername">
                      Usuario <span class="opt-tag">(opcional)</span>
                    </label>
                    <div
                      class="input-pill compact-pill"
                      [class.focused]="focusedField() === 'regUser'"
                      [class.invalid]="isControlInvalid(registerForm.controls.username) || usernameTaken()"
                      [class.valid]="registerForm.controls.username.value.length >= 3 && !usernameTaken() && registerForm.controls.username.valid"
                    >
                      <span class="at-prefix" aria-hidden="true">&#64;</span>
                      <input
                        id="regUsername"
                        type="text"
                        formControlName="username"
                        placeholder="auto desde correo"
                        autocomplete="username"
                        spellcheck="false"
                        (focus)="focusedField.set('regUser')"
                        (blur)="onRegisterUsernameBlur()"
                        (input)="onRegisterUsernameInput()"
                      />
                    </div>
                    @if (isControlInvalid(registerForm.controls.username)) {
                      <p class="field-feedback error-text">Mín. 3 caracteres válidos.</p>
                    } @else if (usernameTaken() && suggestedUsername()) {
                      <p class="field-feedback warn-text">
                        En uso.
                        <button type="button" class="inline-suggest-btn" (click)="acceptSuggestedUsername()">
                          Usar &#64;{{ suggestedUsername() }}
                        </button>
                      </p>
                    }
                  </div>
                </div>

                <!-- Correo electrónico con sugerencias -->
                <div class="field-block">
                  <label class="mini-label" for="regEmail">Correo electrónico</label>
                  <div
                    class="input-pill compact-pill"
                    [class.focused]="focusedField() === 'regEmail'"
                    [class.invalid]="isControlInvalid(registerForm.controls.email) || emailTaken()"
                    [class.valid]="registerForm.controls.email.valid && registerEmailValue().length > 0 && !emailTaken()"
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="3" y="5" width="18" height="14" rx="2.5" />
                        <path d="m4 7 8 6 8-6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </span>
                    <input
                      id="regEmail"
                      type="email"
                      formControlName="email"
                      placeholder="correo@institucion.gob.pe"
                      autocomplete="email"
                      spellcheck="false"
                      (focus)="focusedField.set('regEmail')"
                      (blur)="onRegisterEmailBlur()"
                      (input)="onRegisterEmailInput()"
                    />
                  </div>

                  @if (registerDomainSuggestions().length > 0) {
                    <div class="domain-chips">
                      @for (domain of registerDomainSuggestions(); track domain) {
                        <button
                          type="button"
                          class="domain-chip"
                          (mousedown)="$event.preventDefault()"
                          (click)="applyDomainSuggestion('register', domain)"
                        >
                          {{ domain }}
                        </button>
                      }
                    </div>
                  }

                  @if (emailTaken()) {
                    <p class="field-feedback error-text">Este correo ya tiene una cuenta registrada.</p>
                  } @else if (isControlInvalid(registerForm.controls.email)) {
                    <p class="field-feedback error-text">Ingresa un correo electrónico válido (ej. usuario&#64;dominio.pe).</p>
                  }
                </div>

                <!-- Contraseña mejorada con medidor de fortaleza -->
                <div class="field-block">
                  <label class="mini-label" for="regPassword">Contraseña segura</label>
                  <div
                    class="input-pill compact-pill"
                    [class.focused]="focusedField() === 'regPass'"
                    [class.invalid]="isControlInvalid(registerForm.controls.password)"
                    [class.valid]="registerForm.controls.password.valid"
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="5" y="11" width="14" height="10" rx="2.5" />
                        <path d="M8 11V7.5a4 4 0 0 1 8 0V11" stroke-linecap="round" />
                      </svg>
                    </span>
                    <input
                      id="regPassword"
                      [type]="showRegisterPassword() ? 'text' : 'password'"
                      formControlName="password"
                      placeholder="Mínimo 8 caracteres, letras y números"
                      autocomplete="new-password"
                      (focus)="focusedField.set('regPass')"
                      (blur)="focusedField.set(null)"
                      (input)="onRegisterPasswordInput()"
                      (keydown)="checkCapsLock($event)"
                      (keyup)="checkCapsLock($event)"
                    />
                    <button
                      type="button"
                      class="icon-action-btn eye-toggle"
                      [attr.aria-label]="showRegisterPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                      (click)="showRegisterPassword.set(!showRegisterPassword())"
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                        @if (showRegisterPassword()) {
                          <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.7 10.7 0 0 1 12 4.9c5.2 0 9.3 4.1 10.5 7.1a11.7 11.7 0 0 1-4.1 5.2M6.3 6.3C4.1 7.8 2.5 10 1.5 12c1.2 3 5.3 7.1 10.5 7.1 1.9 0 3.7-.5 5.3-1.4" stroke-linecap="round" />
                        } @else {
                          <path d="M1.5 12C2.8 8.8 6.8 5 12 5s9.2 3.8 10.5 7c-1.3 3.2-5.3 7-10.5 7S2.8 15.2 1.5 12Z" />
                          <circle cx="12" cy="12" r="3.2" />
                        }
                      </svg>
                    </button>
                  </div>

                  <!-- Medidor interactivo de fortaleza de contraseña -->
                  @if (registerPasswordValue().length > 0) {
                    <div class="strength-meter-wrap" aria-live="polite">
                      <div class="strength-bars">
                        @for (seg of [1, 2, 3, 4]; track seg) {
                          <span
                            class="strength-seg"
                            [class.active]="passwordStrength().score >= seg"
                            [attr.data-level]="passwordStrength().level"
                          ></span>
                        }
                      </div>
                      <span class="strength-label" [attr.data-level]="passwordStrength().level">
                        {{ passwordStrength().label }}
                      </span>
                    </div>

                    <div class="pwd-rules-row">
                      <span class="rule-chip" [class.met]="passwordChecks().minLen">8+ caract.</span>
                      <span class="rule-chip" [class.met]="passwordChecks().hasAlpha">Letras</span>
                      <span class="rule-chip" [class.met]="passwordChecks().hasDigit">Número</span>
                      <span class="rule-chip" [class.met]="passwordChecks().hasSpecial">Símbolo</span>
                    </div>
                  }

                  @if (isControlInvalid(registerForm.controls.password)) {
                    <p class="field-feedback error-text">{{ getRegisterPasswordError() }}</p>
                  }
                </div>

                <!-- Confirmar contraseña -->
                <div class="field-block">
                  <label class="mini-label" for="regConfirmPassword">Confirmar contraseña</label>
                  <div
                    class="input-pill compact-pill"
                    [class.focused]="focusedField() === 'regConfirm'"
                    [class.invalid]="
                      (registerForm.controls.confirmPassword.touched || registerForm.controls.confirmPassword.dirty) &&
                      (registerForm.controls.confirmPassword.invalid || registerForm.hasError('passwordMismatch'))
                    "
                    [class.valid]="
                      registerForm.controls.confirmPassword.value.length >= 8 &&
                      !registerForm.hasError('passwordMismatch')
                    "
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="m9 15 2 2 4-4" stroke-linecap="round" stroke-linejoin="round" />
                        <rect x="5" y="11" width="14" height="10" rx="2.5" />
                        <path d="M8 11V7.5a4 4 0 0 1 8 0V11" stroke-linecap="round" />
                      </svg>
                    </span>
                    <input
                      id="regConfirmPassword"
                      [type]="showConfirmPassword() ? 'text' : 'password'"
                      formControlName="confirmPassword"
                      placeholder="Repite tu contraseña"
                      autocomplete="new-password"
                      (focus)="focusedField.set('regConfirm')"
                      (blur)="focusedField.set(null)"
                      (input)="registerForm.updateValueAndValidity()"
                    />
                    <button
                      type="button"
                      class="icon-action-btn eye-toggle"
                      [attr.aria-label]="showConfirmPassword() ? 'Ocultar confirmación' : 'Mostrar confirmación'"
                      (click)="showConfirmPassword.set(!showConfirmPassword())"
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M1.5 12C2.8 8.8 6.8 5 12 5s9.2 3.8 10.5 7c-1.3 3.2-5.3 7-10.5 7S2.8 15.2 1.5 12Z" />
                        <circle cx="12" cy="12" r="3.2" />
                      </svg>
                    </button>
                  </div>

                  @if (registerForm.controls.confirmPassword.touched && registerForm.controls.confirmPassword.hasError('required')) {
                    <p class="field-feedback error-text">Confirma tu contraseña para continuar.</p>
                  } @else if (
                    (registerForm.controls.confirmPassword.touched || registerForm.controls.confirmPassword.dirty) &&
                    registerForm.hasError('passwordMismatch')
                  ) {
                    <p class="field-feedback error-text">Las contraseñas no coinciden.</p>
                  }
                </div>

                <!-- Perfil y Centro de Salud -->
                <div class="two-col-row">
                  <div class="field-block">
                    <label class="mini-label" for="regRoleProfile">Perfil</label>
                    <div class="input-pill compact-pill select-pill">
                      <select id="regRoleProfile" formControlName="perfil_tipo">
                        <option value="personal_salud">Personal de Salud (CRED)</option>
                        <option value="nutricion">Nutrición Pediátrica</option>
                        <option value="familia">Familia / Cuidador</option>
                      </select>
                    </div>
                  </div>

                  <div class="field-block">
                    <label class="mini-label" for="regCenter">Centro de Salud</label>
                    <div class="input-pill compact-pill select-pill">
                      <select id="regCenter" formControlName="centro_salud_id">
                        <option value="">Opcional / Cercano</option>
                        @for (center of centers(); track center.id) {
                          <option [value]="center.id">
                            {{ center.nombre }} ({{ center.departamento }})
                          </option>
                        }
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  class="btn-predi-primary"
                  [disabled]="loading()"
                >
                  @if (loading()) {
                    <span class="spinner" aria-hidden="true"></span>
                    <span>Creando cuenta...</span>
                  } @else {
                    <span>Crear Cuenta</span>
                  }
                </button>

                <div class="register-cta-row compact-cta">
                  <span>¿Ya tienes una cuenta en PrediSalud?</span>
                  <button type="button" class="create-account-btn" (click)="setMode('login')">
                    Iniciar Sesión
                  </button>
                </div>
              </form>
            }

            <!-- ==================== MODO 3: RECUPERAR CONTRASEÑA ==================== -->
            @if (mode() === 'forgot') {
              <form [formGroup]="forgotForm" (ngSubmit)="submitForgot()" class="predi-form" novalidate>
                <div class="recovery-copy">
                  <h2>Recuperar acceso</h2>
                  <p>
                    Ingresa tu usuario o correo electrónico y te enviaremos las instrucciones para restablecer tu contraseña.
                  </p>
                </div>

                <div class="field-block">
                  <label class="sr-only" for="forgotIdentifier">Usuario o correo electrónico</label>
                  <div
                    class="input-pill"
                    [class.focused]="focusedField() === 'forgotId'"
                    [class.invalid]="isControlInvalid(forgotForm.controls.identifier)"
                  >
                    <span class="field-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" stroke-linecap="round" />
                      </svg>
                    </span>
                    <input
                      id="forgotIdentifier"
                      type="text"
                      formControlName="identifier"
                      placeholder="Usuario o correo electrónico"
                      autocomplete="username"
                      (focus)="focusedField.set('forgotId')"
                      (blur)="focusedField.set(null)"
                    />
                  </div>
                  @if (isControlInvalid(forgotForm.controls.identifier)) {
                    <p class="field-feedback error-text">{{ getIdentifierErrorMessage(forgotForm.controls.identifier) }}</p>
                  }
                </div>

                <button type="submit" class="btn-predi-primary" [disabled]="loading()">
                  {{ loading() ? 'Enviando instrucciones...' : 'Enviar enlace de recuperación' }}
                </button>

                <div class="auth-links-footer">
                  <button type="button" class="create-account-btn" (click)="setMode('login')">
                    ← Volver a Iniciar Sesión
                  </button>
                </div>
              </form>
            }
          </div>
        </section>

        <!-- OLAS MULTICAPA INFERIORES FIELES AL DISEÑO ADJUNTO -->
        <div class="predi-waves" aria-hidden="true">
          <svg viewBox="0 0 1024 96" preserveAspectRatio="none">
            <path
              d="M0,14 C75,28 150,48 238,56 L238,96 L0,96 Z"
              fill="#22DE9B"
            />
            <path
              d="M0,50 C118,68 248,6 374,8 C472,10 548,46 668,96 L0,96 Z"
              fill="#01B2FA"
            />
            <path
              d="M0,52 C110,72 228,68 355,96 L0,96 Z"
              fill="#0085EB"
            />
            <path
              d="M365,96 C425,42 485,34 545,44 C625,57 695,80 775,80 C865,80 948,58 1024,36 L1024,96 Z"
              fill="#25D891"
            />
          </svg>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      .predi-viewport {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.35rem;
        background: radial-gradient(circle at 18% 20%, #e0f3fe 0%, #f1f7fb 52%, #e9f6f2 100%);
      }

      .predi-card {
        position: relative;
        width: 100%;
        max-width: 1020px;
        min-height: 660px;
        background: #f6f9fa;
        border-radius: 28px;
        box-shadow:
          0 24px 60px rgba(11, 43, 84, 0.13),
          0 2px 10px rgba(11, 43, 84, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.9);
        display: grid;
        grid-template-columns: 53.2% 46.8%;
        overflow: hidden;
      }

      /* COLUMNA IZQUIERDA */
      .predi-hero {
        position: relative;
        background: linear-gradient(155deg, #b0e8fa 0%, #d8f2fc 52%, #e3f4fb 100%);
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-bottom: 58px;
        overflow: hidden;
      }

      .hero-artwork {
        width: 100%;
        height: auto;
        max-height: 615px;
        object-fit: cover;
        object-position: top center;
        display: block;
        user-select: none;
      }

      /* COLUMNA DERECHA */
      .predi-form-pane {
        position: relative;
        z-index: 4;
        background: #f6f9fa;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.9rem 2.5rem 4.2rem;
      }

      .form-shell {
        width: 100%;
        max-width: 394px;
      }

      /* ENCABEZADO DE MARCA PREDISALUD */
      .brand-header {
        text-align: center;
        margin-bottom: 1.35rem;
      }

      .brand-header.compact-header {
        margin-bottom: 0.78rem;
      }

      .brand-emblem {
        height: 86px;
        width: auto;
        display: block;
        margin: 0 auto 0.25rem;
        filter: drop-shadow(0 4px 10px rgba(0, 102, 204, 0.1));
        transition: height 0.2s ease;
      }

      .compact-header .brand-emblem {
        height: 56px;
      }

      .brand-wordmark {
        margin: 0;
        font-size: 2.35rem;
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.08;
      }

      .compact-header .brand-wordmark {
        font-size: 1.82rem;
      }

      .word-predi {
        color: #0058b8;
      }

      .word-salud {
        color: #00c48c;
      }

      .brand-tagline {
        margin: 0.38rem 0 0;
        font-size: 0.96rem;
        font-weight: 500;
        line-height: 1.35;
        color: #0f2942;
      }

      .compact-header .brand-tagline {
        font-size: 0.82rem;
        margin-top: 0.18rem;
      }

      /* BANNERS DE ESTADO */
      .status-banner {
        display: flex;
        align-items: flex-start;
        gap: 0.55rem;
        padding: 0.68rem 0.9rem;
        border-radius: 12px;
        font-size: 0.82rem;
        font-weight: 600;
        margin-bottom: 0.85rem;
        line-height: 1.35;
      }

      .status-banner svg {
        flex-shrink: 0;
        margin-top: 1px;
      }

      .status-error {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
      }

      .status-success {
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
      }

      /* FORMULARIO E INPUTS PILL */
      .predi-form {
        display: flex;
        flex-direction: column;
        gap: 0.92rem;
      }

      .register-form {
        gap: 0.62rem;
      }

      .field-block {
        display: flex;
        flex-direction: column;
        gap: 0.24rem;
      }

      .mini-label {
        font-size: 0.75rem;
        font-weight: 700;
        color: #1e3a5f;
        padding-left: 0.2rem;
      }

      .opt-tag {
        font-weight: 500;
        color: #64748b;
        font-size: 0.69rem;
      }

      .two-col-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.58rem;
      }

      .input-pill {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        height: 50px;
        padding: 0 0.9rem;
        background: #f9fbfd;
        border: 1.5px solid #cbd7e4;
        border-radius: 13px;
        transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
      }

      .input-pill.compact-pill {
        height: 41px;
        padding: 0 0.72rem;
        border-radius: 11px;
        gap: 0.45rem;
      }

      .input-pill.focused {
        background: #ffffff;
        border-color: #0088ff;
        box-shadow: 0 0 0 3.5px rgba(0, 136, 255, 0.14);
      }

      .input-pill.valid:not(.focused) {
        border-color: #34d399;
      }

      .input-pill.invalid {
        border-color: #ef4444;
        background: #fffafa;
      }

      .field-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #0f2942;
        flex-shrink: 0;
      }

      .at-prefix {
        font-weight: 700;
        color: #64748b;
        font-size: 0.85rem;
      }

      .input-pill input,
      .input-pill select {
        flex: 1;
        width: 100%;
        min-width: 0;
        border: none;
        outline: none;
        background: transparent;
        font-family: 'Inter', sans-serif;
        font-size: 0.95rem;
        font-weight: 500;
        color: #0f2942;
      }

      .compact-pill input,
      .compact-pill select {
        font-size: 0.85rem;
      }

      .input-pill input::placeholder {
        color: #64748b;
        font-weight: 500;
      }

      .id-mode-badge {
        font-size: 0.68rem;
        font-weight: 700;
        padding: 0.15rem 0.48rem;
        border-radius: 999px;
        background: #e0f2fe;
        color: #0369a1;
        flex-shrink: 0;
      }

      .icon-action-btn {
        border: none;
        background: transparent;
        padding: 0.22rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        border-radius: 8px;
        flex-shrink: 0;
        transition: background-color 0.15s ease, color 0.15s ease;
      }

      .eye-toggle {
        color: #0058b8;
      }

      .eye-toggle:hover {
        background: rgba(0, 88, 184, 0.08);
      }

      .subtle-clear {
        color: #94a3b8;
      }

      .subtle-clear:hover {
        color: #475569;
        background: #f1f5f9;
      }

      /* CHIPS DE DOMINIO DE CORREO */
      .domain-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        margin-top: 0.12rem;
      }

      .domain-chip {
        border: 1px solid #bae6fd;
        background: #f0f9ff;
        color: #0369a1;
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.18rem 0.52rem;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .domain-chip:hover {
        background: #0284c7;
        color: #ffffff;
        border-color: #0284c7;
      }

      .field-feedback {
        margin: 0;
        font-size: 0.73rem;
        font-weight: 600;
        padding-left: 0.2rem;
        line-height: 1.25;
      }

      .error-text {
        color: #dc2626;
      }

      .warn-text {
        color: #b45309;
      }

      .inline-suggest-btn {
        border: none;
        background: #fef3c7;
        color: #92400e;
        font-size: 0.7rem;
        font-weight: 700;
        padding: 0.08rem 0.4rem;
        border-radius: 6px;
        cursor: pointer;
        margin-left: 0.2rem;
      }

      /* FORTALEZA DE CONTRASEÑA */
      .strength-meter-wrap {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        margin-top: 0.12rem;
      }

      .strength-bars {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.28rem;
      }

      .strength-seg {
        height: 5px;
        border-radius: 999px;
        background: #e2e8f0;
        transition: background-color 0.2s ease;
      }

      .strength-seg.active[data-level='weak'] {
        background: #ef4444;
      }
      .strength-seg.active[data-level='fair'] {
        background: #f59e0b;
      }
      .strength-seg.active[data-level='good'] {
        background: #0ea5e9;
      }
      .strength-seg.active[data-level='strong'] {
        background: #10b981;
      }

      .strength-label {
        font-size: 0.72rem;
        font-weight: 700;
      }
      .strength-label[data-level='weak'] {
        color: #dc2626;
      }
      .strength-label[data-level='fair'] {
        color: #b45309;
      }
      .strength-label[data-level='good'] {
        color: #0284c7;
      }
      .strength-label[data-level='strong'] {
        color: #059669;
      }

      .pwd-rules-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.28rem;
      }

      .rule-chip {
        font-size: 0.68rem;
        font-weight: 600;
        padding: 0.1rem 0.42rem;
        border-radius: 999px;
        background: #f1f5f9;
        color: #64748b;
        border: 1px solid #e2e8f0;
      }

      .rule-chip.met {
        background: #ecfdf5;
        color: #047857;
        border-color: #a7f3d0;
      }

      /* BOTÓN PRIMARIO AZUL PREDISALUD */
      .btn-predi-primary {
        width: 100%;
        height: 48px;
        margin-top: 0.18rem;
        border: none;
        border-radius: 13px;
        background: linear-gradient(180deg, #0a96ff 0%, #0077e6 100%);
        color: #ffffff;
        font-family: 'Inter', sans-serif;
        font-size: 1.01rem;
        font-weight: 700;
        letter-spacing: -0.01em;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.55rem;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0, 126, 242, 0.28);
        transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
      }

      .btn-predi-primary:hover:not(:disabled) {
        filter: brightness(1.04);
        transform: translateY(-1px);
        box-shadow: 0 10px 24px rgba(0, 126, 242, 0.35);
      }

      .btn-predi-primary:disabled {
        opacity: 0.65;
        cursor: not-allowed;
      }

      .spinner {
        width: 17px;
        height: 17px;
        border: 2.4px solid rgba(255, 255, 255, 0.38);
        border-top-color: #ffffff;
        border-radius: 50%;
        animation: spin 0.75s linear infinite;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }

      /* SEPARADOR SOCIAL Y BOTONES GOOGLE / MICROSOFT */
      .social-divider {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        margin: 0.15rem 0 0.05rem;
        color: #0f2942;
        font-size: 0.88rem;
        font-weight: 500;
      }

      .social-divider::before,
      .social-divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: #cbd5e1;
      }

      .social-row {
        display: flex;
        justify-content: center;
        gap: 1.25rem;
      }

      .social-card-btn {
        width: 58px;
        height: 52px;
        border-radius: 14px;
        background: #ffffff;
        border: 1px solid #edf2f7;
        box-shadow: 0 6px 18px rgba(15, 41, 66, 0.08);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.16s ease, box-shadow 0.16s ease;
      }

      .social-card-btn:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 22px rgba(15, 41, 66, 0.13);
      }

      /* DRAWER DE ACCESO DEMOSTRATIVO RÁPIDO */
      .quick-demo-drawer {
        background: #ffffff;
        border: 1px solid #bae6fd;
        border-radius: 12px;
        padding: 0.7rem 0.85rem;
        font-size: 0.78rem;
        box-shadow: 0 6px 16px rgba(2, 132, 199, 0.08);
      }

      .drawer-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        color: #0f2942;
        margin-bottom: 0.2rem;
      }

      .drawer-close {
        border: none;
        background: transparent;
        font-size: 1.1rem;
        cursor: pointer;
        color: #64748b;
        line-height: 1;
      }

      .quick-demo-drawer p {
        margin: 0 0 0.5rem;
        color: #475569;
      }

      .drawer-btns {
        display: flex;
        gap: 0.45rem;
        flex-wrap: wrap;
      }

      .demo-chip-btn {
        flex: 1;
        border: 1px solid #0284c7;
        background: #f0f9ff;
        color: #0369a1;
        font-weight: 700;
        font-size: 0.75rem;
        padding: 0.38rem 0.6rem;
        border-radius: 8px;
        cursor: pointer;
      }

      .demo-chip-btn.alt {
        border-color: #00a878;
        background: #ecfdf5;
        color: #047857;
      }

      /* PIE DE ENLACES: OLVIDASTE TU CONTRASEÑA + CREAR CUENTA */
      .auth-links-footer {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.55rem;
        margin-top: 0.1rem;
      }

      .forgot-link-btn {
        border: none;
        background: transparent;
        color: #004da8;
        font-family: 'Inter', sans-serif;
        font-size: 0.9rem;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }

      .forgot-link-btn:hover {
        color: #0077e6;
      }

      .register-cta-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        font-size: 0.87rem;
        color: #334155;
      }

      .compact-cta {
        margin-top: 0.08rem;
      }

      .create-account-btn {
        border: none;
        background: transparent;
        color: #00a376;
        font-family: 'Inter', sans-serif;
        font-size: 0.89rem;
        font-weight: 800;
        cursor: pointer;
        padding: 0.1rem 0.25rem;
        text-decoration: none;
      }

      .create-account-btn:hover {
        color: #0077e6;
        text-decoration: underline;
      }

      /* CABECERA COMPACTA DE REGISTRO / RECUPERACIÓN */
      .section-pill-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: #eaf4fc;
        border: 1px solid #cbe4f9;
        padding: 0.36rem 0.75rem;
        border-radius: 10px;
      }

      .section-pill-title {
        font-size: 0.8rem;
        font-weight: 700;
        color: #0058b8;
      }

      .back-inline-link {
        border: none;
        background: transparent;
        color: #0284c7;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
      }

      .recovery-copy {
        text-align: center;
      }

      .recovery-copy h2 {
        margin: 0 0 0.35rem;
        font-size: 1.2rem;
        color: #0f2942;
      }

      .recovery-copy p {
        margin: 0;
        font-size: 0.86rem;
        color: #475569;
      }

      /* OLAS INFERIORES DE PUNTA A PUNTA */
      .predi-waves {
        position: absolute;
        left: 0;
        right: 0;
        bottom: -1px;
        height: 88px;
        pointer-events: none;
        z-index: 3;
      }

      .predi-waves svg {
        width: 100%;
        height: 100%;
        display: block;
      }

      @media (max-width: 900px) {
        .predi-card {
          grid-template-columns: 1fr;
          max-width: 500px;
        }
        .predi-hero {
          max-height: 360px;
          padding-bottom: 0;
        }
        .hero-artwork {
          max-height: 360px;
          object-fit: contain;
        }
        .predi-form-pane {
          padding: 1.6rem 1.5rem 4.5rem;
        }
        .two-col-row {
          grid-template-columns: 1fr;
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
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly commonDomains = [
    'salud-infantil.gob.pe',
    'minsa.gob.pe',
    'gmail.com',
    'outlook.com',
  ];

  readonly mode = signal<AuthMode>('login');
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly infoMsg = signal<string | null>(null);
  readonly centers = signal<HealthCenter[]>([]);

  readonly focusedField = signal<string | null>(null);
  readonly showLoginPassword = signal(false);
  readonly showRegisterPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly capsLockActive = signal(false);
  readonly socialHelperProvider = signal<string | null>(null);
  readonly usernameManuallyEdited = signal(false);

  readonly emailTaken = signal(false);
  readonly usernameTaken = signal(false);
  readonly suggestedUsername = signal<string | null>(null);

  readonly loginIdentifierValue = signal('');
  readonly registerEmailValue = signal('');
  readonly registerPasswordValue = signal('');

  readonly loginForm = this.fb.nonNullable.group({
    identifier: ['', [identifierValidator]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly registerForm = this.fb.nonNullable.group(
    {
      nombre_completo: ['', [Validators.required, Validators.minLength(2)]],
      username: ['', [optionalUsernameValidator]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [strongPasswordValidator]],
      confirmPassword: ['', [Validators.required]],
      perfil_tipo: ['personal_salud' as 'personal_salud' | 'nutricion' | 'familia'],
      centro_salud_id: [''],
    },
    { validators: [passwordMatchGroupValidator] }
  );

  readonly forgotForm = this.fb.nonNullable.group({
    identifier: ['', [identifierValidator]],
  });

  readonly isEmailIdentifier = computed(() => this.loginIdentifierValue().includes('@'));

  readonly loginDomainSuggestions = computed(() =>
    this.computeDomainSuggestions(this.loginIdentifierValue())
  );

  readonly registerDomainSuggestions = computed(() =>
    this.computeDomainSuggestions(this.registerEmailValue())
  );

  readonly passwordChecks = computed(() => {
    const pwd = this.registerPasswordValue();
    return {
      minLen: pwd.length >= 8,
      hasAlpha: /[a-zA-Z]/.test(pwd),
      hasDigit: /\d/.test(pwd),
      hasSpecial: /[^a-zA-Z0-9\s]/.test(pwd),
    };
  });

  readonly passwordStrength = computed(() => {
    const pwd = this.registerPasswordValue();
    const checks = this.passwordChecks();
    let score = 0;
    if (checks.minLen) score++;
    if (checks.hasAlpha && /[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) {
      score++;
    } else if (checks.hasAlpha && checks.hasDigit) {
      score++;
    }
    if (checks.hasDigit && checks.minLen) score++;
    if (checks.hasSpecial || pwd.length >= 12) score++;

    score = Math.min(4, Math.max(pwd.length > 0 ? 1 : 0, score));
    const map: Record<number, { level: string; label: string }> = {
      0: { level: 'weak', label: '' },
      1: { level: 'weak', label: 'Débil' },
      2: { level: 'fair', label: 'Regular' },
      3: { level: 'good', label: 'Segura' },
      4: { level: 'strong', label: 'Muy fuerte' },
    };
    return { score, ...map[score] };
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

  setMode(nextMode: AuthMode): void {
    this.errorMsg.set(null);
    this.infoMsg.set(null);
    this.socialHelperProvider.set(null);
    this.mode.set(nextMode);
  }

  toggleLoginPassword(): void {
    this.showLoginPassword.update((v) => !v);
  }

  checkCapsLock(event: KeyboardEvent): void {
    if (typeof event.getModifierState === 'function') {
      this.capsLockActive.set(event.getModifierState('CapsLock'));
    }
  }

  hasPasswordEdgeSpaces(val: string): boolean {
    return val.length > 0 && val.trim() !== val;
  }

  onLoginIdentifierInput(): void {
    const raw = this.loginForm.controls.identifier.value;
    const noSpaces = raw.replace(/\s+/g, '');
    if (noSpaces !== raw) {
      this.loginForm.controls.identifier.setValue(noSpaces, { emitEvent: false });
    }
    this.loginIdentifierValue.set(noSpaces);
  }

  onLoginIdentifierBlur(): void {
    this.focusedField.set(null);
    const cleaned = this.loginForm.controls.identifier.value.trim().toLowerCase();
    this.loginForm.controls.identifier.setValue(cleaned);
    this.loginIdentifierValue.set(cleaned);
  }

  clearLoginIdentifier(): void {
    this.loginForm.controls.identifier.setValue('');
    this.loginIdentifierValue.set('');
  }

  onRegisterNameInput(): void {
    if (this.errorMsg()) this.errorMsg.set(null);
  }

  onRegisterNameBlur(): void {
    this.focusedField.set(null);
    const cleaned = this.registerForm.controls.nombre_completo.value
      .trim()
      .replace(/\s+/g, ' ');
    this.registerForm.controls.nombre_completo.setValue(cleaned);
  }

  onRegisterUsernameInput(): void {
    if (this.errorMsg()) this.errorMsg.set(null);
    this.usernameTaken.set(false);
    const raw = this.registerForm.controls.username.value;
    if (!raw.trim()) {
      this.usernameManuallyEdited.set(false);
      this.registerForm.controls.username.setValue('');
      return;
    }
    this.usernameManuallyEdited.set(true);
    const sanitized = sanitizeUsername(raw);
    if (sanitized !== raw) {
      this.registerForm.controls.username.setValue(sanitized);
    }
  }

  onRegisterUsernameBlur(): void {
    this.focusedField.set(null);
    const cleaned = sanitizeUsername(this.registerForm.controls.username.value).replace(
      /^[._-]+|[._-]+$/g,
      ''
    );
    this.registerForm.controls.username.setValue(cleaned);
    if (cleaned.length >= 3 && typeof this.authService.checkAvailability === 'function') {
      this.authService.checkAvailability({ username: cleaned }).subscribe({
        next: (res) => {
          this.usernameTaken.set(!res.username_available);
          this.suggestedUsername.set(res.suggested_username ?? null);
        },
        error: () => {
          this.usernameTaken.set(false);
        },
      });
    }
  }

  acceptSuggestedUsername(): void {
    const suggested = this.suggestedUsername();
    if (!suggested) return;
    this.registerForm.controls.username.setValue(suggested);
    this.usernameTaken.set(false);
    this.suggestedUsername.set(null);
  }

  onRegisterEmailInput(): void {
    if (this.errorMsg()) this.errorMsg.set(null);
    this.emailTaken.set(false);
    const raw = this.registerForm.controls.email.value.replace(/\s+/g, '');
    if (raw !== this.registerForm.controls.email.value) {
      this.registerForm.controls.email.setValue(raw);
    }
    this.registerEmailValue.set(raw);

    if (!this.usernameManuallyEdited() && raw.includes('@')) {
      const prefix = sanitizeUsername(raw.split('@')[0]).replace(/^[._-]+|[._-]+$/g, '');
      if (prefix.length >= 3) {
        this.registerForm.controls.username.setValue(prefix);
      }
    }
  }

  onRegisterEmailBlur(): void {
    this.focusedField.set(null);
    const cleaned = this.registerForm.controls.email.value.trim().toLowerCase();
    this.registerForm.controls.email.setValue(cleaned);
    this.registerEmailValue.set(cleaned);

    if (
      EMAIL_REGEX.test(cleaned) &&
      typeof this.authService.checkAvailability === 'function'
    ) {
      this.authService.checkAvailability({ email: cleaned }).subscribe({
        next: (res) => {
          this.emailTaken.set(!res.email_available);
          if (
            !this.usernameManuallyEdited() &&
            res.suggested_username &&
            !this.registerForm.controls.username.value
          ) {
            this.registerForm.controls.username.setValue(res.suggested_username);
          }
        },
        error: () => {
          this.emailTaken.set(false);
        },
      });
    }
  }

  onRegisterPasswordInput(): void {
    if (this.errorMsg()) this.errorMsg.set(null);
    this.registerPasswordValue.set(this.registerForm.controls.password.value);
    this.registerForm.updateValueAndValidity();
  }

  applyDomainSuggestion(target: 'login' | 'register', fullSuggestion: string): void {
    if (target === 'login') {
      this.loginForm.controls.identifier.setValue(fullSuggestion);
      this.loginIdentifierValue.set(fullSuggestion);
    } else {
      this.registerForm.controls.email.setValue(fullSuggestion);
      this.registerEmailValue.set(fullSuggestion);
      this.onRegisterEmailInput();
    }
  }

  private computeDomainSuggestions(value: string): string[] {
    const atIndex = value.indexOf('@');
    if (atIndex < 1) return [];
    const local = value.slice(0, atIndex);
    const partialDomain = value.slice(atIndex + 1).toLowerCase();
    const matches = this.commonDomains
      .filter((d) => d.startsWith(partialDomain) && d !== partialDomain)
      .map((d) => `${local}@${d}`);
    return matches.slice(0, 3);
  }

  isControlInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  getIdentifierErrorMessage(control: AbstractControl): string {
    if (control.hasError('required')) {
      return 'Ingresa tu usuario o correo electrónico.';
    }
    if (control.hasError('invalidEmail')) {
      return 'Formato de correo inválido (ej. usuario@salud.gob.pe).';
    }
    if (control.hasError('minUsername')) {
      return 'El usuario debe tener al menos 3 caracteres.';
    }
    return 'Usa letras, números, puntos (.) o guiones (-).';
  }

  getRegisterPasswordError(): string {
    const ctrl = this.registerForm.controls.password;
    if (ctrl.hasError('required')) {
      return 'Ingresa una contraseña para tu cuenta.';
    }
    const missing: string[] = [];
    if (ctrl.hasError('minlength')) missing.push('mínimo 8 caracteres');
    if (ctrl.hasError('missingAlpha')) missing.push('al menos una letra');
    if (ctrl.hasError('missingDigit')) missing.push('al menos un número');
    return `La contraseña requiere ${missing.join(', ')}.`;
  }

  private buildRegisterValidationSummary(): string {
    const f = this.registerForm.controls;
    if (f.nombre_completo.invalid) {
      return 'Por favor ingresa tu nombre completo (mínimo 2 caracteres).';
    }
    if (f.username.invalid) {
      return 'El usuario opcional debe tener al menos 3 caracteres válidos o dejarse en blanco.';
    }
    if (f.email.invalid) {
      return 'Ingresa un correo electrónico válido (ej. nombre@dominio.pe).';
    }
    if (f.password.invalid) {
      return this.getRegisterPasswordError();
    }
    if (f.confirmPassword.invalid || this.registerForm.hasError('passwordMismatch')) {
      return 'Confirma tu contraseña asegurándote de que ambos campos coincidan.';
    }
    return 'Revisa los campos resaltados antes de crear tu cuenta.';
  }

  private focusFirstInvalidControl(): void {
    const el = this.hostEl.nativeElement.querySelector<HTMLInputElement>(
      '.input-pill.invalid input'
    );
    el?.focus();
  }

  private extractBackendError(err: unknown, fallback: string): string {
    const httpErr = err as HttpErrorResponse | undefined;
    if (httpErr?.status === 0) {
      return 'No fue posible conectar con el servidor de PrediSalud (puerto 8000). Verifica que el backend esté activo.';
    }
    const payload = httpErr?.error;
    if (typeof payload?.message === 'string' && payload.message.trim()) {
      return payload.message;
    }
    if (Array.isArray(payload?.details) && payload.details.length > 0) {
      const firstMsg = payload.details[0]?.message;
      if (typeof firstMsg === 'string' && firstMsg.trim()) {
        return firstMsg;
      }
    }
    if (typeof payload?.detail === 'string' && payload.detail.trim()) {
      return payload.detail;
    }
    return fallback;
  }

  openSocialQuickAccess(provider: string): void {
    this.errorMsg.set(null);
    this.infoMsg.set(null);
    this.socialHelperProvider.update((curr) => (curr === provider ? null : provider));
  }

  loginWithDemo(kind: 'staff' | 'admin'): void {
    this.socialHelperProvider.set(null);
    const creds =
      kind === 'staff'
        ? { identifier: 'medico@salud-infantil.gob.pe', password: 'Salud2026!Secure' }
        : { identifier: 'admin@salud-infantil.gob.pe', password: 'Admin2026!Secure' };

    this.loginForm.patchValue(creds);
    this.loginIdentifierValue.set(creds.identifier);
    this.submitLogin();
  }

  submitLogin(): void {
    const cleanId = this.loginForm.controls.identifier.value.trim().toLowerCase();
    this.loginForm.controls.identifier.setValue(cleanId);
    this.loginIdentifierValue.set(cleanId);

    this.loginForm.markAllAsTouched();
    if (this.loginForm.invalid) {
      this.errorMsg.set(
        this.loginForm.controls.identifier.invalid
          ? this.getIdentifierErrorMessage(this.loginForm.controls.identifier)
          : 'Ingresa tu contraseña (mínimo 6 caracteres).'
      );
      setTimeout(() => this.focusFirstInvalidControl(), 0);
      return;
    }

    this.loading.set(true);
    this.errorMsg.set(null);
    this.infoMsg.set(null);
    const { identifier, password } = this.loginForm.getRawValue();

    this.authService.login(identifier, password).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(
          this.extractBackendError(
            err,
            'Usuario, correo electrónico o contraseña incorrectos.'
          )
        );
      },
    });
  }

  submitRegister(): void {
    // Normalizar posibles valores autocompletados por el navegador antes de validar
    const cleanName = this.registerForm.controls.nombre_completo.value
      .trim()
      .replace(/\s+/g, ' ');
    const cleanEmail = this.registerForm.controls.email.value.trim().toLowerCase();
    const rawUser = this.registerForm.controls.username.value.trim();
    const cleanUser = rawUser
      ? sanitizeUsername(rawUser).replace(/^[._-]+|[._-]+$/g, '')
      : '';

    this.registerForm.patchValue({
      nombre_completo: cleanName,
      email: cleanEmail,
      username: cleanUser,
    });
    this.registerEmailValue.set(cleanEmail);
    this.registerPasswordValue.set(this.registerForm.controls.password.value);
    this.registerForm.updateValueAndValidity();
    this.registerForm.markAllAsTouched();

    if (this.registerForm.invalid) {
      this.errorMsg.set(this.buildRegisterValidationSummary());
      setTimeout(() => this.focusFirstInvalidControl(), 0);
      return;
    }

    this.loading.set(true);
    this.errorMsg.set(null);
    this.infoMsg.set(null);
    const val = this.registerForm.getRawValue();

    const roleMap: Record<
      string,
      { rol: 'personal_salud' | 'usuario'; especialidad: string }
    > = {
      personal_salud: {
        rol: 'personal_salud',
        especialidad: 'Enfermería CRED y Prevención Infantil',
      },
      nutricion: {
        rol: 'personal_salud',
        especialidad: 'Nutrición Pediátrica y Comunitaria',
      },
      familia: {
        rol: 'usuario',
        especialidad: 'Familia / Seguimiento Preventivo en Hogar',
      },
    };
    const selectedProfile = roleMap[val.perfil_tipo] ?? roleMap['personal_salud'];

    this.authService
      .register({
        email: val.email.trim().toLowerCase(),
        username: val.username.trim() ? val.username.trim().toLowerCase() : null,
        username_auto: !this.usernameManuallyEdited(),
        nombre_completo: val.nombre_completo.trim(),
        password: val.password,
        rol: selectedProfile.rol,
        especialidad: selectedProfile.especialidad,
        centro_salud_id: val.centro_salud_id ? val.centro_salud_id : null,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.infoMsg.set('¡Cuenta creada con éxito! Ingresando a PrediSalud...');
          void this.router.navigateByUrl('/dashboard');
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMsg.set(
            this.extractBackendError(
              err,
              'No se pudo crear la cuenta. Verifica los datos ingresados.'
            )
          );
        },
      });
  }

  submitForgot(): void {
    this.forgotForm.markAllAsTouched();
    if (this.forgotForm.invalid) {
      this.errorMsg.set(this.getIdentifierErrorMessage(this.forgotForm.controls.identifier));
      return;
    }

    this.loading.set(true);
    this.errorMsg.set(null);
    this.infoMsg.set(null);
    const { identifier } = this.forgotForm.getRawValue();

    this.authService.requestPasswordRecovery(identifier).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.infoMsg.set(res.message);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(
          this.extractBackendError(
            err,
            'No fue posible procesar la solicitud en este momento.'
          )
        );
      },
    });
  }
}
