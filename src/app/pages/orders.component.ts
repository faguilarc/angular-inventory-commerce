import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService, Order, OrderStatus } from '../data.service';

@Component({
  selector: 'app-order-detail-dialog',
  imports: [CommonModule, MatDialogModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>
      <mat-icon>receipt_long</mat-icon>
      Pedido #{{ data.order.id }} — {{ data.order.customer }}
    </h2>
    <mat-dialog-content>
      <p class="meta">
        {{ data.order.date | date: 'dd/MM/yyyy HH:mm' }} · Despachado desde
        {{ ds.warehouseById(data.order.warehouseId)?.name }} ·
        <span class="chip" [class]="cls(data.order.status)">{{ data.order.status }}</span>
      </p>
      <table class="tbl">
        <thead>
          <tr><th>Producto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th></tr>
        </thead>
        <tbody>
          @for (it of data.order.items; track it.productId) {
            <tr>
              <td>{{ ds.productById(it.productId)?.name ?? '—' }}</td>
              <td class="num">{{ it.qty }}</td>
              <td class="num">{{ it.price | currency: 'USD' }}</td>
              <td class="num">{{ it.qty * it.price | currency: 'USD' }}</td>
            </tr>
          }
          <tr>
            <td colspan="3" class="num" style="font-weight: 700">Total</td>
            <td class="num" style="font-weight: 700">{{ data.order.total | currency: 'USD' }}</td>
          </tr>
        </tbody>
      </table>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      h2 { display: flex; align-items: center; gap: 8px; }
      .meta { font-size: 13px; color: #5c7386; margin-top: 0; }
    `,
  ],
})
export class OrderDetailDialog {
  protected readonly ds = inject(DataService);
  protected readonly data = inject<{ order: Order }>(MAT_DIALOG_DATA);

  protected cls(s: OrderStatus): string {
    if (s === 'NUEVO') return 'info';
    if (s === 'PAGADO') return 'warn';
    if (s === 'ENVIADO') return 'neutral';
    return 'ok';
  }
}

@Component({
  selector: 'app-orders',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Pedidos</h1>
      </div>

      <table class="tbl">
        <thead>
          <tr>
            <th>#</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Almacén</th>
            <th class="num">Líneas</th>
            <th class="num">Total</th>
            <th>Estado</th>
            <th class="actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          @for (o of ds.orders(); track o.id) {
            <tr>
              <td>{{ o.id }}</td>
              <td>{{ o.date | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td>{{ o.customer }}</td>
              <td>{{ ds.warehouseById(o.warehouseId)?.name }}</td>
              <td class="num">{{ o.items.length }}</td>
              <td class="num">{{ o.total | currency: 'USD' }}</td>
              <td>
                <mat-select
                  class="status-select"
                  [value]="o.status"
                  (selectionChange)="setStatus(o, $event.value)"
                >
                  @for (s of statuses; track s) {
                    <mat-option [value]="s">{{ s }}</mat-option>
                  }
                </mat-select>
              </td>
              <td class="actions">
                <button mat-icon-button (click)="view(o)" aria-label="Ver detalle">
                  <mat-icon>visibility</mat-icon>
                </button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8"><p class="empty">No hay pedidos todavía. Haz una venta para generar el primero.</p></td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .status-select { width: 110px; font-size: 13px; padding-top: 4px; }
    `,
  ],
})
export class OrdersComponent {
  protected readonly ds = inject(DataService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected readonly statuses: OrderStatus[] = ['NUEVO', 'PAGADO', 'ENVIADO', 'ENTREGADO'];

  protected setStatus(o: Order, status: OrderStatus): void {
    this.ds.setOrderStatus(o.id, status);
    this.sb.open(`Pedido #${o.id} → ${status}`, 'OK', { duration: 2500 });
  }

  protected view(o: Order): void {
    this.dialog.open(OrderDetailDialog, { width: '520px', data: { order: o } });
  }
}
