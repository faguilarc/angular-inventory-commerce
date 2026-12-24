import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../auth.service';
import { NotificationService } from '../notification.service';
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
    MatPaginatorModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Pedidos</h1>
      </div>

      <div class="tbl-block">
        <div class="tbl-wrap">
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
              @for (o of pageRows(); track o.id) {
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
                      [disabled]="!canStatus()"
                      (selectionChange)="setStatus(o, $event.value)"
                      [matTooltip]="canStatus() ? '' : 'Tu rol no puede cambiar el estado'"
                      aria-label="Estado del pedido"
                    >
                      @for (s of statuses; track s) {
                        <mat-option [value]="s">{{ s }}</mat-option>
                      }
                    </mat-select>
                  </td>
                  <td class="actions">
                    <button mat-icon-button (click)="view(o)" [attr.aria-label]="'Ver detalle del pedido ' + o.id" matTooltip="Ver detalle">
                      <mat-icon>visibility</mat-icon>
                    </button>
                    <button mat-icon-button (click)="downloadVale(o)" [attr.aria-label]="'Descargar vale PDF del pedido ' + o.id" matTooltip="Vale PDF">
                      <mat-icon>picture_as_pdf</mat-icon>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8"><p class="empty">No hay pedidos todavía. Haz una venta para generar el primero.</p></td></tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          class="pag"
          [length]="ds.orders().length"
          [pageIndex]="page()"
          [pageSize]="size()"
          [pageSizeOptions]="[5, 10, 25, 50]"
          (page)="onPage($event)"
          showFirstLastButtons
          aria-label="Paginación de pedidos"
        ></mat-paginator>
      </div>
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
  protected readonly auth = inject(AuthService);
  protected readonly notif = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected readonly canStatus = computed(() => this.auth.can('pedidos:status'));
  protected readonly statuses: OrderStatus[] = ['NUEVO', 'PAGADO', 'ENVIADO', 'ENTREGADO'];

  protected readonly page = signal(0);
  protected readonly size = signal(10);

  protected readonly pageRows = computed(() => {
    const start = this.page() * this.size();
    return this.ds.orders().slice(start, start + this.size());
  });

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
  }

  protected setStatus(o: Order, status: OrderStatus): void {
    if (!this.canStatus()) return;
    this.ds.setOrderStatus(o.id, status);
    this.notif.orderStatus(o.id, status);
    this.sb.open(`Pedido #${o.id} → ${status}`, 'OK', { duration: 2500 });
  }

  /** Vale del pedido en PDF (generación 100% en el navegador con jsPDF). */
  protected async downloadVale(o: Order): Promise<void> {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('VALE DE PEDIDO', 14, 20);
      doc.setFontSize(11);
      doc.text(`Pedido #${o.id}`, 14, 28);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Fecha: ${o.date.slice(0, 16).replace('T', ' ')}`, 14, 36);
      doc.text(`Cliente: ${o.customer}`, 14, 42);
      doc.text(`Almacén: ${this.ds.warehouseById(o.warehouseId)?.name ?? ''}`, 14, 48);
      doc.text(`Estado: ${o.status}`, 14, 54);
      doc.setDrawColor(41, 128, 185);
      doc.line(14, 60, 196, 60);

      let y = 70;
      doc.setFont('helvetica', 'bold');
      doc.text('Producto', 14, y);
      doc.text('Cant.', 110, y);
      doc.text('Precio', 130, y);
      doc.text('Importe', 196, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 6;
      for (const it of o.items) {
        const p = this.ds.productById(it.productId);
        doc.text(`${p?.name ?? '-'} (${p?.sku ?? ''})`.slice(0, 55), 14, y);
        doc.text(String(it.qty), 110, y);
        doc.text(`$${it.price.toFixed(2)}`, 130, y);
        doc.text(`$${(it.qty * it.price).toFixed(2)}`, 196, y, { align: 'right' });
        y += 6;
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
      }
      y += 4;
      doc.setDrawColor(150);
      doc.line(110, y, 196, y);
      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text(`TOTAL: $${o.total.toFixed(2)}`, 196, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text('Gestión Comercial · vale generado automáticamente (demo)', 14, 292);
      doc.save(`vale-pedido-${o.id}.pdf`);
      this.notif.push('sistema', `Vale del pedido #${o.id} descargado`, `Archivo vale-pedido-${o.id}.pdf`);
      this.sb.open(`Vale PDF del pedido #${o.id} descargado`, 'OK', { duration: 2500 });
    } catch {
      this.sb.open('No se pudo generar el vale PDF', 'Cerrar', { duration: 3500 });
    }
  }

  protected view(o: Order): void {
    this.dialog.open(OrderDetailDialog, { width: '520px', maxWidth: '95vw', data: { order: o } });
  }
}
