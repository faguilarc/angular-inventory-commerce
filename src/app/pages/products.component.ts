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
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../auth.service';
import { CATEGORIES, DataService, Product } from '../data.service';
import { ConfirmDialog } from '../confirm-dialog';
import { productImage, productImageFor } from '../product-image';

@Component({
  selector: 'app-product-dialog',
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.product ? 'Editar producto' : 'Nuevo producto' }}</h2>
    <mat-dialog-content>
      <div class="dlg-form">
        <div class="dlg-preview">
          <img [src]="img()" alt="Vista previa de la imagen del producto" />
          <span>Imagen asignada automáticamente por categoría</span>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>SKU</mat-label>
          <input matInput [(ngModel)]="sku" placeholder="Ej. MAT-010" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput [(ngModel)]="name" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Categoría</mat-label>
          <mat-select [(ngModel)]="category">
            @for (c of categories; track c) {
              <mat-option [value]="c">{{ c }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Proveedor</mat-label>
          <input matInput [(ngModel)]="supplier" placeholder="Ej. Cementos La Habana" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Precio de venta ($)</mat-label>
          <input matInput type="number" [(ngModel)]="price" min="0" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Coste ($)</mat-label>
          <input matInput type="number" [(ngModel)]="cost" min="0" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Stock mínimo (alerta)</mat-label>
          <input matInput type="number" [(ngModel)]="minStock" min="0" />
        </mat-form-field>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="!valid" (click)="save(ref)">Guardar</button>
    </mat-dialog-actions>
  `,
})
export class ProductDialog {
  protected readonly categories = CATEGORIES;
  protected readonly data = inject<{ product: Product | null }>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ProductDialog>>(MatDialogRef);

  protected sku = '';
  protected name = '';
  protected category = '';
  protected supplier = '';
  protected price: number | null = null;
  protected cost: number | null = null;
  protected minStock: number | null = 0;

  constructor() {
    const p = this.data.product;
    if (p) {
      this.sku = p.sku;
      this.name = p.name;
      this.category = p.category;
      this.supplier = p.supplier;
      this.price = p.price;
      this.cost = p.cost;
      this.minStock = p.minStock;
    }
  }

  protected img(): string {
    return productImage(this.category);
  }

  protected get valid(): boolean {
    return (
      this.sku.trim().length > 0 &&
      this.name.trim().length > 0 &&
      !!this.category &&
      this.supplier.trim().length > 0 &&
      (this.price ?? 0) > 0 &&
      (this.cost ?? 0) >= 0 &&
      (this.minStock ?? 0) >= 0
    );
  }

  protected save(ref: MatDialogRef<ProductDialog>): void {
    ref.close({
      sku: this.sku.trim(),
      name: this.name.trim(),
      category: this.category,
      supplier: this.supplier.trim(),
      price: Number(this.price),
      cost: Number(this.cost),
      minStock: Number(this.minStock),
    });
  }
}

@Component({
  selector: 'app-products',
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Productos</h1>
        <mat-form-field appearance="outline" class="search">
          <mat-label>Buscar</mat-label>
          <input matInput #q (input)="onFilter(q.value)" placeholder="Nombre, SKU o categoría" aria-label="Buscar productos" />
          <mat-icon matPrefix>search</mat-icon>
        </mat-form-field>
        @if (canEdit()) {
          <button mat-flat-button color="primary" (click)="add()">
            <mat-icon>add</mat-icon> Nuevo producto
          </button>
        }
      </div>

      <div class="tbl-block">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th></th>
                <th>SKU</th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Proveedor</th>
                <th class="num">Precio</th>
                <th class="num">Stock total</th>
                @if (canEdit()) {
                  <th class="actions">Acciones</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (p of pageRows(); track p.id) {
                <tr>
                  <td><img [src]="img(p)" class="thumb" alt="" /></td>
                  <td class="sku">{{ p.sku }}</td>
                  <td>{{ p.name }}</td>
                  <td><span class="chip neutral">{{ p.category }}</span></td>
                  <td>{{ p.supplier }}</td>
                  <td class="num">{{ p.price | currency: 'USD' }}</td>
                  <td class="num" [class.low]="ds.totalQty(p.id) < p.minStock">{{ ds.totalQty(p.id) }}</td>
                  @if (canEdit()) {
                    <td class="actions">
                      <button mat-icon-button (click)="edit(p)" [attr.aria-label]="'Editar ' + p.name" matTooltip="Editar">
                        <mat-icon>edit</mat-icon>
                      </button>
                      <button mat-icon-button (click)="remove(p)" [attr.aria-label]="'Eliminar ' + p.name" matTooltip="Eliminar">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </td>
                  }
                </tr>
              } @empty {
                <tr><td colspan="8"><p class="empty">Sin resultados para “{{ filter() }}”.</p></td></tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          class="pag"
          [length]="filtered().length"
          [pageIndex]="page()"
          [pageSize]="size()"
          [pageSizeOptions]="[5, 10, 25, 50]"
          (page)="onPage($event)"
          showFirstLastButtons
          aria-label="Paginación de productos"
        ></mat-paginator>
      </div>
    </div>
  `,
  styles: [
    `
      .search { width: 280px; font-size: 14px; }
    `,
  ],
})
export class ProductsComponent {
  protected readonly ds = inject(DataService);
  protected readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly sb = inject(MatSnackBar);

  protected img(p: Pick<Product, 'category'>): string {
    return productImageFor(p);
  }

  protected readonly canEdit = computed(() => this.auth.can('productos:edit'));

  protected readonly filter = signal('');
  protected readonly page = signal(0);
  protected readonly size = signal(10);

  protected readonly filtered = computed(() => {
    const f = this.filter().trim().toLowerCase();
    const all = this.ds.products();
    return f ? all.filter(p => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(f)) : all;
  });

  protected readonly pageRows = computed(() => {
    const start = this.page() * this.size();
    return this.filtered().slice(start, start + this.size());
  });

  protected onFilter(value: string): void {
    this.filter.set(value);
    this.page.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
  }

  protected add(): void {
    this.dialog
      .open(ProductDialog, { width: '460px', maxWidth: '95vw', data: { product: null } })
      .afterClosed()
      .subscribe((res: Omit<Product, 'id'> | undefined) => {
        if (!res) return;
        this.ds.addProduct(res);
        this.sb.open('Producto creado', 'OK', { duration: 2500 });
      });
  }

  protected edit(p: Product): void {
    this.dialog
      .open(ProductDialog, { width: '460px', maxWidth: '95vw', data: { product: p } })
      .afterClosed()
      .subscribe((res: Omit<Product, 'id'> | undefined) => {
        if (!res) return;
        this.ds.saveProduct({ ...p, ...res });
        this.sb.open('Producto actualizado', 'OK', { duration: 2500 });
      });
  }

  protected remove(p: Product): void {
    this.dialog
      .open(ConfirmDialog, {
        width: '380px',
        maxWidth: '95vw',
        data: {
          title: 'Eliminar producto',
          message: `¿Eliminar "${p.name}"? El stock asociado también se elimina.`,
        },
      })
      .afterClosed()
      .subscribe(ok => {
        if (ok) {
          this.ds.deleteProduct(p.id);
          this.sb.open('Producto eliminado', 'OK', { duration: 2500 });
        }
      });
  }
}
