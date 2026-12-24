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
import { CATEGORIES, CartItem, DataService } from '../data.service';
import { NotificationService } from '../notification.service';
import { productImageFor } from '../product-image';

@Component({
  selector: 'app-checkout-dialog',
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
    <h2 mat-dialog-title>Realizar pedido</h2>
    <mat-dialog-content>
      <div class="dlg-form">
        <mat-form-field appearance="outline">
          <mat-label>Cliente</mat-label>
          <input matInput [(ngModel)]="customer" placeholder="Nombre o razón social" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Despachar desde</mat-label>
          <mat-select [(ngModel)]="warehouseId">
            @for (w of ds.warehouses(); track w.id) {
              <mat-option [value]="w.id">{{ w.name }} ({{ w.location }})</mat-option>
            }
          </mat-select>
          <mat-hint>El stock se descuenta del almacén elegido.</mat-hint>
        </mat-form-field>
        <p class="sku">Total: {{ data.total | currency: 'USD' }} · {{ data.items.length }} línea(s)</p>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="!customer.trim() || !warehouseId" (click)="confirm(ref)">
        Confirmar pedido
      </button>
    </mat-dialog-actions>
  `,
})
export class CheckoutDialog {
  protected readonly ds = inject(DataService);
  protected readonly ref = inject<MatDialogRef<CheckoutDialog>>(MatDialogRef);
  protected readonly data = inject<{ items: CartItem[]; total: number }>(MAT_DIALOG_DATA);
  protected customer = '';
  protected warehouseId: number | null = null;

  protected confirm(ref: MatDialogRef<CheckoutDialog>): void {
    ref.close({ customer: this.customer, warehouseId: this.warehouseId as number });
  }
}

@Component({
  selector: 'app-sales',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Ventas</h1>
        <button mat-flat-button color="primary" [disabled]="count() === 0" (click)="checkout()">
          <mat-icon>receipt_long</mat-icon> Realizar pedido ({{ count() }})
        </button>
      </div>

      <div class="sales-grid">
        <div>
          <div class="cat-row">
            <button
              mat-stroked-button
              [color]="category() === '' ? 'primary' : 'basic'"
              (click)="category.set('')"
            >
              Todas
            </button>
            @for (c of categories; track c) {
              <button
                mat-stroked-button
                [color]="category() === c ? 'primary' : 'basic'"
                (click)="category.set(c)"
              >
                {{ c }}
              </button>
            }
          </div>

          <div class="catalog">
            @for (p of shown(); track p.id) {
              <div class="product-card">
                <img [src]="img(p)" class="card-img" alt="" />
                <div class="product-top">
                  <span class="chip neutral">{{ p.category }}</span>
                  <span class="chip" [class]="ds.totalQty(p.id) > 0 ? 'ok' : 'bad'">
                    stock {{ ds.totalQty(p.id) }}
                  </span>
                </div>
                <div class="product-name">{{ p.name }}</div>
                <div class="sku">{{ p.sku }}</div>
                <div class="product-bottom">
                  <span class="price">{{ p.price | currency: 'USD' }}</span>
                  <button
                    mat-icon-button
                    color="primary"
                    [disabled]="ds.totalQty(p.id) === 0"
                    (click)="add(p.id)"
                    aria-label="Agregar al carrito"
                  >
                    <mat-icon>add_shopping_cart</mat-icon>
                  </button>
                </div>
              </div>
            }
          </div>
        </div>

        <div class="cart card">
          <h2 class="card-title">
            <mat-icon>shopping_cart</mat-icon> Carrito
          </h2>
          @if (cart().length === 0) {
            <p class="empty">Aún no has agregado productos. Toca el icono de un producto para sumarlo.</p>
          } @else {
            @for (it of cart(); track it.productId) {
              <div class="cart-row">
                <div class="cart-info">
                  <span>{{ ds.productById(it.productId)?.name }}</span>
                  <span class="sku">
                    {{ it.qty }} × {{ ds.productById(it.productId)?.price | currency: 'USD' }}
                  </span>
                </div>
                <div class="cart-actions">
                  <button mat-icon-button (click)="dec(it.productId)" aria-label="Quitar uno">
                    <mat-icon>remove_circle_outline</mat-icon>
                  </button>
                  <span class="qty">{{ it.qty }}</span>
                  <button mat-icon-button (click)="add(it.productId)" aria-label="Sumar uno">
                    <mat-icon>add_circle_outline</mat-icon>
                  </button>
                  <button mat-icon-button (click)="removeItem(it.productId)" aria-label="Eliminar línea">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
              <div class="cart-line-total">
                {{ it.qty * (ds.productById(it.productId)?.price ?? 0) | currency: 'USD' }}
              </div>
            }
            <div class="cart-total">
              <span>Total</span>
              <span>{{ subtotal() | currency: 'USD' }}</span>
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .sales-grid { display: grid; grid-template-columns: 1fr 300px; gap: 18px; align-items: start; }
      @media (max-width: 900px) { .sales-grid { grid-template-columns: 1fr; } }
      .cat-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
      .catalog { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; }
      .product-card { background: #fff; border-radius: 10px; padding: 12px; box-shadow: 0 1px 3px rgba(16,32,52,.08); display: flex; flex-direction: column; gap: 6px; }
      .card-img { width: 100%; height: 84px; object-fit: cover; border-radius: 8px; }
      .product-top { display: flex; justify-content: space-between; gap: 6px; }
      .product-name { font-size: 14px; font-weight: 500; color: #1a2636; }
      .product-bottom { display: flex; justify-content: space-between; align-items: center; margin-top: 4px; }
      .price { font-weight: 700; color: #1a3352; }
      .cart { position: sticky; top: 76px; }
      .cart-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; }
      .cart-info { display: flex; flex-direction: column; min-width: 0; }
      .cart-info span:first-child { font-size: 13px; overflow: hidden; text-overflow: ellipsis; }
      .cart-actions { display: flex; align-items: center; }
      .qty { min-width: 22px; text-align: center; font-weight: 600; }
      .cart-line-total { text-align: right; font-size: 12px; color: #5c7386; margin-bottom: 6px; }
      .cart-total { display: flex; justify-content: space-between; font-weight: 700; font-size: 16px; border-top: 1px solid #eef1f5; padding-top: 10px; margin-top: 6px; }
    `,
  ],
})
export class SalesComponent {
  protected readonly ds = inject(DataService);
  protected readonly notif = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected img(p: { category: string }): string {
    return productImageFor(p);
  }

