import { Injectable, computed, inject, signal } from '@angular/core';
import { DataService, Order } from './data.service';

export type NotifType = 'stock' | 'pedido' | 'venta' | 'sistema' | 'alerta';

export interface NotifItem {
  id: number;
  ts: string;
  type: NotifType;
  title: string;
  message: string;
  read: boolean;
}

const KEY = 'gestion-comercial-notificaciones-v1';
const MAX_ITEMS = 50;

/**
 * Centro de notificaciones: mezcla avisos de lógica de negocio
 * (stock bajo, pedidos, ventas) y de sistema (sesión, arranque).
 * Persistido en localStorage con deduplicación de alertas de stock.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly ds = inject(DataService);
  private readonly _items = signal<NotifItem[]>([]);

  readonly items = this._items.asReadonly();
  readonly unread = computed(() => this._items().filter(n => !n.read).length);

  private seq = 0;

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this._items.set(JSON.parse(raw) as NotifItem[]);
    } catch {
      // datos corruptos → se reinicia la bandeja
    }
    this.seq = (this._items()[0]?.id ?? 0);

    if (!this._items().length) {
      this.push('sistema', 'Sistema listo', 'Datos de demostración cargados correctamente.');
    }
    this.scanLowStock();
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this._items()));
    } catch {
      // sin almacenamiento
    }
  }

  push(type: NotifType, title: string, message: string): void {
    this._items.update(list =>
      [{ id: ++this.seq, ts: new Date().toISOString(), type, title, message, read: false }, ...list].slice(0, MAX_ITEMS),
    );
    this.persist();
  }

  markAllRead(): void {
    this._items.update(list => list.map(n => (n.read ? n : { ...n, read: true })));
    this.persist();
  }

  /** Venta cobrada en el POS. */
  sale(order: Order): void {
    this.push(
      'venta',
      `Venta #${order.id} cobrada`,
      `${this.ds.warehouseById(order.warehouseId)?.name ?? ''} — $${order.total.toFixed(2)} (${order.items.length} línea(s))`,
    );
  }

  /** Pedido creado desde Ventas (queda pendiente de pago). */
  newOrder(order: Order): void {
    this.push('pedido', `Nuevo pedido #${order.id}`, `${order.customer} — $${order.total.toFixed(2)} · estado ${order.status}`);
  }

  /** Cambio de estado relevante en la pipeline. */
  orderStatus(orderId: number, status: string): void {
    this.push('pedido', `Pedido #${orderId} → ${status}`, 'El estado del pedido fue actualizado.');
  }

  /**
   * Escanea productos bajo el mínimo y alerta una sola vez por producto
   * (mientras la alerta siga sin leer). Se llama tras cada venta.
   */
  scanLowStock(): void {
    for (const row of this.ds.lowStock()) {
      const name = row.product.name;
      const exists = this._items().some(n => n.type === 'stock' && !n.read && n.message.startsWith(name));
      if (!exists) {
        this.push(
          'stock',
          'Stock bajo mínimo',
          `${name}: ${row.total} uds disponibles (mínimo ${row.product.minStock}) — considera un pedido al proveedor ${row.product.supplier}.`,
        );
      }
    }
  }
}
