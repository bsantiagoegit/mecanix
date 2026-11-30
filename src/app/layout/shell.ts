import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthFacade } from '@core/auth';
import { WorkshopFacade } from '@core/workshops';
import { Icon } from '@shared/components/icon/icon';
import { AppIconName } from '@shared/components/icon/icons';
import { ToastContainer } from '@shared/components/toast-container/toast-container';

interface NavItem {
  path: string;
  label: string;
  icon: AppIconName;
  /** Solo el dueño lo ve. */
  ownerOnly?: boolean;
}

/** Las secciones del menú lateral, en orden. */
const NAV_ITEMS: readonly NavItem[] = [
  { path: '/dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
  { path: '/customers', label: 'Clientes', icon: 'contact-round' },
  { path: '/vehicles', label: 'Vehículos', icon: 'car' },
  { path: '/team', label: 'Equipo', icon: 'users', ownerOnly: true },
  { path: '/settings', label: 'Configuración', icon: 'settings', ownerOnly: true },
];

/**
 * Marco de la app autenticada: menú lateral fijo en pantallas grandes y, en pantallas chicas, una
 * barra superior con el botón que abre ese menú como un panel deslizable.
 */
@Component({
  selector: 'app-shell',
  imports: [Icon, RouterOutlet, RouterLink, RouterLinkActive, ToastContainer],
  host: { '(document:keydown.escape)': 'closeMenu()' },
  templateUrl: './shell.html',
})
export class Shell {
  readonly auth = inject(AuthFacade);
  readonly workshop = inject(WorkshopFacade);

  /** El menú está abierto (solo tiene efecto en pantallas chicas). */
  readonly menuOpen = signal(false);

  readonly navItems = computed(() =>
    NAV_ITEMS.filter((item) => !item.ownerOnly || this.auth.role() === 'owner'),
  );

  /** URL del logo que no se pudo cargar: se muestra la inicial en su lugar. */
  private readonly failedLogo = signal<string | null>(null);

  readonly logoUrl = computed(() => {
    const url = this.workshop.active()?.logoUrl ?? null;
    return url !== null && url !== this.failedLogo() ? url : null;
  });

  readonly initial = computed(() =>
    (this.workshop.active()?.name ?? '').trim().charAt(0).toUpperCase(),
  );

  onLogoError(): void {
    this.failedLogo.set(this.workshop.active()?.logoUrl ?? null);
  }

  openMenu(): void {
    this.menuOpen.set(true);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    this.closeMenu();
    this.auth.logout();
  }
}
