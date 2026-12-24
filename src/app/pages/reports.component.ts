import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DataService, Product } from '../data.service';
import { productImageFor } from '../product-image';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const r2 = (v: number) => Math.round(v * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

type Cell = string | number;

/** Genera un .xlsx real (SheetJS) y lo descarga. */
async function exportXlsx(
  sheets: Array<{ name: string; rows: Cell[][] }>,
  filename: string,
  sb: MatSnackBar,
): Promise<void> {
  try {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    for (const s of sheets) {
      const ws = XLSX.utils.aoa_to_sheet(s.rows);
      const cols = s.rows[0] ?? [];
      ws['!cols'] = cols.map((_, c) => ({
        wch: Math.min(36, Math.max(...s.rows.map(row => String(row[c] ?? '').length)) + 3),
      }));
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 30));
    }
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    sb.open(`Excel descargado: ${filename}`, 'OK', { duration: 3000 });
  } catch {
    sb.open('No se pudo generar el archivo Excel', 'Cerrar', { duration: 3500 });
  }
}

@Component({
  selector: 'app-reports',
  imports: [
    CommonModule,
    FormsModule,
    MatSnackBarModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatTabsModule,
    MatTooltipModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1><mat-icon>analytics</mat-icon> Reportes</h1>
        <button mat-stroked-button (click)="exportBasico()" matTooltip="Descarga el informe del período seleccionado en .xlsx">
          <mat-icon>grid_on</mat-icon> Excel · Básico
        </button>
        <button mat-stroked-button (click)="exportPlus()" matTooltip="Descarga el análisis de ventas en .xlsx">
          <mat-icon>insights</mat-icon> Excel · Plus
        </button>
      </div>

      <div class="reports-card card">
        <mat-tab-group animationDuration="0ms">
          <!-- ══════════════ BÁSICO · FINANCIERO ══════════════ -->
          <mat-tab label="Básico · financiero">
            <div class="tab-body">
              <div class="period-row">
                <mat-button-toggle-group [(ngModel)]="periodSel" (ngModelChange)="onPeriod($event)" aria-label="Período del informe">
                  <mat-button-toggle value="dia">Diario</mat-button-toggle>
                  <mat-button-toggle value="mes">Mensual</mat-button-toggle>
                  <mat-button-toggle value="trim">Trimestral</mat-button-toggle>
                </mat-button-toggle-group>
                <span class="period-label"><mat-icon>event</mat-icon> {{ periodLabel() }}</span>
              </div>

              <div class="kpi-grid">
                <div class="kpi-card"><span class="kpi-label">Ingresos</span><span class="kpi-value">{{ kpis().revenue | currency: 'USD' }}</span></div>
                <div class="kpi-card"><span class="kpi-label">Costo de mercadería</span><span class="kpi-value">{{ kpis().cogs | currency: 'USD' }}</span></div>
                <div class="kpi-card"><span class="kpi-label">Margen bruto</span><span class="kpi-value">{{ kpis().margin | currency: 'USD' }}</span><span class="kpi-sub">{{ kpis().marginPct | number: '1.0-1' }}%</span></div>
                <div class="kpi-card"><span class="kpi-label">Pedidos / ventas</span><span class="kpi-value">{{ kpis().count }}</span></div>
                <div class="kpi-card"><span class="kpi-label">Ticket promedio</span><span class="kpi-value">{{ kpis().avg | currency: 'USD' }}</span></div>
              </div>

              <h2 class="card-title"><mat-icon>receipt_long</mat-icon> Pedidos del período</h2>
              <div class="tbl-block">
                <div class="tbl-wrap">
                  <table class="tbl">
                    <thead>
                      <tr><th>#</th><th>Fecha</th><th>Cliente</th><th>Almacén</th><th class="num">Líneas</th><th class="num">Total</th><th>Estado</th></tr>
                    </thead>
                    <tbody>
                      @for (o of periodOrders(); track o.id) {
                        <tr>
                          <td>{{ o.id }}</td>
                          <td>{{ o.date | date: 'dd/MM/yyyy HH:mm' }}</td>
                          <td>{{ o.customer }}</td>
                          <td>{{ ds.warehouseById(o.warehouseId)?.name }}</td>
                          <td class="num">{{ o.items.length }}</td>
                          <td class="num">{{ o.total | currency: 'USD' }}</td>
                          <td><span class="chip" [class]="statusCls(o.status)">{{ o.status }}</span></td>
                        </tr>
                      } @empty {
                        <tr><td colspan="7"><p class="empty">Sin pedidos en este período.</p></td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
              <p class="empty">El informe completo (resumen, pedidos y detalle por producto) se exporta con el botón “Excel · Básico”.</p>
            </div>
          </mat-tab>

          <!-- ══════════════ PLUS · ANÁLISIS DE VENTAS ══════════════ -->
          <mat-tab label="Plus · análisis de ventas">
            <div class="tab-body">
              <div class="plus-grid">
                <div class="card plus-card">
                  <h2 class="card-title"><mat-icon>military_tech</mat-icon> Productos destacados (ingresos)</h2>
                  @for (t of topIngresos(); track t.product.id) {
                    <div class="bar-row">
                      <img [src]="img(t.product)" class="thumb-sm" alt="" />
                      <div class="bar-info">
                        <div class="bar-name">{{ t.product.name }}</div>
                        <div class="bar-track"><div class="bar-fill" [style.width.%]="t.revenue / maxTopRevenue() * 100"></div></div>
                      </div>
                      <span class="bar-val">{{ t.revenue | currency: 'USD' }}</span>
                    </div>
                  } @empty {
                    <p class="empty">Aún no hay ventas registradas.</p>
                  }
                </div>

                <div class="card plus-card">
                  <h2 class="card-title"><mat-icon>shopping_bag</mat-icon> Los más vendidos (unidades)</h2>
                  @for (t of topUnidades(); track t.product.id) {
                    <div class="bar-row">
                      <img [src]="img(t.product)" class="thumb-sm" alt="" />
                      <div class="bar-info">
                        <div class="bar-name">{{ t.product.name }}</div>
                        <div class="bar-track"><div class="bar-fill alt" [style.width.%]="t.units / maxTopUnits() * 100"></div></div>
                      </div>
                      <span class="bar-val">{{ t.units }} uds</span>
                    </div>
                  } @empty {
                    <p class="empty">Aún no hay ventas registradas.</p>
                  }
                </div>
              </div>

              <div class="plus-grid">
                <div class="card plus-card">
                  <h2 class="card-title"><mat-icon>trending_down</mat-icon> Productos con venta a la baja</h2>
                  <p class="empty" style="margin-top:0">Mes actual (hasta hoy) vs. mismo lapso del mes anterior.</p>
                  @for (d of declive(); track d.product.id) {
                    <div class="decl-row">
                      <img [src]="img(d.product)" class="thumb-sm" alt="" />
                      <div class="decl-info">
                        <div class="bar-name">{{ d.product.name }}</div>
                        <div class="sku">mes anterior {{ d.prevQty }} uds → actual {{ d.curQty }} uds</div>
                      </div>
                      <span class="chip bad">−{{ d.drop | number: '1.0-0' }}%</span>
                    </div>
                  } @empty {
                    <p class="empty">Ningún producto cae por más del 20% en el mes actual. 👍</p>
                  }
                </div>

                <div class="card plus-card">
                  <h2 class="card-title"><mat-icon>trending_up</mat-icon> Tendencia · últimos 6 meses</h2>
                  <svg viewBox="0 0 340 150" class="trend-svg" role="img" aria-label="Ingresos mensuales de los últimos 6 meses">
                    @for (b of tendencia(); track b.key; let i = $index) {
                      <g>
                        <rect [attr.x]="10 + i * 55" [attr.y]="112 - (b.revenue / maxTendencia()) * 88" width="40"
                              [attr.height]="Math.max((b.revenue / maxTendencia()) * 88, 2)" rx="4"
                              fill="#2980b9" [attr.opacity]="i === 5 ? 1 : 0.5"></rect>
                        <text [attr.x]="30 + i * 55" [attr.y]="104 - (b.revenue / maxTendencia()) * 88"
                              text-anchor="middle" font-size="9" fill="#1a3352">{{ fmtK(b.revenue) }}</text>
                        <text [attr.x]="30 + i * 55" y="128" text-anchor="middle" font-size="11" fill="#5c7386">{{ b.label }}</text>
                        <text [attr.x]="30 + i * 55" y="142" text-anchor="middle" font-size="8" fill="#9fb0bf">{{ b.orders }} ped.</text>
                      </g>
                    }
                  </svg>
                  <div class="growth" [class]="crecimiento() >= 0 ? 'up' : 'down'">
                    <mat-icon>{{ crecimiento() >= 0 ? 'arrow_upward' : 'arrow_downward' }}</mat-icon>
                    {{ crecimiento() | number: '1.0-1' }}% vs. mes anterior
                  </div>
                </div>
              </div>
            </div>
          </mat-tab>
        </mat-tab-group>
      </div>
    </div>
  `,
  styles: [
    `
      .reports-card { background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(16, 32, 52, 0.08); padding: 4px 18px 16px; }
      .tab-body { padding-top: 14px; }
      .period-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; }
      .period-label { display: inline-flex; align-items: center; gap: 6px; color: #1a3352; font-weight: 600; font-size: 14px; }
      .period-label mat-icon { font-size: 18px; width: 18px; height: 18px; color: #2980b9; }
      .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 16px; }
      .kpi-card { background: #f0f5fa; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 2px; }
      .kpi-label { font-size: 11px; color: #6b8599; text-transform: uppercase; letter-spacing: 0.4px; }
      .kpi-value { font-size: 19px; font-weight: 700; color: #1a2636; font-variant-numeric: tabular-nums; }
      .kpi-sub { font-size: 12px; color: #1e7d3c; font-weight: 600; }
      .plus-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; }
      @media (max-width: 860px) { .plus-grid { grid-template-columns: 1fr; } }
      .plus-card { box-shadow: none; border: 1px solid #e3eaf1; }
      .thumb-sm { width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0; }
      .bar-row, .decl-row { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
      .bar-info, .decl-info { flex: 1; min-width: 0; }
      .bar-name { font-size: 13px; font-weight: 500; color: #1a2636; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .bar-track { height: 6px; background: #eef1f5; border-radius: 999px; margin-top: 4px; overflow: hidden; }
      .bar-fill { height: 100%; background: #2980b9; border-radius: 999px; }
      .bar-fill.alt { background: #1e7d3c; }
      .bar-val { font-weight: 700; font-size: 13px; color: #1a3352; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .trend-svg { width: 100%; height: auto; }
      .growth { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; font-size: 14px; border-radius: 8px; padding: 6px 10px; }
      .growth.up { color: #1e7d3c; background: #e6f4ea; }
      .growth.down { color: #c62828; background: #fdecea; }
      .growth mat-icon { font-size: 18px; width: 18px; height: 18px; }
    `,
  ],
})
export class ReportsComponent {
  protected readonly ds = inject(DataService);
  private readonly sb = inject(MatSnackBar);

  protected readonly Math = Math; // accesible en la plantilla para el mínimo de barra
  protected periodSel: 'dia' | 'mes' | 'trim' = 'mes';
  protected readonly period = signal<'dia' | 'mes' | 'trim'>('mes');

  protected onPeriod(v: 'dia' | 'mes' | 'trim'): void {
    this.period.set(v);
  }

  protected img(p: Pick<Product, 'category'>): string {
    return productImageFor(p);
  }

  protected statusCls(s: string): string {
    if (s === 'NUEVO') return 'info';
    if (s === 'PAGADO') return 'warn';
    if (s === 'ENVIADO') return 'neutral';
    return 'ok';
  }

  private monthKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  protected fmtK(v: number): string {
    return v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`;
  }

  // ── Básico ───────────────────────────────────────────────────────────
  protected readonly periodLabel = computed(() => {
    const now = new Date();
    if (this.period() === 'dia') {
      return `Hoy · ${now.getDate()} ${MESES[now.getMonth()]} ${now.getFullYear()}`;
    }
    if (this.period() === 'mes') {
      return `${MESES[now.getMonth()].toUpperCase()} ${now.getFullYear()}`;
    }
    const q = Math.floor(now.getMonth() / 3) + 1;
    const names = [['ene', 'feb', 'mar'], ['abr', 'may', 'jun'], ['jul', 'ago', 'sep'], ['oct', 'nov', 'dic']][q - 1];
    return `Q${q} ${now.getFullYear()} (${names.join('–')})`;
  });

  protected readonly periodOrders = computed(() => {
    const now = new Date();
    const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startQuarter = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).getTime();
    return this.ds.orders().filter(o => {
      const d = new Date(o.date).getTime();
      if (this.period() === 'dia') return d >= startDay;
      if (this.period() === 'mes') return d >= startMonth;
      return d >= startQuarter;
    });
  });

  protected readonly kpis = computed(() => {
    const orders = this.periodOrders();
    const revenue = orders.reduce((s, o) => s + o.total, 0);
    const cogs = orders.reduce(
      (s, o) => s + o.items.reduce((c, it) => c + it.qty * (this.ds.productById(it.productId)?.cost ?? 0), 0),
      0,
    );
    const margin = revenue - cogs;
    return {
      revenue,
      cogs,
      margin,
      marginPct: revenue > 0 ? (margin / revenue) * 100 : 0,
      count: orders.length,
      avg: orders.length ? revenue / orders.length : 0,
    };
  });

  // ── Plus ─────────────────────────────────────────────────────────────
  private readonly soldAll = computed(() => {
    const map = new Map<number, { product: Product; units: number; revenue: number }>();
    for (const o of this.ds.orders()) {
      for (const it of o.items) {
        const p = this.ds.productById(it.productId);
        if (!p) continue;
        const cur = map.get(p.id) ?? { product: p, units: 0, revenue: 0 };
        cur.units += it.qty;
        cur.revenue += it.qty * it.price;
        map.set(p.id, cur);
      }
    }
    return map;
  });

  protected readonly topIngresos = computed(() =>
    [...this.soldAll().values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
  );
  protected readonly topUnidades = computed(() =>
    [...this.soldAll().values()].sort((a, b) => b.units - a.units).slice(0, 5),
  );
  protected readonly maxTopRevenue = computed(() => this.topIngresos()[0]?.revenue ?? 1);
  protected readonly maxTopUnits = computed(() => this.topUnidades()[0]?.units ?? 1);

  /** Ventas a la baja: mes actual vs. mismo lapso del mes anterior. */
  protected readonly declive = computed(() => {
    const now = new Date();
    const cutPrev = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const prev = new Map<number, number>();
    const cur = new Map<number, number>();
    for (const o of this.ds.orders()) {
      const d = new Date(o.date).getTime();
      for (const it of o.items) {
        if (d >= cutPrev && d < monthStart) prev.set(it.productId, (prev.get(it.productId) ?? 0) + it.qty);
        else if (d >= monthStart) cur.set(it.productId, (cur.get(it.productId) ?? 0) + it.qty);
      }
    }
    const out: Array<{ product: Product; prevQty: number; curQty: number; drop: number }> = [];
    for (const [pid, prevQty] of prev) {
      if (prevQty < 3) continue;
      const curQty = cur.get(pid) ?? 0;
      if (curQty < prevQty * 0.8) {
        const p = this.ds.productById(pid);
        if (p) out.push({ product: p, prevQty, curQty, drop: ((prevQty - curQty) / prevQty) * 100 });
      }
    }
    return out.sort((a, b) => b.drop - a.drop).slice(0, 5);
  });

  protected readonly tendencia = computed(() => {
    const now = new Date();
    const buckets: Array<{ key: string; label: string; revenue: number; orders: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: this.monthKey(d), label: MESES[d.getMonth()], revenue: 0, orders: 0 });
    }
    for (const o of this.ds.orders()) {
      const k = this.monthKey(new Date(o.date));
      const b = buckets.find(x => x.key === k);
      if (b) {
        b.revenue += o.total;
        b.orders++;
      }
    }
    return buckets;
  });

  protected readonly crecimiento = computed(() => {
    const t = this.tendencia();
    const cur = t[5]?.revenue ?? 0;
    const prev = t[4]?.revenue ?? 0;
    return prev > 0 ? ((cur - prev) / prev) * 100 : 0;
  });

  protected readonly maxTendencia = computed(() => Math.max(...this.tendencia().map(b => b.revenue), 1));

  // ── Exportaciones ────────────────────────────────────────────────────
  protected async exportBasico(): Promise<void> {
    const k = this.kpis();
    const resumen: Cell[][] = [
      ['Informe financiero — Gestión Comercial'],
      ['Período', this.periodLabel()],
      ['Generado', new Date().toLocaleString('es')],
      [],
      ['Concepto', 'Valor (USD)'],
      ['Ingresos', r2(k.revenue)],
      ['Costo de mercadería (COGS)', r2(k.cogs)],
      ['Margen bruto', r2(k.margin)],
      ['Margen bruto (%)', r2(k.marginPct)],
      ['Pedidos / ventas', k.count],
      ['Ticket promedio (USD)', r2(k.avg)],
    ];
    const pedidos: Cell[][] = [
      ['#', 'Fecha', 'Cliente', 'Almacén', 'Líneas', 'Total (USD)', 'Estado'],
      ...this.periodOrders().map(o => [
        o.id,
        o.date.slice(0, 16).replace('T', ' '),
        o.customer,
        this.ds.warehouseById(o.warehouseId)?.name ?? '',
        o.items.length,
        r2(o.total),
        o.status,
      ] as Cell[]),
    ];
    const detalle: Cell[][] = [
      ['Pedido', 'Fecha', 'Producto', 'SKU', 'Proveedor', 'Cantidad', 'Precio (USD)', 'Importe (USD)'],
      ...this.periodOrders().flatMap(o =>
        o.items.map(it => {
          const p = this.ds.productById(it.productId);
          return [
            o.id,
            o.date.slice(0, 10),
            p?.name ?? '',
            p?.sku ?? '',
            p?.supplier ?? '',
            it.qty,
            it.price,
            r2(it.qty * it.price),
          ] as Cell[];
        }),
      ),
    ];
    await exportXlsx(
      [
        { name: 'Resumen', rows: resumen },
        { name: 'Pedidos', rows: pedidos },
        { name: 'Detalle productos', rows: detalle },
      ],
      `reporte-basico-${today()}.xlsx`,
      this.sb,
    );
  }

  protected async exportPlus(): Promise<void> {
    const topIngresos: Cell[][] = [
      ['Producto', 'SKU', 'Proveedor', 'Unidades vendidas', 'Ingresos (USD)'],
      ...this.topIngresos().map(t => [t.product.name, t.product.sku, t.product.supplier, t.units, r2(t.revenue)] as Cell[]),
    ];
    const declive: Cell[][] = [
      ['Producto', 'SKU', 'Mes anterior (uds)', 'Mes actual (uds)', 'Caída (%)'],
      ...this.declive().map(d => [d.product.name, d.product.sku, d.prevQty, d.curQty, r2(d.drop)] as Cell[]),
    ];
    const tendencia: Cell[][] = [
      ['Mes', 'Pedidos', 'Ingresos (USD)'],
      ...this.tendencia().map(b => [b.key, b.orders, r2(b.revenue)] as Cell[]),
    ];
    await exportXlsx(
      [
        { name: 'Top ingresos', rows: topIngresos },
        { name: 'Venta a la baja', rows: declive },
        { name: 'Tendencia 6 meses', rows: tendencia },
      ],
      `reporte-plus-${today()}.xlsx`,
      this.sb,
    );
  }
}