  protected readonly categories = CATEGORIES;
  protected readonly category = signal('');
  protected readonly cart = signal<CartItem[]>([]);

  protected readonly shown = computed(() => {
    const c = this.category();
    const all = this.ds.products();
    return c ? all.filter(p => p.category === c) : all;
  });

  protected readonly subtotal = computed(() =>
    this.cart().reduce((s, it) => s + it.qty * (this.ds.productById(it.productId)?.price ?? 0), 0),
  );

  protected readonly count = computed(() => this.cart().reduce((s, it) => s + it.qty, 0));

  protected add(id: number): void {
    this.cart.update(c => {
      const existing = c.find(x => x.productId === id);
      return existing
        ? c.map(x => (x.productId === id ? { ...x, qty: x.qty + 1 } : x))
        : [...c, { productId: id, qty: 1 }];
    });
  }

  protected dec(id: number): void {
    this.cart.update(c =>
      c.map(x => (x.productId === id ? { ...x, qty: x.qty - 1 } : x)).filter(x => x.qty > 0),
    );
  }

  protected removeItem(id: number): void {
    this.cart.update(c => c.filter(x => x.productId !== id));
  }

  protected checkout(): void {
    this.dialog
      .open(CheckoutDialog, { width: '460px', maxWidth: '95vw', data: { items: this.cart(), total: this.subtotal() } })
      .afterClosed()
      .subscribe((res: { customer: string; warehouseId: number } | undefined) => {
        if (!res) return;
        const result = this.ds.placeOrder(res.customer, res.warehouseId, this.cart());
        if (result.ok) {
          this.cart.set([]);
          this.notif.newOrder(result.order!);
          this.notif.scanLowStock();
          this.sb.open(`Pedido #${result.order!.id} registrado`, 'OK', { duration: 3000 });
        } else {
          this.sb.open(result.error ?? 'No se pudo registrar el pedido', 'Cerrar', { duration: 4500 });
        }
      });
  }
}
