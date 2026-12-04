import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ScreeningComponent } from './features/screening/screening.component';
import { HistoryComponent } from './features/history/history.component';
import { EducationComponent } from './features/education/education.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard],
  },
  {
    path: 'tamizaje',
    component: ScreeningComponent,
    canActivate: [authGuard],
  },
  {
    path: 'historial',
    component: HistoryComponent,
    canActivate: [authGuard],
  },
  {
    path: 'educacion',
    component: EducationComponent,
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];
