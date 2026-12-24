import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';

interface NavItem { path: string; icon: string; label: string; }

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly handsetState = toSignal(
    this.breakpoints.observe([Breakpoints.XSmall, Breakpoints.Small]),
    { initialValue: { matches: false, breakpoints: {} } },
  );

  protected readonly isHandset = computed(() => this.handsetState().matches);
  protected readonly sidenavMode = computed<'over' | 'side'>(() => (this.isHandset() ? 'over' : 'side'));
  protected readonly sidenavOpened = signal(true);

  protected readonly nav: NavItem[] = [
    { path: 'dashboard', icon: 'dashboard', label: 'Dashboard' },
    { path: 'ventas', icon: 'shopping_cart', label: 'Ventas' },
    { path: 'pedidos', icon: 'receipt_long', label: 'Pedidos' },
    { path: 'inventario', icon: 'inventory_2', label: 'Inventario' },
    { path: 'productos', icon: 'category', label: 'Productos' },
    { path: 'almacenes', icon: 'store', label: 'Almacenes' },
  ];

  constructor() {
    effect(() => this.sidenavOpened.set(!this.isHandset()));
  }

  protected onNav(): void {
    if (this.isHandset()) this.sidenavOpened.set(false);
  }
}
