import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ADMIN_ROLE_ID,
  ALL_PERMISSIONS,
  DataService,
  PERMISSION_LABELS,
  Permission,
  Role,
} from '../data.service';

@Component({
  selector: 'app-roles',
  imports: [CommonModule, MatButtonModule, MatCheckboxModule, MatIconModule, MatSnackBarModule, MatTooltipModule],
  template: `
    <div class="page">
      <div class="page-head">
        <h1><mat-icon>admin_panel_settings</mat-icon> Roles y permisos</h1>
      </div>

      <div class="roles-grid">
        @for (role of ds.roles(); track role.id) {
          <div class="card role-card">
            <h2 class="card-title">
              {{ role.name }}
              <span class="chip neutral">{{ usersInRole(role.id) }} usuario(s)</span>
              @if (role.id === adminRoleId) {
                <mat-icon class="lock" matTooltip="Rol bloqueado: siempre todos los permisos">lock</mat-icon>
              }
            </h2>

            <div class="perm-list">
              @for (p of permissions; track p) {
                <mat-checkbox
                  [checked]="current(role).includes(p)"
                  [disabled]="role.id === adminRoleId"
                  (change)="toggle(role, p, $event.checked)"
                >
                  {{ labels[p] }}
                </mat-checkbox>
              }
            </div>

            @if (role.id === adminRoleId) {
              <p class="empty">Este rol tiene acceso total y no puede editarse.</p>
            } @else {
              <div class="role-actions">
                <button
                  mat-flat-button
                  color="primary"
                  [disabled]="!dirty(role)"
                  (click)="save(role)"
                >
                  <mat-icon>save</mat-icon> Guardar cambios
                </button>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .roles-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 16px; }
      .role-card .lock { margin-left: auto; color: #8a9bab; }
      .perm-list { display: flex; flex-direction: column; gap: 2px; }
      .role-actions { margin-top: 12px; }
    `,
  ],
})
export class RolesComponent {
  protected readonly ds = inject(DataService);
  private readonly sb = inject(MatSnackBar);

  protected readonly permissions = ALL_PERMISSIONS;
  protected readonly labels = PERMISSION_LABELS;
  protected readonly adminRoleId = ADMIN_ROLE_ID;
  protected readonly edits = signal<Record<number, Permission[]>>({});

  protected current(role: Role): Permission[] {
    return this.edits()[role.id] ?? role.permissions;
  }

  protected toggle(role: Role, p: Permission, checked: boolean): void {
    const cur = this.current(role);
    const next = checked
      ? cur.includes(p)
        ? cur
        : [...cur, p]
      : cur.filter(x => x !== p);
    this.edits.update(e => ({ ...e, [role.id]: next }));
  }

  protected dirty(role: Role): boolean {
    const e = this.edits()[role.id];
    if (!e) return false;
    const cur = role.permissions;
    return e.length !== cur.length || e.some(p => !cur.includes(p));
  }

  protected save(role: Role): void {
    const result = this.ds.saveRolePermissions({ ...role, permissions: this.current(role) });
    if (result.ok) {
      this.edits.update(e => {
        const copy = { ...e };
        delete copy[role.id];
        return copy;
      });
      this.sb.open(`Permisos de "${role.name}" actualizados`, 'OK', { duration: 2500 });
    } else {
      this.sb.open(result.error ?? 'No se pudo guardar', 'Cerrar', { duration: 3500 });
    }
  }

  protected usersInRole(roleId: number): number {
    return this.ds.users().filter(u => u.roleId === roleId).length;
  }
}
