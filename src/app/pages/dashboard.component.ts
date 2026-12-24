import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DataService, Movement } from '../data.service';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, MatIconModule, MatButtonModule],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Dashboard</h1>
        <button mat-stroked-button routerLink="/inventario">
          <mat-icon>inventory_2</mat-icon> Inventario
        </button>
        <button mat-flat-button color="primary" routerLink="/ventas">
          <mat-icon>shopping_cart</mat-icon> Nueva venta
        </button>
      </div>

      <div class="kpis">
        <div class="kpi">
          <mat-icon>category</mat-icon>
          <div>
            <div class="kpi-value">{{ ds.products().length }}</div>
            <div class="kpi-label">Productos activos</div>
          </div>
        </div>
        <div class="kpi">
          <mat-icon>store</mat-icon>
          <div>
            <div class="kpi-value">{{ ds.warehouses().length }}</div>
            <div class="kpi-label">Almacenes</div>
          </div>
        </div>
        <div class="kpi">
          <mat-icon>savings</mat-icon>
          <div>
            <div class="kpi-value">{{ ds.inventoryValue() | currency: 'USD' : 'symbol' : '1.0-0' }}</div>
            <div class="kpi-label">Valor del inventario (coste)</div>
          </div>
        </div>
        <div class="kpi">
          <mat-icon>receipt_long</mat-icon>
          <div>
            <div class="kpi-value">{{ ds.orders().length }}</div>
            <div class="kpi-label">Pedidos</div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h2 class="card-title">
            <mat-icon class="warn-icon">warning_amber</mat-icon>
            Stock bajo mínimo ({{ ds.lowStock().length }})
          </h2>
          @if (ds.lowStock().length === 0) {
            <p class="empty">Todo el inventario está por encima del mínimo. ✓</p>
          } @else {
            <table class="tbl">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th class="num">Total</th>
                  <th class="num">Mínimo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                @for (row of ds.lowStock(); track row.product.id) {
                  <tr>
                    <td>
                      {{ row.product.name }}<br />
                      <span class="sku">{{ row.product.sku }}</span>
                    </td>
                    <td class="num low">{{ row.total }}</td>
                    <td class="num">{{ row.product.minStock }}</td>
                    <td><span class="chip bad">Reponer</span></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <div class="card">
          <h2 class="card-title">
            <mat-icon>swap_horiz</mat-icon>
            Últimos movimientos
          </h2>
          <table class="tbl">
            <thead>
              <tr><th>Tipo</th><th>Producto</th><th class="num">Cant.</th><th>Fecha</th></tr>
            </thead>
            <tbody>
              @for (m of ds.movements().slice(0, 6); track m.id) {
                <tr>
                  <td><span class="chip" [class]="mvChip(m.type).cls">{{ mvChip(m.type).label }}</span></td>
                  <td>{{ ds.productById(m.productId)?.name ?? '—' }}</td>
                  <td class="num">{{ m.qty }}</td>
                  <td>{{ m.date | date: 'dd/MM HH:mm' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card dash-trend-card">
        <h2 class="card-title"><mat-icon>trending_up</mat-icon> Ingresos de los últimos 6 meses</h2>
        <svg viewBox="0 0 340 130" class="dash-trend" role="img" aria-label="Ingresos mensuales de los últimos 6 meses">
          @for (b of tendencia(); track b.key; let i = $index) {
            <g>
              <rect
                [attr.x]="10 + i * 55"
                [attr.y]="112 - (b.revenue / maxRev()) * 88"
                width="40"
                [attr.height]="Math.max((b.revenue / maxRev()) * 88, 2)"
                rx="4"
                fill="#2980b9"
                [attr.opacity]="i === 5 ? 1 : 0.5"
              ></rect>
              <text [attr.x]="30 + i * 55" [attr.y]="104 - (b.revenue / maxRev()) * 88" text-anchor="middle" font-size="9" fill="#1a3352">{{ fmtK(b.revenue) }}</text>
              <text [attr.x]="30 + i * 55" y="124" text-anchor="middle" font-size="10" fill="#6b8599">{{ b.label }}</text>
            </g>
          }
        </svg>
        <a mat-button color="primary" routerLink="/reportes" aria-label="Ver reportes completos">
          <mat-icon>analytics</mat-icon> Ver reportes completos
        </a>
      </div>
    </div>
  `,
})
export class DashboardComponent {
  protected readonly ds = inject(DataService);
  protected readonly Math = Math;

  private readonly MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  protected readonly tendencia = computed(() => {
    const now = new Date();
    const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const buckets: Array<{ key: string; label: string; revenue: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: key(d), label: this.MESES[d.getMonth()], revenue: 0 });
    }
    for (const o of this.ds.orders()) {
      const b = buckets.find(x => x.key === key(new Date(o.date)));
      if (b) b.revenue += o.total;
    }
    return buckets;
  });

  protected readonly maxRev = computed(() => Math.max(...this.tendencia().map(b => b.revenue), 1));

  protected fmtK(v: number): string {
    return v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`;
  }

  protected mvChip(type: Movement['type']): { label: string; cls: string } {
    if (type === 'IN') return { label: 'ENTRADA', cls: 'ok' };
    if (type === 'OUT') return { label: 'SALIDA', cls: 'bad' };
    return { label: 'TRASLADO', cls: 'info' };
  }
}
