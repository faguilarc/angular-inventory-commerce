import { Routes } from '@angular/router';
import { permissionGuard, loggedInGuard } from './guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    title: 'Iniciar sesión · Gestión Comercial',
    canActivate: [loggedInGuard],
    loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'denegado',
    title: 'Acceso denegado · Gestión Comercial',
    loadComponent: () => import('./pages/no-access.component').then(m => m.NoAccessComponent),
  },
  {
    path: 'dashboard',
    title: 'Dashboard · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'dashboard:view' },
    loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent),
  },
  {
    path: 'pos',
    title: 'Punto de venta · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'pos:use' },
    loadComponent: () => import('./pages/pos.component').then(m => m.PosComponent),
  },
  {
    path: 'ventas',
    title: 'Ventas · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'ventas:view' },
    loadComponent: () => import('./pages/sales.component').then(m => m.SalesComponent),
  },
  {
    path: 'pedidos',
    title: 'Pedidos · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'pedidos:view' },
    loadComponent: () => import('./pages/orders.component').then(m => m.OrdersComponent),
  },
  {
    path: 'inventario',
    title: 'Inventario · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'inventario:view' },
    loadComponent: () => import('./pages/inventory.component').then(m => m.InventoryComponent),
  },
  {
    path: 'productos',
    title: 'Productos · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'productos:view' },
    loadComponent: () => import('./pages/products.component').then(m => m.ProductsComponent),
  },
  {
    path: 'almacenes',
    title: 'Almacenes · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'almacenes:view' },
    loadComponent: () => import('./pages/warehouses.component').then(m => m.WarehousesComponent),
  },
  {
    path: 'reportes',
    title: 'Reportes · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'reportes:view' },
    loadComponent: () => import('./pages/reports.component').then(m => m.ReportsComponent),
  },
  {
    path: 'usuarios',
    title: 'Usuarios · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'usuarios:manage' },
    loadComponent: () => import('./pages/users.component').then(m => m.UsersComponent),
  },
  {
    path: 'roles',
    title: 'Roles · Gestión Comercial',
    canActivate: [permissionGuard],
    data: { permission: 'usuarios:manage' },
    loadComponent: () => import('./pages/roles.component').then(m => m.RolesComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
