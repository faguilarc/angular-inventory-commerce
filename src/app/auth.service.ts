import { Injectable, computed, inject, signal } from '@angular/core';
import { ADMIN_ROLE_ID, DataService, Permission, Role, User } from './data.service';
import { NotificationService } from './notification.service';

const SESSION_KEY = 'gestion-comercial-session-v1';

/**
 * Sesión de demo: el usuario y su rol viven en localStorage.
 * El permiso se resuelve contra el rol del usuario (ver DataService).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly ds = inject(DataService);
  private readonly notif = inject(NotificationService);
  private readonly _currentUser = signal<User | null>(null);

  readonly currentUser = this._currentUser.asReadonly();
  readonly role = computed<Role | undefined>(() => {
    const u = this._currentUser();
    return u ? this.ds.roleById(u.roleId) : undefined;
  });
  readonly isAdmin = computed(() => this.role()?.id === ADMIN_ROLE_ID);

  constructor() {
    // Restaura la sesión guardada si el usuario sigue existiendo y activo.
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const id = JSON.parse(raw) as number;
        const u = this.ds.users().find(x => x.id === id && x.active);
        if (u) this._currentUser.set(u);
      }
    } catch {
      // sesión corrupta → se ignora
    }
  }

  login(username: string, password: string): { ok: boolean; error?: string } {
    const uname = username.trim().toLowerCase();
    const u = this.ds.users().find(x => x.username.toLowerCase() === uname);
    if (!u) return { ok: false, error: 'Usuario no encontrado.' };
    if (!u.active) return { ok: false, error: 'El usuario está desactivado. Contacta al administrador.' };
    if (u.password !== password) return { ok: false, error: 'Contraseña incorrecta.' };
    this._currentUser.set(u);
    this.notif.push(
      'sistema',
      'Sesión iniciada',
      `${u.fullName} entró como ${this.ds.roleById(u.roleId)?.name ?? '—'}.`,
    );
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(u.id));
    } catch {
      // sin storage: la sesión vive solo en memoria
    }
    return { ok: true };
  }

  logout(): void {
    this._currentUser.set(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // sin storage
    }
  }

  can(permission: Permission): boolean {
    return this.role()?.permissions.includes(permission) ?? false;
  }
}
