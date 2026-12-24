import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../auth.service';
import { DataService, Movement } from '../data.service';

@Component({
  selector: 'app-movement-dialog',
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Registrar movimiento</h2>
    <mat-dialog-content>
      <div class="dlg-form">
        <mat-form-field appearance="outline">
          <mat-label>Tipo</mat-label>
          <mat-select [(ngModel)]="type">
            <mat-option value="IN">Entrada</mat-option>
            <mat-option value="OUT">Salida</mat-option>
            <mat-option value="TRANSFER">Traslado entre almacenes</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Producto</mat-label>
          <mat-select [(ngModel)]="productId">
            @for (p of ds.products(); track p.id) {
              <mat-option [value]="p.id">{{ p.sku }} — {{ p.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        @if (type !== 'IN') {
          <mat-form-field appearance="outline">
            <mat-label>Almacén origen</mat-label>
            <mat-select [(ngModel)]="fromWarehouseId">
              @for (w of ds.warehouses(); track w.id) {
                <mat-option [value]="w.id">{{ w.name }}</mat-option>
              }
            </mat-select>
            @if (productId) {
              <mat-hint>Disponible aquí: {{ ds.qtyIn(productId, fromWarehouseId ?? 0) }}</mat-hint>
            }
          </mat-form-field>
        }

        @if (type !== 'OUT') {
          <mat-form-field appearance="outline">
            <mat-label>Almacén destino</mat-label>
            <mat-select [(ngModel)]="toWarehouseId">
              @for (w of ds.warehouses(); track w.id) {
                <mat-option [value]="w.id">{{ w.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }

        <mat-form-field appearance="outline">
          <mat-label>Cantidad</mat-label>
          <input matInput type="number" [(ngModel)]="qty" min="1" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Nota (opcional)</mat-label>
          <input matInput [(ngModel)]="note" />
        </mat-form-field>

        @if (error) {
          <p class="dlg-error">{{ error }}</p>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="!valid" (click)="save(ref)">Registrar</button>
    </mat-dialog-actions>
  `,
})
export class MovementDialog {
  protected readonly ds = inject(DataService);
  protected readonly ref = inject<MatDialogRef<MovementDialog>>(MatDialogRef);
  protected type: 'IN' | 'OUT' | 'TRANSFER' = 'IN';
  protected productId: number | null = null;
  protected fromWarehouseId: number | null = null;
  protected toWarehouseId: number | null = null;
  protected qty: number | null = 1;
  protected note = '';
  protected error = '';

  protected get valid(): boolean {
    return (
      !!this.productId &&
      (this.qty ?? 0) > 0 &&
      (this.type === 'IN' ? !!this.toWarehouseId : !!this.fromWarehouseId)
    );
  }

  protected save(ref: MatDialogRef<MovementDialog>): void {
    const res = this.ds.move({
      type: this.type,
      productId: this.productId as number,
      qty: Number(this.qty),
      fromWarehouseId: this.fromWarehouseId ?? undefined,
      toWarehouseId: this.toWarehouseId ?? undefined,
      note: this.note.trim() || undefined,
    });
    if (res.ok) {
      ref.close(true);
    } else {
      this.error = res.error ?? 'No se pudo registrar el movimiento.';
    }
  }
}

@Component({
  selector: 'app-inventory',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatPaginatorModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Inventario</h1>
        <mat-form-field appearance="outline">
          <mat-label>Almacén</mat-label>
          <mat-select [value]="whId()" (selectionChange)="onWarehouse($event.value)" aria-label="Filtrar por almacén">
            <mat-option [value]="'ALL'">Todos los almacenes</mat-option>
            @for (w of ds.warehouses(); track w.id) {
              <mat-option [value]="w.id">{{ w.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        @if (canMove()) {
          <button mat-flat-button color="primary" (click)="newMovement()">
            <mat-icon>swap_horiz</mat-icon> Nuevo movimiento
          </button>
        }
      </div>

      <div class="tbl-block">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Almacén</th>
                <th class="num">Cantidad</th>
                <th class="num">Valor (coste)</th>
              </tr>
            </thead>
            <tbody>
              @for (r of pageRows(); track r.productId + '-' + r.warehouseId) {
                <tr>
                  <td>
                    {{ r.product!.name }}<br />
                    <span class="sku">{{ r.product!.sku }}</span>
                  </td>
                  <td>{{ r.warehouse?.name }}</td>
                  <td class="num" [class.low]="r.qty < r.product!.minStock">{{ r.qty }}</td>
                  <td class="num">{{ r.qty * r.product!.cost | currency: 'USD' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="4"><p class="empty">Sin stock registrado en esta vista.</p></td></tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          class="pag"
          [length]="rows().length"
          [pageIndex]="page()"
          [pageSize]="size()"
          [pageSizeOptions]="[5, 10, 25, 50]"
          (page)="onPage($event)"
          showFirstLastButtons
          aria-label="Paginación del stock"
        ></mat-paginator>
      </div>

      <h2 class="card-title" style="margin-top: 22px">
        <mat-icon>history</mat-icon> Historial de movimientos
      </h2>
      <div class="tbl-block">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th class="num">Cant.</th><th>Origen → Destino</th><th>Nota</th></tr>
            </thead>
            <tbody>
              @for (m of movementRows(); track m.id) {
                <tr>
                  <td>{{ m.date | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td><span class="chip" [class]="chip(m.type).cls">{{ chip(m.type).label }}</span></td>
                  <td>{{ ds.productById(m.productId)?.name ?? '—' }}</td>
                  <td class="num">{{ m.qty }}</td>
                  <td>
                    @if (m.type === 'TRANSFER') {
                      {{ ds.warehouseById(m.fromWarehouseId!)?.name }} → {{ ds.warehouseById(m.toWarehouseId!)?.name }}
                    } @else if (m.type === 'OUT') {
                      {{ ds.warehouseById(m.fromWarehouseId!)?.name }}
                    } @else {
                      {{ ds.warehouseById(m.toWarehouseId!)?.name }}
                    }
                  </td>
                  <td><span class="sku">{{ m.note }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="6"><p class="empty">Aún no hay movimientos.</p></td></tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          class="pag"
          [length]="ds.movements().length"
          [pageIndex]="mPage()"
          [pageSize]="mSize()"
          [pageSizeOptions]="[5, 10, 25, 50]"
          (page)="onMovementPage($event)"
          showFirstLastButtons
          aria-label="Paginación de movimientos"
        ></mat-paginator>
      </div>
    </div>
  `,
})
export class InventoryComponent {
  protected readonly ds = inject(DataService);
  protected readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected readonly canMove = computed(() => this.auth.can('inventario:move'));

  protected readonly whId = signal<number | 'ALL'>('ALL');
  protected readonly page = signal(0);
  protected readonly size = signal(10);
  protected readonly mPage = signal(0);
  protected readonly mSize = signal(10);

  protected readonly rows = computed(() => {
    const w = this.whId();
    return this.ds
      .stock()
      .filter(r => w === 'ALL' || r.warehouseId === w)
      .map(r => ({
        ...r,
        product: this.ds.productById(r.productId),
        warehouse: this.ds.warehouseById(r.warehouseId),
      }))
      .filter(r => !!r.product)
      .sort((a, b) => a.product!.name.localeCompare(b.product!.name));
  });

  protected readonly pageRows = computed(() => {
    const start = this.page() * this.size();
    return this.rows().slice(start, start + this.size());
  });

  protected readonly movementRows = computed(() => {
    const start = this.mPage() * this.mSize();
    return this.ds.movements().slice(start, start + this.mSize());
  });

  protected onWarehouse(value: number | 'ALL'): void {
    this.whId.set(value);
    this.page.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
  }

  protected onMovementPage(event: PageEvent): void {
    this.mPage.set(event.pageIndex);
    this.mSize.set(event.pageSize);
  }

  protected chip(type: Movement['type']): { label: string; cls: string } {
    if (type === 'IN') return { label: 'ENTRADA', cls: 'ok' };
    if (type === 'OUT') return { label: 'SALIDA', cls: 'bad' };
    return { label: 'TRASLADO', cls: 'info' };
  }

  protected newMovement(): void {
    this.dialog
      .open(MovementDialog, { width: '460px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(saved => {
        if (saved) this.sb.open('Movimiento registrado', 'OK', { duration: 2500 });
      });
  }
}
