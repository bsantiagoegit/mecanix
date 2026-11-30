import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { initialAuthState } from '@core/auth/store/auth.state';
import { Workshop } from '@core/workshops';
import { initialWorkshopState } from '@core/workshops/store/workshop.state';
import { MockStore } from '@ngrx/store/testing';
import { WorkshopsActions } from '@core/workshops/store/workshop.actions';
import { provideTestStore } from '../../testing/utils/store';
import { Shell } from './shell';

const workshop = (overrides: Partial<Workshop> = {}): Workshop => ({
  id: 'w1',
  name: 'Taller Pérez',
  address: 'a',
  phone: 'p',
  logoUrl: null,
  capacity: 4,
  minIntakePhotos: 4,
  quoteExpirationDays: 7,
  warrantyDays: 14,
  currency: 'USD',
  timezone: 'America/Guayaquil',
  ...overrides,
});

function render(role: 'owner' | 'advisor' | 'mechanic' | null, active: Workshop | null = null) {
  TestBed.configureTestingModule({
    imports: [Shell],
    providers: [
      provideRouter([{ path: 'customers', component: Blank }]),
      provideTestStore({
        auth: { ...initialAuthState, isAuthenticated: true, activeWorkshopId: 'w1', role },
        workshops: { ...initialWorkshopState, available: active ? [active] : [], active },
      }),
    ],
  });
  const fixture = TestBed.createComponent(Shell);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}

@Component({ template: '' })
class Blank {}

const links = (element: HTMLElement) =>
  Array.from(element.querySelectorAll('a')).map((a) => a.getAttribute('href'));

