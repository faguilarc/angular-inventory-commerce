import { Injectable, computed, signal } from '@angular/core';

// ── Modelos ──────────────────────────────────────────────────────────────
export interface Warehouse { id: number; name: string; location: string; }
export interface Product { id: number; sku: string; name: string; category: string; supplier: string; price: number; cost: number; minStock: number; }
export interface StockRow { productId: number; warehouseId: number; qty: number; }
export interface Movement {
  id: number;
  date: string;
  type: 'IN' | 'OUT' | 'TRANSFER';
  productId: number;
  qty: number;
  fromWarehouseId?: number;
  toWarehouseId?: number;
  note?: string;
}
export type OrderStatus = 'NUEVO' | 'PAGADO' | 'ENVIADO' | 'ENTREGADO';
export interface OrderItem { productId: number; qty: number; price: number; }
export interface Order {
  id: number;
  date: string;
  customer: string;
  warehouseId: number;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
}

export interface CartItem { productId: number; qty: number; }

// ── Permisos, roles y usuarios ───────────────────────────────────────────
export type Permission =
  | 'dashboard:view'
  | 'pos:use'
  | 'ventas:view'
  | 'pedidos:view'
  | 'pedidos:status'
  | 'inventario:view'
  | 'inventario:move'
  | 'productos:view'
  | 'productos:edit'
  | 'almacenes:view'
  | 'almacenes:edit'
  | 'reportes:view'
  | 'usuarios:manage';

export const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard:view': 'Ver dashboard',
  'pos:use': 'Usar punto de venta',
  'ventas:view': 'Ver ventas',
  'pedidos:view': 'Ver pedidos',
  'pedidos:status': 'Cambiar estado de pedidos',
  'inventario:view': 'Ver inventario',
  'inventario:move': 'Registrar movimientos',
  'productos:view': 'Ver productos',
  'productos:edit': 'Editar productos',
  'almacenes:view': 'Ver almacenes',
  'almacenes:edit': 'Editar almacenes',
  'reportes:view': 'Ver reportes financieros',
  'usuarios:manage': 'Gestionar usuarios y roles',
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as Permission[];
export const ADMIN_ROLE_ID = 1;

export interface Role { id: number; name: string; permissions: Permission[]; }
export interface User {
  id: number;
  username: string;
  fullName: string;
  password: string; // demo sin backend: credenciales en claro, solo para la demo
  roleId: number;
  active: boolean;
}

export const CATEGORIES = ['MATERIALES', 'ELÉCTRICO', 'HERRAMIENTAS', 'FERRETERÍA', 'ILUMINACIÓN'];

interface Db {
  warehouses: Warehouse[];
  products: Product[];
  stock: StockRow[];
  movements: Movement[];
  orders: Order[];
  roles: Role[];
  users: User[];
  seq: number;
}

const KEY = 'gestion-comercial-demo-v3';

