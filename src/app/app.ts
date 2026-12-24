import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatButtonModule } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from './auth.service';
import { NotificationService, NotifType } from './notification.service';
import { Permission } from './data.service';

interface NavItem { path: string; icon: string; label: string; permission: Permission; }

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatBadgeModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly notif = inject(NotificationService);

  private readonly handsetState = toSignal(
    this.breakpoints.observe([Breakpoints.XSmall, Breakpoints.Small]),
    { initialValue: { matches: false, breakpoints: {} } },
  );

  protected readonly isHandset = computed(() => this.handsetState().matches);
  protected readonly sidenavMode = computed<'over' | 'side'>(() => (this.isHandset() ? 'over' : 'side'));
  protected readonly sidenavOpened = signal(true);

  // El menú se filtra según los permisos del rol del usuario con sesión iniciada.
  protected readonly nav: NavItem[] = [
    { path: 'dashboard', icon: 'dashboard', label: 'Dashboard', permission: 'dashboard:view' },
    { path: 'pos', icon: 'point_of_sale', label: 'Punto de venta', permission: 'pos:use' },
    { path: 'ventas', icon: 'shopping_cart', label: 'Ventas', permission: 'ventas:view' },
    { path: 'pedidos', icon: 'receipt_long', label: 'Pedidos', permission: 'pedidos:view' },
    { path: 'inventario', icon: 'inventory_2', label: 'Inventario', permission: 'inventario:view' },
    { path: 'productos', icon: 'category', label: 'Productos', permission: 'productos:view' },
    { path: 'almacenes', icon: 'store', label: 'Almacenes', permission: 'almacenes:view' },
    { path: 'reportes', icon: 'analytics', label: 'Reportes', permission: 'reportes:view' },
    { path: 'usuarios', icon: 'group', label: 'Usuarios', permission: 'usuarios:manage' },
    { path: 'roles', icon: 'admin_panel_settings', label: 'Roles', permission: 'usuarios:manage' },
  ];

  protected readonly filteredNav = computed(() =>
    this.nav.filter(item => this.auth.can(item.permission)),
  );

  constructor() {
    effect(() => this.sidenavOpened.set(!this.isHandset()));
  }

  protected onNav(): void {
    if (this.isHandset()) this.sidenavOpened.set(false);
  }

  protected notifIcon(type: NotifType): string {
    if (type === 'stock') return 'inventory_2';
    if (type === 'pedido') return 'receipt_long';
    if (type === 'venta') return 'point_of_sale';
    if (type === 'alerta') return 'warning_amber';
    return 'info';
  }

  protected logout(): void {
    this.auth.logout();
    if (this.isHandset()) this.sidenavOpened.set(false);
    this.router.navigateByUrl('/login');
  }
}
