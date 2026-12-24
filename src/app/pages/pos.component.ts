import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CATEGORIES, CartItem, DataService, Order } from '../data.service';
import { NotificationService } from '../notification.service';
import { productImageFor } from '../product-image';

type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';

@Component({
  selector: 'app-ticket-dialog',
  imports: [CommonModule, MatDialogModule, MatIconModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>
      <mat-icon>receipt_long</mat-icon>
      Ticket #{{ data.order.id }} · {{ data.order.date | date: 'HH:mm' }}
    </h2>
    <mat-dialog-content>
      <p class="t-meta">
        {{ ds.warehouseById(data.order.warehouseId)?.name }} · {{ data.method }}
      </p>
      <div class="t-lines">
        @for (it of data.order.items; track it.productId) {
          <div class="t-line">
            <span class="t-name">{{ ds.productById(it.productId)?.name }}</span>
            <span class="t-qty">{{ it.qty }} × {{ it.price | currency: 'USD' }}</span>
            <span class="t-import">{{ it.qty * it.price | currency: 'USD' }}</span>
          </div>
        }
      </div>
      <div class="t-total"><span>Total</span><span>{{ data.order.total | currency: 'USD' }}</span></div>
      @if (data.method === 'EFECTIVO' && data.paid !== null) {
        <div class="t-total"><span>Recibido</span><span>{{ data.paid | currency: 'USD' }}</span></div>
        <div class="t-total change"><span>Cambio</span><span>{{ data.paid - data.order.total | currency: 'USD' }}</span></div>
      }
      <p class="t-thanks">¡Gracias por su compra!</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button color="primary" mat-dialog-close>Nueva venta</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      h2 { display: flex; align-items: center; gap: 8px; }
      .t-meta { font-size: 13px; color: #5c7386; margin: 0 0 10px; }
      .t-lines { display: flex; flex-direction: column; gap: 6px; }
      .t-line { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; }
      .t-name { flex: 1; min-width: 0; }
      .t-qty { color: #6b8599; white-space: nowrap; }
      .t-import { font-weight: 600; white-space: nowrap; }
      .t-total { display: flex; justify-content: space-between; font-weight: 700; font-size: 15px; border-top: 1px solid #eef1f5; padding-top: 8px; margin-top: 10px; }
      .t-total.change span:last-child { color: #1e7d3c; }
      .t-thanks { text-align: center; color: #8a9bab; font-size: 12px; margin: 14px 0 0; }
    `,
  ],
})
export class TicketDialog {
  protected readonly ds = inject(DataService);
  protected readonly data = inject<{ order: Order; method: PaymentMethod; paid: number | null }>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'app-pos',
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page pos">
      <div class="page-head">
        <h1><mat-icon>point_of_sale</mat-icon> Punto de venta</h1>
        <mat-form-field appearance="outline" class="wh-select">
          <mat-label>Caja / almacén</mat-label>
          <mat-select [value]="whId()" (selectionChange)="whId.set($event.value)" aria-label="Almacén de la caja">
            @for (w of ds.warehouses(); track w.id) {
              <mat-option [value]="w.id">{{ w.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      <div class="pos-grid">
        <div class="pos-main">
          <mat-form-field appearance="outline" class="search">
            <mat-label>Buscar producto (nombre o SKU)</mat-label>
            <input matInput #q (input)="onSearch(q.value)" aria-label="Buscar producto" />
            <mat-icon matPrefix>search</mat-icon>
          </mat-form-field>

          <div class="cat-row">
            <button mat-stroked-button [color]="category() === '' ? 'primary' : 'basic'" (click)="onCategory('')">
              Todas
            </button>
            @for (c of categories; track c) {
              <button mat-stroked-button [color]="category() === c ? 'primary' : 'basic'" (click)="onCategory(c)">
                {{ c }}
              </button>
            }
          </div>

          <div class="tiles">
            @for (p of shown(); track p.id) {
              <button
                class="tile"
                [disabled]="qtyIn(p.id) <= 0"
                (click)="add(p.id)"
                [attr.aria-label]="'Agregar ' + p.name + ' al ticket'"
              >
                <img [src]="img(p)" class="tile-img" alt="" />
                <span class="tile-name">{{ p.name }}</span>
                <span class="tile-meta">{{ p.sku }}</span>
                <span class="tile-bottom">
                  <span class="tile-price">{{ p.price | currency: 'USD' }}</span>
                  <span class="chip" [class]="qtyIn(p.id) > 0 ? 'ok' : 'bad'">stock {{ qtyIn(p.id) }}</span>
                </span>
              </button>
            } @empty {
              <p class="empty">Sin resultados para tu búsqueda.</p>
            }
          </div>
        </div>

        <aside class="ticket card">
          <h2 class="card-title"><mat-icon>receipt_long</mat-icon> Ticket</h2>

          @if (cart().length === 0) {
            <p class="empty">Toca un producto para sumarlo al ticket.</p>
          } @else {
            @for (it of cart(); track it.productId) {
              <div class="t-row">
                <div class="t-info">
                  <span class="t-name">{{ ds.productById(it.productId)?.name }}</span>
                  <span class="t-sub">{{ it.qty }} × {{ ds.productById(it.productId)?.price | currency: 'USD' }}</span>
                </div>
                <div class="t-actions">
                  <button mat-icon-button (click)="dec(it.productId)" aria-label="Quitar una unidad">
                    <mat-icon>remove_circle_outline</mat-icon>
                  </button>
                  <button mat-icon-button (click)="add(it.productId)" aria-label="Sumar una unidad">
                    <mat-icon>add_circle_outline</mat-icon>
                  </button>
                  <button mat-icon-button (click)="removeLine(it.productId)" aria-label="Eliminar línea">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
              <div class="t-line-total">{{ it.qty * (ds.productById(it.productId)?.price ?? 0) | currency: 'USD' }}</div>
            }

            <div class="t-total"><span>Total</span><span>{{ subtotal() | currency: 'USD' }}</span></div>

            <mat-form-field appearance="outline">
              <mat-label>Forma de pago</mat-label>
              <mat-select [value]="method()" (selectionChange)="method.set($event.value)" aria-label="Forma de pago">
                <mat-option value="EFECTIVO">Efectivo</mat-option>
                <mat-option value="TRANSFERENCIA">Transferencia</mat-option>
                <mat-option value="TARJETA">Tarjeta</mat-option>
              </mat-select>
            </mat-form-field>

            @if (method() === 'EFECTIVO') {
              <div class="cash-row">
                <span>Efectivo recibido</span>
                <strong>{{ cashCents() / 100 | currency: 'USD' }}</strong>
              </div>
              <div class="keypad" role="group" aria-label="Teclado numérico para el efectivo recibido">
                @for (k of keys; track k) {
                  <button mat-stroked-button type="button" (click)="keypad(k)" [attr.aria-label]="keyLabel(k)">
                    {{ k }}
                  </button>
                }
              </div>
              <div class="pad-extra">
                <button mat-stroked-button type="button" (click)="keypad('C')">Limpiar</button>
                <button mat-stroked-button type="button" (click)="exact()">Importe exacto</button>
              </div>
              @if (changeCents() !== null) {
                <div class="cash-row change">
                  <span>Cambio</span>
                  <strong>{{ changeCents()! / 100 | currency: 'USD' }}</strong>
                </div>
              } @else if (cashCents() > 0) {
                <p class="dlg-error">Faltan {{ (totalCents() - cashCents()) / 100 | currency: 'USD' }}</p>
              }
            }

            <button mat-flat-button color="primary" class="charge-btn" [disabled]="!canCharge()" (click)="charge()">
              <mat-icon>payments</mat-icon> Cobrar {{ subtotal() | currency: 'USD' }}
            </button>
          }
        </aside>
      </div>
    </div>
  `,
  styles: [
    `
      .pos h1 { display: flex; align-items: center; gap: 8px; }
      .wh-select { width: 260px; font-size: 14px; }
      .pos-grid { display: grid; grid-template-columns: 1fr 340px; gap: 16px; align-items: start; }
      @media (max-width: 960px) { .pos-grid { grid-template-columns: 1fr; } .ticket { position: static; } }
      .search { width: 100%; font-size: 15px; }
      .cat-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 14px; }
      .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
      .tile {
        display: flex; flex-direction: column; gap: 4px; text-align: left; padding: 10px;
        background: #fff; border: 1px solid #e3eaf1; border-radius: 10px; cursor: pointer;
        transition: box-shadow 0.15s ease, transform 0.1s ease; font: inherit; color: inherit;
      }
      .tile-img { width: 100%; height: 62px; object-fit: cover; border-radius: 8px; }
      .tile:hover { box-shadow: 0 3px 10px rgba(16, 32, 52, 0.14); }
      .tile:active { transform: scale(0.98); }
      .tile:disabled { opacity: 0.55; cursor: not-allowed; }
      .tile-name {
        font-size: 13px; font-weight: 600; color: #1a2636; line-height: 1.25;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .tile-meta { font-size: 11px; color: #8a9bab; }
      .tile-bottom { display: flex; justify-content: space-between; align-items: center; margin-top: 4px; }
      .tile-price { font-weight: 700; color: #1a3352; }
      .ticket { position: sticky; top: 76px; }
      .t-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 4px 0; }
      .t-info { display: flex; flex-direction: column; min-width: 0; }
      .t-name { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .t-sub { font-size: 11px; color: #6b8599; }
      .t-actions { display: flex; align-items: center; }
      .t-line-total { text-align: right; font-size: 12px; color: #5c7386; margin-bottom: 4px; }
      .t-total { display: flex; justify-content: space-between; font-weight: 700; font-size: 16px; border-top: 1px solid #eef1f5; padding-top: 10px; margin: 8px 0; }
      .cash-row { display: flex; justify-content: space-between; align-items: center; font-size: 14px; margin: 6px 0; }
      .cash-row strong { font-variant-numeric: tabular-nums; }
      .cash-row.change strong { color: #1e7d3c; }
      .keypad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0; }
      .keypad button { height: 44px; font-size: 16px; font-weight: 600; }
      .pad-extra { display: flex; gap: 8px; margin-bottom: 10px; }
      .pad-extra button { flex: 1; }
      .charge-btn { width: 100%; height: 48px; font-size: 16px; margin-top: 8px; }
    `,
  ],
})
export class PosComponent {
  protected readonly ds = inject(DataService);
  protected readonly notif = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected img(p: { category: string }): string {
    return productImageFor(p);
  }

  protected readonly categories = CATEGORIES;
  protected readonly whId = signal<number | null>(this.ds.warehouses()[0]?.id ?? null);
  protected readonly search = signal('');
  protected readonly category = signal('');
  protected readonly cart = signal<CartItem[]>([]);
  protected readonly method = signal<PaymentMethod>('EFECTIVO');
  protected readonly cashCents = signal(0); // el efectivo se teclea en centavos (1250 → $12.50)

  protected readonly keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', '⌫'];

  protected readonly shown = computed(() => {
    const f = this.search().trim().toLowerCase();
    const c = this.category();
    return this.ds
      .products()
      .filter(p => (c ? p.category === c : true))
      .filter(p => (f ? `${p.name} ${p.sku}`.toLowerCase().includes(f) : true));
  });

  protected readonly subtotal = computed(() =>
    this.cart().reduce((s, it) => s + it.qty * (this.ds.productById(it.productId)?.price ?? 0), 0),
  );

  protected readonly totalCents = computed(() => Math.round(this.subtotal() * 100));

  protected readonly changeCents = computed<number | null>(() => {
    if (this.method() !== 'EFECTIVO') return null;
    const cash = this.cashCents();
    return cash >= this.totalCents() ? cash - this.totalCents() : null;
  });

  protected readonly canCharge = computed(
    () =>
      this.cart().length > 0 &&
      this.whId() !== null &&
      (this.method() !== 'EFECTIVO' || this.cashCents() >= this.totalCents()),
  );

  protected onSearch(value: string): void {
    this.search.set(value);
  }

  protected onCategory(value: string): void {
    this.category.set(value);
  }

  protected keyLabel(k: string): string {
    if (k === '⌫') return 'Borrar último dígito';
    if (k === '00') return 'Doble cero';
    return `Tecla ${k}`;
  }

  protected keypad(k: string): void {
    if (k === 'C') {
      this.cashCents.set(0);
      return;
    }
    if (k === '⌫') {
      this.cashCents.set(Math.floor(this.cashCents() / 10));
      return;
    }
    const add = k === '00' ? 100 : Number(k);
    const next = this.cashCents() * (k === '00' ? 1 : 10) + add;
    if (next <= 99999999) this.cashCents.set(next);
  }

  protected exact(): void {
    this.cashCents.set(this.totalCents());
  }

  protected qtyIn(productId: number): number {
    return this.whId() === null ? 0 : this.ds.qtyIn(productId, this.whId() as number);
  }

  protected add(productId: number): void {
    const stock = this.qtyIn(productId);
    this.cart.update(c => {
      const current = c.find(x => x.productId === productId)?.qty ?? 0;
      if (current >= stock) {
        this.sb.open('No hay más stock disponible de ese producto', 'OK', { duration: 2500 });
        return c;
      }
      return c.some(x => x.productId === productId)
        ? c.map(x => (x.productId === productId ? { ...x, qty: x.qty + 1 } : x))
        : [...c, { productId, qty: 1 }];
    });
  }

  protected dec(productId: number): void {
    this.cart.update(c =>
      c.map(x => (x.productId === productId ? { ...x, qty: x.qty - 1 } : x)).filter(x => x.qty > 0),
    );
  }

  protected removeLine(productId: number): void {
    this.cart.update(c => c.filter(x => x.productId !== productId));
  }

  protected charge(): void {
    const whId = this.whId();
    if (whId === null || this.cart().length === 0) return;
    const method = this.method();
    const res = this.ds.placeOrder('Cliente de mostrador', whId, this.cart(), 'PAGADO');
    if (!res.ok || !res.order) {
      this.sb.open(res.error ?? 'No se pudo registrar la venta', 'Cerrar', { duration: 4500 });
      return;
    }
    const paid = method === 'EFECTIVO' ? this.cashCents() / 100 : null;
    this.cart.set([]);
    this.cashCents.set(0);
    this.notif.sale(res.order);
    this.notif.scanLowStock();
    this.dialog.open(TicketDialog, { width: '400px', maxWidth: '95vw', data: { order: res.order, method, paid } });
    this.sb.open(`Venta #${res.order.id} cobrada (${method})`, 'OK', { duration: 2500 });
  }
}