describe('Shell', () => {
  it('should create', () => {
    expect(render('owner').fixture.componentInstance).toBeTruthy();
  });

  it('lets every role go to the dashboard from the brand and from the nav', async () => {
    for (const role of ['owner', 'advisor', 'mechanic'] as const) {
      TestBed.resetTestingModule();
      const { fixture, element } = render(role, workshop());
      await fixture.whenStable();

      const hrefs = links(element);
      expect(hrefs.filter((h) => h === '/dashboard')).toHaveLength(2);
      expect(element.querySelector('aside a[aria-label="Ir al dashboard"]')).not.toBeNull();
      expect(element.querySelector('nav a[href="/dashboard"]')?.textContent).toContain('Dashboard');
    }
  });

  it('shows the customers link to every role', async () => {
    for (const role of ['owner', 'advisor', 'mechanic'] as const) {
      TestBed.resetTestingModule();
      const { fixture, element } = render(role, workshop());
      await fixture.whenStable();
      expect(element.querySelector('nav a[href="/customers"]')?.textContent).toContain('Clientes');
    }
  });

  it('shows the vehicles link to every role', async () => {
    for (const role of ['owner', 'advisor', 'mechanic'] as const) {
      TestBed.resetTestingModule();
      const { fixture, element } = render(role, workshop());
      await fixture.whenStable();
      expect(element.querySelector('nav a[href="/vehicles"]')?.textContent).toContain('Vehículos');
    }
  });

  it('shows the workshop identity inside the brand link', async () => {
    const { fixture, element } = render('owner', workshop());
    await fixture.whenStable();
    expect(element.querySelector('aside a[aria-label="Ir al dashboard"]')?.textContent).toContain(
      'Taller Pérez',
    );
  });

  it('shows the settings link to the owner', async () => {
    const { fixture, element } = render('owner');
    await fixture.whenStable();
    expect(links(element)).toContain('/settings');
  });

  it.each(['advisor', 'mechanic'] as const)('hides the settings link from the %s', async (role) => {
    const { fixture, element } = render(role);
    await fixture.whenStable();
    expect(links(element)).not.toContain('/settings');
  });

  describe('workshop identity in the menu', () => {
    it('shows the name and the logo', async () => {
      const { fixture, element } = render(
        'owner',
        workshop({ logoUrl: 'https://x.test/logo.png' }),
      );
      await fixture.whenStable();

      expect(element.querySelector('aside')?.textContent).toContain('Taller Pérez');
      const img = element.querySelector('aside img');
      expect(img?.getAttribute('src')).toBe('https://x.test/logo.png');
      expect(img?.getAttribute('alt')).toBe('Logo de Taller Pérez');
    });

    it('shows the initial of the name when there is no logo', async () => {
      const { fixture, element } = render('owner', workshop());
      await fixture.whenStable();

      expect(element.querySelector('aside img')).toBeNull();
      expect(element.querySelector('aside [aria-hidden="true"]')?.textContent?.trim()).toBe('T');
    });

    it('falls back to the initial when the image fails to load', async () => {
      const { fixture, element } = render(
        'owner',
        workshop({ logoUrl: 'https://x.test/broken.png' }),
      );
      await fixture.whenStable();

      element.querySelector('aside img')?.dispatchEvent(new Event('error'));
      await fixture.whenStable();

      expect(element.querySelector('aside img')).toBeNull();
      expect(element.querySelector('aside [aria-hidden="true"]')?.textContent?.trim()).toBe('T');
    });

    it('tries the new logo once the workshop is updated after a broken one', async () => {
      const { fixture, element } = render(
        'owner',
        workshop({ logoUrl: 'https://x.test/broken.png' }),
      );
      await fixture.whenStable();
      element.querySelector('aside img')?.dispatchEvent(new Event('error'));
      await fixture.whenStable();

      TestBed.inject(MockStore).dispatch(
        WorkshopsActions.updateSuccess({
          workshop: workshop({ logoUrl: 'https://x.test/new.png' }),
        }),
      );
      TestBed.inject(MockStore).setState({
        auth: { ...initialAuthState, isAuthenticated: true, activeWorkshopId: 'w1', role: 'owner' },
        workshops: {
          ...initialWorkshopState,
          available: [workshop({ logoUrl: 'https://x.test/new.png' })],
          active: workshop({ logoUrl: 'https://x.test/new.png' }),
        },
        catalogs: { roles: [] },
      });
      await fixture.whenStable();

      expect(element.querySelector('aside img')?.getAttribute('src')).toBe(
        'https://x.test/new.png',
      );
    });
  });
  describe('the side menu', () => {
    const labels = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('nav a')).map((a) => a.textContent?.trim());

    it('lists the sections in order, each with an icon', async () => {
      const { fixture, element } = render('owner', workshop());
      await fixture.whenStable();
      expect(labels(element)).toEqual([
        'Dashboard',
        'Clientes',
        'Vehículos',
        'Equipo',
        'Configuración',
      ]);
      for (const a of Array.from(element.querySelectorAll('nav a'))) {
        expect(a.querySelector('app-icon svg, app-icon')).not.toBeNull();
      }
    });

    it.each(['advisor', 'mechanic'] as const)(
      'hides team and settings from the %s',
      async (role) => {
        const { fixture, element } = render(role, workshop());
        await fixture.whenStable();
        expect(labels(element)).toEqual(['Dashboard', 'Clientes', 'Vehículos']);
      },
    );

    it('marks the current section as the active one', async () => {
      const { fixture, element } = render('owner', workshop());
      await TestBed.inject(Router).navigateByUrl('/customers');
      await fixture.whenStable();
      fixture.detectChanges();

      const current = element.querySelectorAll('nav a[aria-current="page"]');
      expect(current).toHaveLength(1);
      expect(current[0].getAttribute('href')).toBe('/customers');
      expect(current[0].className).toContain('bg-primary-50');
      expect(element.querySelector('nav a[href="/vehicles"]')?.className).not.toContain(
        'bg-primary-50',
      );
    });

    it('opens from the top bar button and closes with the close button, Esc, the backdrop or a link', async () => {
      const { fixture, element } = render('owner', workshop());
      await fixture.whenStable();
      const open = () => {
        element
          .querySelector<HTMLButtonElement>('header button[aria-label="Abrir el menú"]')!
          .click();
        fixture.detectChanges();
      };
      const isOpen = () => fixture.componentInstance.menuOpen();
      expect(isOpen()).toBe(false);

      open();
      expect(isOpen()).toBe(true);
      expect(element.querySelector('header button')?.getAttribute('aria-expanded')).toBe('true');

      element
        .querySelector<HTMLButtonElement>('aside button[aria-label="Cerrar el menú"]')!
        .click();
      expect(isOpen()).toBe(false);

      open();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(isOpen()).toBe(false);

      open();
      element.querySelector<HTMLElement>('div.fixed.inset-0')!.click();
      expect(isOpen()).toBe(false);

      open();
      element.querySelector<HTMLAnchorElement>('nav a[href="/customers"]')!.click();
      expect(isOpen()).toBe(false);
    });

    it('shows the user and logs out from the menu', async () => {
      const { fixture, element } = render('owner', workshop());
      await fixture.whenStable();
      const logout = vi
        .spyOn(fixture.componentInstance.auth, 'logout')
        .mockImplementation(() => {});
      const button = Array.from(element.querySelectorAll<HTMLButtonElement>('aside button')).find(
        (b) => b.textContent?.includes('Cerrar sesión'),
      )!;
      button.click();
      expect(logout).toHaveBeenCalled();
    });
  });
});
