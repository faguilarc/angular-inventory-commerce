import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-no-access',
  imports: [MatIconModule, MatButtonModule, RouterLink],
  template: `
    <div class="no-access">
      <mat-icon class="big">block</mat-icon>
      <h1>Acceso denegado</h1>
      <p>
        Tu rol (<strong>{{ auth.role()?.name ?? 'sin rol' }}</strong>) no tiene permiso para
        ver esta sección.
      </p>
      <div class="row">
        <button mat-stroked-button routerLink="/dashboard">
          <mat-icon>dashboard</mat-icon> Ir al dashboard
        </button>
        <button mat-button (click)="switchUser()">
          <mat-icon>logout</mat-icon> Cambiar de usuario
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .no-access {
        max-width: 460px; margin: 8vh auto; text-align: center; background: #fff;
        border-radius: 14px; box-shadow: 0 4px 18px rgba(16, 32, 52, 0.1); padding: 36px 24px;
      }
      .big { font-size: 56px; width: 56px; height: 56px; color: #c62828; }
      h1 { font-size: 21px; color: #1a2636; margin: 12px 0 6px; }
      p { color: #5c7386; font-size: 14px; margin: 0 0 20px; }
      .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    `,
  ],
})
export class NoAccessComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected switchUser(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
