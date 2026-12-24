import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DataService, User } from '../data.service';
import { ConfirmDialog } from '../confirm-dialog';

@Component({
  selector: 'app-user-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.user ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <mat-dialog-content>
      <div class="dlg-form">
        <mat-form-field appearance="outline">
          <mat-label>Usuario</mat-label>
          <input matInput [(ngModel)]="username" autocomplete="off" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Nombre completo</mat-label>
          <input matInput [(ngModel)]="fullName" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Contraseña</mat-label>
          <input matInput [(ngModel)]="password" autocomplete="new-password" />
          <mat-hint>Mínimo 4 caracteres (demo sin cifrado)</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Rol</mat-label>
          <mat-select [(ngModel)]="roleId">
            @for (r of ds.roles(); track r.id) {
              <mat-option [value]="r.id">{{ r.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-checkbox [(ngModel)]="active">Usuario activo</mat-checkbox>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="!valid" (click)="save(ref)">Guardar</button>
    </mat-dialog-actions>
  `,
})
export class UserDialog {
  protected readonly ds = inject(DataService);
  protected readonly data = inject<{ user: User | null }>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<UserDialog>>(MatDialogRef);

  protected username = '';
  protected fullName = '';
  protected password = '';
  protected roleId: number | null = null;
  protected active = true;

  constructor() {
    const u = this.data.user;
    if (u) {
      this.username = u.username;
      this.fullName = u.fullName;
      this.password = u.password;
      this.roleId = u.roleId;
      this.active = u.active;
    }
  }

  protected get valid(): boolean {
    return (
      this.username.trim().length > 0 &&
      this.fullName.trim().length > 0 &&
      this.password.length >= 4 &&
      !!this.roleId
    );
  }

  protected save(ref: MatDialogRef<UserDialog>): void {
    ref.close({
      username: this.username.trim(),
      fullName: this.fullName.trim(),
      password: this.password,
      roleId: Number(this.roleId),
      active: this.active,
    });
  }
}

@Component({
  selector: 'app-users',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1><mat-icon>group</mat-icon> Usuarios</h1>
        <button mat-flat-button color="primary" (click)="add()">
          <mat-icon>person_add</mat-icon> Nuevo usuario
        </button>
      </div>

      <div class="tbl-block">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Estado</th>
                <th class="actions">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (u of ds.users(); track u.id) {
                <tr>
                  <td class="sku">{{ u.username }}</td>
                  <td>{{ u.fullName }}</td>
                  <td><span class="chip neutral">{{ ds.roleById(u.roleId)?.name ?? '—' }}</span></td>
                  <td>
                    <span class="chip" [class]="u.active ? 'ok' : 'bad'">{{ u.active ? 'Activo' : 'Desactivado' }}</span>
                  </td>
                  <td class="actions">
                    <button
                      mat-icon-button
                      (click)="toggle(u)"
                      [attr.aria-label]="u.active ? 'Desactivar usuario' : 'Activar usuario'"
                      [matTooltip]="u.active ? 'Desactivar' : 'Activar'"
                    >
                      <mat-icon>{{ u.active ? 'block' : 'check_circle' }}</mat-icon>
                    </button>
                    <button mat-icon-button (click)="edit(u)" aria-label="Editar usuario" matTooltip="Editar">
                      <mat-icon>edit</mat-icon>
                    </button>
                    <button mat-icon-button (click)="remove(u)" aria-label="Eliminar usuario" matTooltip="Eliminar">
                      <mat-icon>delete</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <p class="empty" style="margin-top: 10px">
        Los permisos de cada rol se configuran en la página <strong>Roles</strong>.
      </p>
    </div>
  `,
})
export class UsersComponent {
  protected readonly ds = inject(DataService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected add(): void {
    this.dialog
      .open(UserDialog, { width: '440px', maxWidth: '95vw', data: { user: null } })
      .afterClosed()
      .subscribe(res => {
        if (!res) return;
        const result = this.ds.addUser(res);
        this.notify(result);
        if (result.ok) this.sb.open('Usuario creado', 'OK', { duration: 2500 });
      });
  }

  protected edit(u: User): void {
    this.dialog
      .open(UserDialog, { width: '440px', maxWidth: '95vw', data: { user: u } })
      .afterClosed()
      .subscribe(res => {
        if (!res) return;
        const result = this.ds.saveUser({ ...u, ...res });
        if (result.ok) this.sb.open('Usuario actualizado', 'OK', { duration: 2500 });
        else this.sb.open(result.error ?? 'No se pudo guardar', 'Cerrar', { duration: 3500 });
      });
  }

  protected toggle(u: User): void {
    const result = this.ds.setUserActive(u.id, !u.active);
    if (result.ok) {
      this.sb.open(`Usuario ${u.active ? 'desactivado' : 'activado'}`, 'OK', { duration: 2500 });
    } else {
      this.sb.open(result.error ?? 'No se pudo cambiar el estado', 'Cerrar', { duration: 3500 });
    }
  }

  protected remove(u: User): void {
    this.dialog
      .open(ConfirmDialog, {
        width: '380px',
        maxWidth: '95vw',
        data: { title: 'Eliminar usuario', message: `¿Eliminar la cuenta "${u.username}"?` },
      })
      .afterClosed()
      .subscribe(ok => {
        if (!ok) return;
        const result = this.ds.deleteUser(u.id);
        if (result.ok) this.sb.open('Usuario eliminado', 'OK', { duration: 2500 });
        else this.sb.open(result.error ?? 'No se pudo eliminar', 'Cerrar', { duration: 3500 });
      });
  }

  private notify(result: { ok: boolean; error?: string }): void {
    if (!result.ok) this.sb.open(result.error ?? 'No se pudo guardar', 'Cerrar', { duration: 3500 });
  }
}
