import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard · Gestión Comercial',
    loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent),
  },
  {
    path: 'ventas',
    title: 'Ventas · Gestión Comercial',
    loadComponent: () => import('./pages/sales.component').then(m => m.SalesComponent),
  },
  {
    path: 'pedidos',
    title: 'Pedidos · Gestión Comercial',
    loadComponent: () => import('./pages/orders.component').then(m => m.OrdersComponent),
  },
  {
    path: 'inventario',
    title: 'Inventario · Gestión Comercial',
    loadComponent: () => import('./pages/inventory.component').then(m => m.InventoryComponent),
  },
  {
    path: 'productos',
    title: 'Productos · Gestión Comercial',
    loadComponent: () => import('./pages/products.component').then(m => m.ProductsComponent),
  },
  {
    path: 'almacenes',
    title: 'Almacenes · Gestión Comercial',
    loadComponent: () => import('./pages/warehouses.component').then(m => m.WarehousesComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
