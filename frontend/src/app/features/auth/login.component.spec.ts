import { render, screen, fireEvent } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';
import { ClinicalApiService } from '../../core/services/clinical-api.service';

describe('LoginComponent (Diseño PrediSalud + Crear Cuenta + Campos Mejorados)', () => {
  const createMocks = () => {
    const mockAuth = {
      isAuthenticated: jest.fn().mockReturnValue(false),
      login: jest.fn().mockReturnValue(
        of({
          access_token: 'jwt-test-token',
          token_type: 'bearer',
          expires_in_minutes: 480,
          user: {
            id: 'u-1',
            email: 'medico@salud-infantil.gob.pe',
            username: 'medico',
            rol: 'personal_salud',
            especialidad: 'CRED',
            activo: true,
            created_at: '2026-12-05T00:00:00Z',
          },
        })
      ),
      register: jest.fn().mockReturnValue(
        of({
          access_token: 'jwt-reg-token',
          token_type: 'bearer',
          expires_in_minutes: 480,
          user: {
            id: 'u-2',
            email: 'ana@minsa.gob.pe',
            username: 'ana',
            nombre_completo: 'Lic. Ana Quispe',
            rol: 'personal_salud',
            especialidad: 'Enfermería CRED y Prevención Infantil',
            activo: true,
            created_at: '2026-12-05T00:00:00Z',
          },
        })
      ),
      checkAvailability: jest.fn().mockReturnValue(
        of({
          email_available: true,
          username_available: true,
          suggested_username: 'ana.quispe',
        })
      ),
      requestPasswordRecovery: jest.fn().mockReturnValue(
        of({
          status: 'sent',
          message: 'Instrucciones enviadas al correo registrado.',
        })
      ),
    };

    const mockApi = {
      getHealthCenters: jest.fn().mockReturnValue(of([])),
    };

    return { mockAuth, mockApi };
  };

  it('renderiza identidad PrediSalud, autocompletado de dominio, alternancia de contraseña e inicio de sesión por usuario', async () => {
    const { mockAuth, mockApi } = createMocks();
    await render(LoginComponent, {
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    expect(screen.getByText('Predi')).toBeInTheDocument();
    expect(screen.getByText('Salud')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Iniciar Sesión/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Crear Cuenta/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /¿Olvidaste tu contraseña\?/i })).toBeInTheDocument();

    const idInput = screen.getByPlaceholderText(/Usuario o correo electrónico/i);
    fireEvent.input(idInput, { target: { value: 'medico@m' } });
    expect(screen.getByRole('button', { name: 'medico@minsa.gob.pe' })).toBeInTheDocument();

    fireEvent.input(idInput, { target: { value: 'medico' } });
    expect(screen.getByText('Usuario')).toBeInTheDocument();

    const passInput = screen.getByPlaceholderText('Contraseña') as HTMLInputElement;
    expect(passInput.type).toBe('password');

    const eyeBtn = screen.getByRole('button', { name: /Mostrar contraseña/i });
    fireEvent.click(eyeBtn);
    expect(passInput.type).toBe('text');

    fireEvent.input(passInput, { target: { value: 'Salud2026!Secure' } });
    fireEvent.click(screen.getByRole('button', { name: /^Iniciar Sesión$/i }));

    expect(mockAuth.login).toHaveBeenCalledWith('medico', 'Salud2026!Secure');
  });

  it('muestra retroalimentación clara si falta algún dato al pulsar Crear Cuenta y registra exitosamente cuando es válido', async () => {
    const { mockAuth, mockApi } = createMocks();
    await render(LoginComponent, {
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: ClinicalApiService, useValue: mockApi },
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /Crear Cuenta/i }));

    // Clic en Crear Cuenta con formulario vacío muestra alerta clara (nunca falla en silencio)
    fireEvent.click(screen.getByRole('button', { name: /^Crear Cuenta$/i }));
    expect(
      screen.getByText(/Por favor ingresa tu nombre completo/i)
    ).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText(/Nombre completo/i), {
      target: { value: 'Lic. Ana Quispe' },
    });

    const emailInput = screen.getByLabelText(/Correo electrónico/i);
    fireEvent.input(emailInput, { target: { value: 'ana.quispe@minsa.gob.pe' } });

    const userInput = screen.getByLabelText(/^Usuario/i) as HTMLInputElement;
    expect(userInput.value).toBe('ana.quispe');

    const regPass = screen.getByLabelText(/^Contraseña segura$/i);
    fireEvent.input(regPass, { target: { value: 'PrediSalud2026!' } });
    expect(screen.getByText('Muy fuerte')).toBeInTheDocument();

    const confirmPass = screen.getByLabelText(/Confirmar contraseña/i);
    fireEvent.input(confirmPass, { target: { value: 'PrediSalud2026!' } });

    fireEvent.click(screen.getByRole('button', { name: /^Crear Cuenta$/i }));

    expect(mockAuth.register).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ana.quispe@minsa.gob.pe',
        username: 'ana.quispe',
        username_auto: true,
        nombre_completo: 'Lic. Ana Quispe',
      })
    );
  });
});