// ── Servicio de datos (signals + persistencia en localStorage) ───────────
// Capa de datos autocontenida: toda la lógica de negocio vive aquí, de modo
// que cambiar localStorage por un REST real solo toca este archivo.
@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly _warehouses = signal<Warehouse[]>([]);
  private readonly _products = signal<Product[]>([]);
  private readonly _stock = signal<StockRow[]>([]);
  private readonly _movements = signal<Movement[]>([]);
  private readonly _orders = signal<Order[]>([]);
  private readonly _roles = signal<Role[]>([]);
  private readonly _users = signal<User[]>([]);
  private seq = 0;

  readonly warehouses = this._warehouses.asReadonly();
  readonly products = this._products.asReadonly();
  readonly stock = this._stock.asReadonly();
  readonly movements = this._movements.asReadonly();
  readonly orders = this._orders.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly users = this._users.asReadonly();

  readonly inventoryValue = computed(() =>
    this._stock().reduce((sum, row) => sum + row.qty * (this.productById(row.productId)?.cost ?? 0), 0));

  readonly lowStock = computed(() =>
    this._products()
      .map(p => ({ product: p, total: this.totalQty(p.id) }))
      .filter(r => r.total < r.product.minStock));

  constructor() {
    this.load();
  }

  // ── Consultas ────────────────────────────────────────────────────────
  productById(id: number): Product | undefined {
    return this._products().find(p => p.id === id);
  }

  warehouseById(id: number): Warehouse | undefined {
    return this._warehouses().find(w => w.id === id);
  }

  totalQty(productId: number): number {
    return this._stock().filter(r => r.productId === productId).reduce((s, r) => s + r.qty, 0);
  }

  qtyIn(productId: number, warehouseId: number): number {
    return this._stock().find(r => r.productId === productId && r.warehouseId === warehouseId)?.qty ?? 0;
  }

  // ── Productos ────────────────────────────────────────────────────────
  addProduct(data: Omit<Product, 'id'>): void {
    this._products.update(list => [...list, { ...data, id: ++this.seq }]);
    this.persist();
  }

  saveProduct(p: Product): void {
    this._products.update(list => list.map(x => (x.id === p.id ? p : x)));
    this.persist();
  }

  deleteProduct(id: number): void {
    this._products.update(list => list.filter(x => x.id !== id));
    this._stock.update(rows => rows.filter(r => r.productId !== id));
    this.persist();
  }

  // ── Almacenes ────────────────────────────────────────────────────────
  addWarehouse(data: Omit<Warehouse, 'id'>): void {
    this._warehouses.update(list => [...list, { ...data, id: ++this.seq }]);
    this.persist();
  }

  saveWarehouse(w: Warehouse): void {
    this._warehouses.update(list => list.map(x => (x.id === w.id ? w : x)));
    this.persist();
  }

  deleteWarehouse(id: number): void {
    this._warehouses.update(list => list.filter(x => x.id !== id));
    this._stock.update(rows => rows.filter(r => r.warehouseId !== id));
    this.persist();
  }

  // ── Movimientos de inventario ────────────────────────────────────────
  move(data: {
    type: 'IN' | 'OUT' | 'TRANSFER';
    productId: number;
    qty: number;
    fromWarehouseId?: number;
    toWarehouseId?: number;
    note?: string;
  }): { ok: boolean; error?: string } {
    const { type, productId, qty } = data;
    if (qty <= 0) return { ok: false, error: 'La cantidad debe ser mayor que cero.' };
    if (!this.productById(productId)) return { ok: false, error: 'Producto no válido.' };
    if (type === 'IN' && !data.toWarehouseId) return { ok: false, error: 'Indica el almacén de destino.' };
    if ((type === 'OUT' || type === 'TRANSFER') && !data.fromWarehouseId) {
      return { ok: false, error: 'Indica el almacén de origen.' };
    }
    if (type === 'TRANSFER' && data.fromWarehouseId === data.toWarehouseId) {
      return { ok: false, error: 'Origen y destino deben ser distintos.' };
    }
    if (type !== 'IN' && this.qtyIn(productId, data.fromWarehouseId as number) < qty) {
      return { ok: false, error: 'Stock insuficiente en el almacén de origen.' };
    }

    this._stock.update(rows => {
      const next = rows.map(r => ({ ...r }));
      const find = (pid: number, wid: number) =>
        next.find(r => r.productId === pid && r.warehouseId === wid);
      if (type === 'IN') {
        const dst = find(productId, data.toWarehouseId as number);
        if (dst) dst.qty += qty;
        else next.push({ productId, warehouseId: data.toWarehouseId as number, qty });
      } else {
        const src = find(productId, data.fromWarehouseId as number);
        if (src) src.qty -= qty;
        if (type === 'TRANSFER') {
          const dst = find(productId, data.toWarehouseId as number);
          if (dst) dst.qty += qty;
          else next.push({ productId, warehouseId: data.toWarehouseId as number, qty });
        }
      }
      return next.filter(r => r.qty !== 0);
    });

    const mv: Movement = { ...data, id: ++this.seq, date: new Date().toISOString() };
    this._movements.update(list => [mv, ...list]);
    this.persist();
    return { ok: true };
  }

  // ── Ventas / pedidos ─────────────────────────────────────────────────
  placeOrder(
    customer: string,
    warehouseId: number,
    items: CartItem[],
    status: OrderStatus = 'NUEVO',
  ): { ok: boolean; error?: string; order?: Order } {
    if (!customer.trim()) return { ok: false, error: 'Indica el nombre del cliente.' };
    if (!items.length) return { ok: false, error: 'El carrito está vacío.' };

    const shortages: string[] = [];
    for (const it of items) {
      const avail = this.qtyIn(it.productId, warehouseId);
      if (avail < it.qty) {
        shortages.push(`${this.productById(it.productId)?.name ?? 'Producto'} (disponible ${avail})`);
      }
    }
    if (shortages.length) {
      return { ok: false, error: 'Stock insuficiente: ' + shortages.join(', ') };
    }

    const id = ++this.seq;
    const orderItems: OrderItem[] = items.map(it => ({
      productId: it.productId,
      qty: it.qty,
      price: this.productById(it.productId)?.price ?? 0,
    }));
    const order: Order = {
      id,
      date: new Date().toISOString(),
      customer: customer.trim(),
      warehouseId,
      items: orderItems,
      total: orderItems.reduce((s, it) => s + it.qty * it.price, 0),
      status,
    };

    this._stock.update(rows =>
      rows
        .map(r => {
          const it = items.find(x => x.productId === r.productId && r.warehouseId === warehouseId);
          return it ? { ...r, qty: r.qty - it.qty } : r;
        })
        .filter(r => r.qty !== 0),
    );

    const outs: Movement[] = orderItems.map(it => ({
      id: ++this.seq,
      date: order.date,
      type: 'OUT',
      productId: it.productId,
      qty: it.qty,
      fromWarehouseId: warehouseId,
      note: `Pedido #${id}`,
    }));
    this._movements.update(list => [...outs, ...list]);
    this._orders.update(list => [order, ...list]);
    this.persist();
    return { ok: true, order };
  }

  setOrderStatus(id: number, status: OrderStatus): void {
    this._orders.update(list => list.map(o => (o.id === id ? { ...o, status } : o)));
    this.persist();
  }

  // ── Roles y usuarios ─────────────────────────────────────────────────
  roleById(id: number): Role | undefined {
    return this._roles().find(r => r.id === id);
  }

  addUser(data: Omit<User, 'id'>): { ok: boolean; error?: string } {
    const username = data.username.trim().toLowerCase();
    if (!username || !data.fullName.trim()) {
      return { ok: false, error: 'Usuario y nombre completo son obligatorios.' };
    }
    if (this._users().some(u => u.username.toLowerCase() === username)) {
      return { ok: false, error: `El usuario "${username}" ya existe.` };
    }
    if (!this.roleById(data.roleId)) return { ok: false, error: 'Rol no válido.' };
    this._users.update(list => [...list, { ...data, username, id: ++this.seq }]);
    this.persist();
    return { ok: true };
  }

  saveUser(u: User): { ok: boolean; error?: string } {
    const username = u.username.trim().toLowerCase();
    if (!username || !u.fullName.trim()) {
      return { ok: false, error: 'Usuario y nombre completo son obligatorios.' };
    }
    if (this._users().some(x => x.id !== u.id && x.username.toLowerCase() === username)) {
      return { ok: false, error: `El usuario "${username}" ya existe.` };
    }
    if (!this.roleById(u.roleId)) return { ok: false, error: 'Rol no válido.' };
    this._users.update(list =>
      list.map(x => (x.id === u.id ? { ...u, username } : x)),
    );
    this.persist();
    return { ok: true };
  }

  deleteUser(id: number): { ok: boolean; error?: string } {
    const u = this._users().find(x => x.id === id);
    if (!u) return { ok: false, error: 'Usuario no encontrado.' };
    if (u.roleId === ADMIN_ROLE_ID) {
      const otherAdmins = this._users().filter(
        x => x.roleId === ADMIN_ROLE_ID && x.active && x.id !== id,
      );
      if (!otherAdmins.length) {
        return { ok: false, error: 'No puedes eliminar al último administrador activo.' };
      }
    }
    this._users.update(list => list.filter(x => x.id !== id));
    this.persist();
    return { ok: true };
  }

  setUserActive(id: number, active: boolean): { ok: boolean; error?: string } {
    const u = this._users().find(x => x.id === id);
    if (!u) return { ok: false, error: 'Usuario no encontrado.' };
    if (!active && u.roleId === ADMIN_ROLE_ID) {
      const otherAdmins = this._users().filter(
        x => x.roleId === ADMIN_ROLE_ID && x.active && x.id !== id,
      );
      if (!otherAdmins.length) {
        return { ok: false, error: 'No puedes desactivar al último administrador activo.' };
      }
    }
    this._users.update(list => list.map(x => (x.id === id ? { ...x, active } : x)));
    this.persist();
    return { ok: true };
  }

  saveRolePermissions(role: Role): { ok: boolean; error?: string } {
    if (role.id === ADMIN_ROLE_ID) {
      return { ok: false, error: 'El rol Administrador está bloqueado (siempre todos los permisos).' };
    }
    this._roles.update(list => list.map(r => (r.id === role.id ? { ...role } : r)));
    this.persist();
    return { ok: true };
  }

  // ── Persistencia ─────────────────────────────────────────────────────
  private persist(): void {
    const db: Db = {
      warehouses: this._warehouses(),
      products: this._products(),
      stock: this._stock(),
      movements: this._movements(),
      orders: this._orders(),
      roles: this._roles(),
      users: this._users(),
      seq: this.seq,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      // almacenamiento no disponible (modo privado): la demo sigue en memoria
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const db = JSON.parse(raw) as Db;
        this._warehouses.set(db.warehouses ?? []);
        this._products.set(db.products ?? []);
        this._stock.set(db.stock ?? []);
        this._movements.set(db.movements ?? []);
        this._orders.set(db.orders ?? []);
        this._roles.set(db.roles ?? []);
        this._users.set(db.users ?? []);
        this.seq = db.seq ?? 0;
        if (this._products().length && this._users().length) return;
      }
    } catch {
      // datos corruptos → resembrar
    }
    this.seed();
  }

  private seed(): void {
    this._warehouses.set([
      { id: 1, name: 'Almacén Central', location: 'La Habana Vieja' },
      { id: 2, name: 'Sucursal Playa', location: 'Playa, La Habana' },
      { id: 3, name: 'Sucursal Miramar', location: 'Miramar, La Habana' },
    ]);

    const p = (id: number, sku: string, name: string, category: string, supplier: string, price: number, cost: number, minStock: number): Product =>
      ({ id, sku, name, category, supplier, price, cost, minStock });
    this._products.set([
      p(101, 'MAT-001', 'Cemento gris (saco 42.5 kg)', 'MATERIALES', 'Cementos La Habana', 12.5, 9.8, 40),
      p(102, 'MAT-002', 'Varilla de acero 3/8"', 'MATERIALES', 'ACERIX S.A.', 8.9, 6.7, 30),
      p(103, 'MAT-003', 'Bloque de mampostería 20x20x40', 'MATERIALES', 'Cementos La Habana', 2.3, 1.6, 100),
      p(104, 'MAT-004', 'Pintura esmalte 1 L', 'MATERIALES', 'ColorVivo', 14, 10.2, 20),
      p(105, 'ELE-001', 'Cable THHN 2.4 mm (rollo 100 m)', 'ELÉCTRICO', 'ElectroNorte', 22, 17.5, 12),
      p(106, 'ELE-002', 'Interruptor sencillo', 'ELÉCTRICO', 'ElectroNorte', 2.1, 1.3, 40),
      p(107, 'ELE-003', 'Foco LED 9 W', 'ILUMINACIÓN', 'ElectroNorte', 3.4, 2.2, 50),
      p(108, 'HER-001', 'Martillo de carpintero', 'HERRAMIENTAS', 'FerroGlobal', 9.5, 6.4, 15),
      p(109, 'HER-002', 'Destornillador plano', 'HERRAMIENTAS', 'FerroGlobal', 3.2, 1.9, 25),
      p(110, 'HER-003', 'Llave mixta 8"', 'HERRAMIENTAS', 'FerroGlobal', 5.8, 4.1, 18),
      p(111, 'FER-001', 'Tubería PVC 4" (6 m)', 'FERRETERÍA', 'Plastico del Este', 11.2, 8.3, 16),
      p(112, 'FER-002', 'Grifería de lavabo', 'FERRETERÍA', 'Plastico del Este', 18.6, 13.9, 10),
    ]);

    const q = (productId: number, warehouseId: number, qty: number): StockRow =>
      ({ productId, warehouseId, qty });
    this._stock.set([
      q(101, 1, 120), q(101, 2, 45),
      q(102, 1, 80), q(102, 3, 20),
      q(103, 1, 260), q(103, 2, 90),
      q(104, 1, 12), // por debajo del mínimo → alerta en dashboard
      q(105, 1, 14), q(105, 2, 9),
      q(106, 1, 55), q(106, 3, 22),
      q(107, 1, 70), q(107, 2, 35),
      q(108, 1, 10),
      q(109, 1, 30),
      q(110, 2, 25),
      q(111, 1, 18),
      q(112, 1, 3), q(112, 2, 4), // total 7 < mínimo 10 → alerta
    ]);

    this._movements.set([
      { id: 1, date: '2026-12-18T08:30:00', type: 'IN', productId: 101, qty: 60, toWarehouseId: 1, note: 'Recepción de proveedor' },
      { id: 2, date: '2026-12-19T10:05:00', type: 'TRANSFER', productId: 101, qty: 20, fromWarehouseId: 1, toWarehouseId: 2, note: 'Reabastecimiento Playa' },
      { id: 3, date: '2026-12-19T15:42:00', type: 'OUT', productId: 107, qty: 24, fromWarehouseId: 1, note: 'Pedido #3' },
      { id: 4, date: '2026-12-20T11:41:00', type: 'OUT', productId: 101, qty: 10, fromWarehouseId: 1, note: 'Pedido #1' },
      { id: 5, date: '2026-12-21T16:06:00', type: 'OUT', productId: 108, qty: 2, fromWarehouseId: 2, note: 'Pedido #2' },
    ]);

    const order = (id: number, date: string, customer: string, warehouseId: number, status: OrderStatus, items: OrderItem[]): Order =>
      ({ id, date, customer, warehouseId, status, items, total: items.reduce((s, it) => s + it.qty * it.price, 0) });
    this._orders.set([
      order(1, '2026-12-20T11:40:00', 'Construcciones del Este', 1, 'PAGADO', [
        { productId: 101, qty: 10, price: 12.5 },
        { productId: 102, qty: 6, price: 8.9 },
      ]),
      order(2, '2026-12-21T16:05:00', 'Taller Mecánico Vargas', 2, 'NUEVO', [
        { productId: 108, qty: 2, price: 9.5 },
        { productId: 109, qty: 3, price: 3.2 },
      ]),
      order(3, '2026-12-22T09:20:00', 'Hotel Costa Azul', 1, 'ENVIADO', [
        { productId: 107, qty: 24, price: 3.4 },
        { productId: 106, qty: 12, price: 2.1 },
        { productId: 111, qty: 4, price: 11.2 },
      ]),
    ]);

    this._roles.set([
      { id: 1, name: 'Administrador', permissions: [...ALL_PERMISSIONS] },
      { id: 2, name: 'Gerente', permissions: ALL_PERMISSIONS.filter(p => p !== 'usuarios:manage') },
      {
        id: 3,
        name: 'Cajero',
        permissions: ['dashboard:view', 'pos:use', 'ventas:view', 'pedidos:view'],
      },
      {
        id: 4,
        name: 'Almacenista',
        permissions: ['dashboard:view', 'inventario:view', 'inventario:move', 'productos:view', 'almacenes:view'],
      },
    ]);
    this._users.set([
      { id: 1, username: 'admin', fullName: 'Frank Aguilar Caraballo', password: 'admin123', roleId: 1, active: true },
      { id: 2, username: 'gerente', fullName: 'María Rodríguez', password: 'gerente123', roleId: 2, active: true },
      { id: 3, username: 'cajero', fullName: 'Carlos Pérez', password: 'cajero123', roleId: 3, active: true },
      { id: 4, username: 'almacen', fullName: 'Luisa Fernández', password: 'almacen123', roleId: 4, active: true },
    ]);

    this.seq = 6;

    // Pedidos históricos (últimos ~4 meses) para que Reportes y las tendencias
    // tengan datos que analizar desde el primer arranque.
    const h = (daysAgo: number, customer: string, wh: number, status: OrderStatus, items: Array<[number, number]>) => {
      const d = new Date(Date.now() - daysAgo * 86400000);
      const orderItems: OrderItem[] = items.map(([pid, qty]) => ({
        productId: pid,
        qty,
        price: this.productById(pid)?.price ?? 0,
      }));
      this._orders.update(list => [
        {
          id: ++this.seq,
          date: d.toISOString(),
          customer,
          warehouseId: wh,
          items: orderItems,
          total: orderItems.reduce((s, it) => s + it.qty * it.price, 0),
          status,
        },
        ...list,
      ]);
    };
    h(0, 'Cliente de mostrador', 1, 'PAGADO', [[104, 2], [109, 2]]);
    h(2, 'ElectroHogar PV', 2, 'ENTREGADO', [[107, 30], [106, 15], [105, 2]]);
    h(6, 'Construcciones del Este', 1, 'ENTREGADO', [[101, 25], [102, 15], [103, 60]]);
    h(11, 'Hotel Costa Azul', 1, 'ENTREGADO', [[107, 20], [112, 3], [111, 2]]);
    h(18, 'Materiales del Golfo', 3, 'PAGADO', [[103, 80], [104, 6]]);
    h(25, 'Taller Mecánico Vargas', 2, 'ENTREGADO', [[108, 4], [110, 5]]);
    h(33, 'Comercializadora Alius', 1, 'ENTREGADO', [[105, 4], [106, 20], [107, 35]]);
    h(42, 'Inversiones Camagüey', 2, 'ENTREGADO', [[102, 30], [101, 18]]);
    h(55, 'Ferretería El Progreso', 3, 'ENTREGADO', [[109, 12], [110, 8], [108, 6]]);
    h(70, 'Constructora del Malecón', 1, 'ENTREGADO', [[101, 40], [103, 120], [111, 8]]);
    h(85, 'Hotel Riviera', 2, 'ENTREGADO', [[107, 50], [112, 5], [104, 10]]);
    h(100, 'Servicios Integrales SO', 1, 'ENTREGADO', [[106, 40], [105, 3]]);
    h(115, 'Agro Oriente S.A.', 3, 'ENTREGADO', [[108, 10], [109, 15], [110, 12]]);
    h(130, 'ConstruPlaza', 1, 'ENTREGADO', [[102, 45], [101, 22], [103, 70]]);

    this.persist();
  }
}
