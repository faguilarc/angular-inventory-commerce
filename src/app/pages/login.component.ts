import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../auth.service';

interface DemoAccount { username: string; password: string; label: string; icon: string; }

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatTooltipModule,
  ],
  template: `
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-head">
          <mat-icon class="logo">storefront</mat-icon>
          <div>
            <h1>Gestión Comercial</h1>
            <p>Inicia sesión para continuar</p>
          </div>
        </div>

        <form (ngSubmit)="submit()">
          <mat-form-field appearance="outline">
            <mat-label>Usuario</mat-label>
            <input matInput [(ngModel)]="username" name="username" autocomplete="username" required />
            <mat-icon matPrefix>person</mat-icon>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              [type]="showPass() ? 'text' : 'password'"
              [(ngModel)]="password"
              name="password"
              autocomplete="current-password"
              required
            />
            <mat-icon matPrefix>lock</mat-icon>
            <button
              mat-icon-button
              matSuffix
              type="button"
              (click)="showPass.set(!showPass())"
              [attr.aria-label]="showPass() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
            >
              <mat-icon>{{ showPass() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
          </mat-form-field>

          @if (error) {
            <p class="login-error" role="alert">{{ error }}</p>
          }

          <button mat-flat-button color="primary" class="login-btn" type="submit">
            <mat-icon>login</mat-icon> Entrar
          </button>
        </form>

        <div class="divider"><span>demo · cuentas rápidas</span></div>
        <div class="demo-row">
          @for (acc of demo; track acc.username) {
            <button
              mat-stroked-button
              type="button"
              (click)="quick(acc)"
              [matTooltip]="'Entrar como ' + acc.label"
            >
              <mat-icon>{{ acc.icon }}</mat-icon>
              {{ acc.label }}
            </button>
          }
        </div>
        <p class="demo-hint">Contraseñas: usuario + “123” (admin123 · gerente123 · cajero123 · almacen123)</p>
      </div>
    </div>
  `,
  styles: [
    `
      .login-wrap { min-height: calc(100vh - 140px); display: grid; place-items: center; padding: 12px; }
      .login-card {
        width: 100%; max-width: 430px; background: #fff; border-radius: 14px;
        box-shadow: 0 6px 24px rgba(16, 32, 52, 0.12); padding: 26px 24px;
      }
      .login-head { display: flex; gap: 12px; align-items: center; margin-bottom: 18px; }
      .logo { font-size: 40px; width: 40px; height: 40px; color: #1565c0; }
      h1 { font-size: 20px; margin: 0; color: #1a2636; }
      p { margin: 2px 0 0; color: #6b8599; font-size: 13px; }
      form { display: flex; flex-direction: column; gap: 4px; }
      mat-form-field { width: 100%; }
      .login-error { color: #c62828; font-size: 13px; margin: 0 0 6px; }
      .login-btn { height: 44px; font-size: 15px; }
      .divider { display: flex; align-items: center; gap: 10px; margin: 18px 0 12px; color: #8a9bab; font-size: 11px; }
      .divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: #e3eaf1; }
      .demo-row { display: flex; flex-wrap: wrap; gap: 8px; }
      .demo-row button { flex: 1 1 45%; font-size: 12px; }
      .demo-hint { margin-top: 14px; font-size: 11px; color: #9fb0bf; text-align: center; }
    `,
  ],
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected username = '';
  protected password = '';
  protected error = '';
  protected readonly showPass = signal(false);

  protected readonly demo: DemoAccount[] = [
    { username: 'admin', password: 'admin123', label: 'Administrador', icon: 'admin_panel_settings' },
    { username: 'gerente', password: 'gerente123', label: 'Gerente', icon: 'work' },
    { username: 'cajero', password: 'cajero123', label: 'Cajero', icon: 'point_of_sale' },
    { username: 'almacen', password: 'almacen123', label: 'Almacenista', icon: 'inventory_2' },
  ];

  protected submit(): void {
    const res = this.auth.login(this.username, this.password);
    if (res.ok) this.router.navigateByUrl('/dashboard');
    else this.error = res.error ?? 'No se pudo iniciar sesión.';
  }

  protected quick(acc: DemoAccount): void {
    this.username = acc.username;
    this.password = acc.password;
    this.submit();
  }
}
