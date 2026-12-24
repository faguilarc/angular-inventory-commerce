import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../auth.service';
import { DataService, Warehouse } from '../data.service';
import { ConfirmDialog } from '../confirm-dialog';

@Component({
  selector: 'app-warehouse-dialog',
  imports: [CommonModule, FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.warehouse ? 'Editar almacén' : 'Nuevo almacén' }}</h2>
    <mat-dialog-content>
      <div class="dlg-form">
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput [(ngModel)]="name" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Ubicación</mat-label>
          <input matInput [(ngModel)]="location" placeholder="Ej. Centro Habana" />
        </mat-form-field>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="!name.trim() || !location.trim()" (click)="save(ref)">
        Guardar
      </button>
    </mat-dialog-actions>
  `,
})
export class WarehouseDialog {
  protected readonly data = inject<{ warehouse: Warehouse | null }>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<WarehouseDialog>>(MatDialogRef);
  protected name = '';
  protected location = '';

  constructor() {
    const w = this.data.warehouse;
    if (w) {
      this.name = w.name;
      this.location = w.location;
    }
  }

  protected save(ref: MatDialogRef<WarehouseDialog>): void {
    ref.close({ name: this.name.trim(), location: this.location.trim() });
  }
}

@Component({
  selector: 'app-warehouses',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Almacenes</h1>
        @if (canEdit()) {
          <button mat-flat-button color="primary" (click)="add()">
            <mat-icon>add</mat-icon> Nuevo almacén
          </button>
        }
      </div>

      <div class="tbl-block">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Almacén</th>
                <th>Ubicación</th>
                <th class="num">Productos con stock</th>
                <th class="num">Unidades</th>
                <th class="num">Valor (coste)</th>
                @if (canEdit()) {
                  <th class="actions">Acciones</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (w of ds.warehouses(); track w.id) {
                <tr>
                  <td>{{ w.name }}</td>
                  <td>{{ w.location }}</td>
                  <td class="num">{{ stats(w.id).products }}</td>
                  <td class="num">{{ stats(w.id).units }}</td>
                  <td class="num">{{ stats(w.id).value | currency: 'USD' }}</td>
                  @if (canEdit()) {
                    <td class="actions">
                      <button mat-icon-button (click)="edit(w)" [attr.aria-label]="'Editar ' + w.name" matTooltip="Editar">
                        <mat-icon>edit</mat-icon>
                      </button>
                      <button mat-icon-button (click)="remove(w)" [attr.aria-label]="'Eliminar ' + w.name" matTooltip="Eliminar">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </td>
                  }
                </tr>
              } @empty {
                <tr><td colspan="6"><p class="empty">No hay almacenes. Crea el primero para poder tener stock.</p></td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class WarehousesComponent {
  protected readonly ds = inject(DataService);
  protected readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected readonly canEdit = computed(() => this.auth.can('almacenes:edit'));

  protected stats(id: number): { products: number; units: number; value: number } {
    const rows = this.ds.stock().filter(r => r.warehouseId === id && r.qty > 0);
    return {
      products: rows.length,
      units: rows.reduce((s, r) => s + r.qty, 0),
      value: rows.reduce((s, r) => s + r.qty * (this.ds.productById(r.productId)?.cost ?? 0), 0),
    };
  }

  protected add(): void {
    this.dialog
      .open(WarehouseDialog, { width: '380px', maxWidth: '95vw', data: { warehouse: null } })
      .afterClosed()
      .subscribe((res: Omit<Warehouse, 'id'> | undefined) => {
        if (!res) return;
        this.ds.addWarehouse(res);
        this.sb.open('Almacén creado', 'OK', { duration: 2500 });
      });
  }

  protected edit(w: Warehouse): void {
    this.dialog
      .open(WarehouseDialog, { width: '380px', maxWidth: '95vw', data: { warehouse: w } })
      .afterClosed()
      .subscribe((res: Omit<Warehouse, 'id'> | undefined) => {
        if (!res) return;
        this.ds.saveWarehouse({ ...w, ...res });
        this.sb.open('Almacén actualizado', 'OK', { duration: 2500 });
      });
  }

  protected remove(w: Warehouse): void {
    this.dialog
      .open(ConfirmDialog, {
        width: '380px',
        maxWidth: '95vw',
        data: {
          title: 'Eliminar almacén',
          message: `¿Eliminar "${w.name}"? Todo el stock almacenado aquí se elimina también.`,
        },
      })
      .afterClosed()
      .subscribe(ok => {
        if (ok) {
          this.ds.deleteWarehouse(w.id);
          this.sb.open('Almacén eliminado', 'OK', { duration: 2500 });
        }
      });
  }
}
