import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { initialAuthState } from '@core/auth/store/auth.state';
import { initialWorkshopState } from '@core/workshops/store/workshop.state';
import { provideTestStore } from '../../../../../testing/utils/store';
import { VehiclePage, VehicleSummary } from '../../models/vehicle.model';
import { VehiclesService } from '../../services/vehicles.service';
import { VehicleListPage } from './vehicle-list-page';

const vehicle = (n: number, over: Partial<VehicleSummary> = {}): VehicleSummary => ({
  id: `v${n}`,
  licensePlate: `PBA-000${n}`,
  make: 'Chevrolet',
  model: `Modelo${n}`,
  year: 2018,
  color: 'Rojo',
  transmission: 'manual',
  vin: null,
  hasKey: true,
  keyCode: '4821',
  notes: null,
  owner: { id: `c${n}`, firstName: `Nombre${n}`, lastName: `Apellido${n}`, phone: `099000000${n}` },
  ...over,
});

const owner = { id: 'c1', fullName: 'Carlos Cliente', phone: '0991000001' };

/** Vehículo completo, como lo devuelve `getById` o `create`. */
const full = {
  id: 'v1',
  licensePlate: 'PBA-0001',
  make: 'Chevrolet',
  model: 'Modelo1',
  year: 2018,
  vin: null,
  hasKey: true,
  keyCode: '4821',
  color: 'Rojo',
  transmission: 'manual',
  notes: null,
};

const input = {
  licensePlate: 'PBA-0001',
  make: 'Chevrolet',
  model: 'Modelo1',
  year: 2018,
  color: 'Rojo',
  vin: '',
  transmission: 'manual' as const,
  hasKey: true,
  keyCode: '4821',
  notes: '',
};

/** Una página con `n` vehículos; `total` es cuántos coinciden en todo (por defecto, los mismos). */
const page = (n: number, total = n): VehiclePage => ({
  items: Array.from({ length: n }, (_, i) => vehicle(i + 1)),
  total,
});

/** Promesa que se resuelve a mano, para controlar el orden de las respuestas. */
function deferred<T>() {
  const control = {} as { resolve: (v: T) => void; reject: (e: unknown) => void };
  const promise = new Promise<T>((resolve, reject) => {
    control.resolve = resolve;
    control.reject = reject;
  });
  return { promise, ...control };
}

function setup(
  options: {
    role?: 'owner' | 'advisor' | 'mechanic';
    search?: ReturnType<typeof vi.fn>;
    active?: boolean;
    q?: string;
    nuevo?: string;
    page?: string;
    create?: ReturnType<typeof vi.fn>;
    update?: ReturnType<typeof vi.fn>;
    getById?: ReturnType<typeof vi.fn>;
    getOwnerById?: ReturnType<typeof vi.fn>;
    searchOwners?: ReturnType<typeof vi.fn>;
    listOrders?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const search = options.search ?? vi.fn().mockResolvedValue(page(2));
  const create = options.create ?? vi.fn().mockResolvedValue(full);
  const update = options.update ?? vi.fn().mockResolvedValue(full);
  const getById = options.getById ?? vi.fn().mockResolvedValue(full);
  const getOwnerById = options.getOwnerById ?? vi.fn().mockResolvedValue(owner);
  const searchOwners = options.searchOwners ?? vi.fn().mockResolvedValue([owner]);
  const listOrders = options.listOrders ?? vi.fn().mockResolvedValue({ items: [], total: 0 });
  TestBed.configureTestingModule({
    imports: [VehicleListPage],
    providers: [
      provideRouter([]),
      provideTestStore({
        auth: {
          ...initialAuthState,
          isAuthenticated: true,
          activeWorkshopId: 'w1',
          role: options.role ?? 'advisor',
        },
        workshops: {
          ...initialWorkshopState,
          active: options.active === false ? null : ({ id: 'w1' } as never),
        },
      }),
      {
        provide: VehiclesService,
        useValue: { search, create, update, getById, getOwnerById, searchOwners, listOrders },
      },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(VehicleListPage);
  if (options.q !== undefined) fixture.componentRef.setInput('q', options.q);
  if (options.nuevo !== undefined) fixture.componentRef.setInput('nuevo', options.nuevo);
  if (options.page !== undefined) fixture.componentRef.setInput('page', options.page);
  const flush = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  fixture.detectChanges();
  return {
    fixture,
    search,
    create,
    update,
    getById,
    getOwnerById,
    searchOwners,
    listOrders,
    navigate,
    flush,
    component: fixture.componentInstance,
    element: fixture.nativeElement as HTMLElement,
  };
}

describe('VehicleListPage', () => {
  it('lists the vehicles of the active workshop on load', async () => {
    const { search, flush, element } = setup();
    await flush();

    expect(search).toHaveBeenCalledWith('w1', '', 1);
    expect(element.textContent).toContain('PBA-0001');
    expect(element.textContent).toContain('PBA-0002');
    expect(element.textContent).toContain('Nombre1 Apellido1');
  });

  it('shows a skeleton while the first page loads', () => {
    const pending = deferred<VehiclePage>();
    const { element } = setup({ search: vi.fn(() => pending.promise) });
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Cargando vehículos');
    expect(element.querySelectorAll('app-skeleton').length).toBeGreaterThan(0);
    expect(element.querySelector('.animate-spin')).toBeNull();
  });

  it('does not load anything until there is an active workshop', () => {
    const { search } = setup({ active: false });
    expect(search).not.toHaveBeenCalled();
  });

  it('asks the user to search by plate or VIN', async () => {
    const { flush, element } = setup();
    await flush();
    expect(element.querySelector('input')?.placeholder).toBe('Placa o VIN');
    expect(element.querySelector('label')?.textContent).toContain('Buscar vehículo');
  });

  it('shows the key of each vehicle hidden', async () => {
    const { flush, element } = setup();
    await flush();
    expect(element.textContent).toContain('•••••');
    expect(element.textContent).not.toContain('4821');
  });

  describe('search', () => {
    it('searches with the text and shows the results', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(2))
        .mockResolvedValueOnce({ items: [vehicle(7)], total: 1 });
      const { component, flush, element } = setup({ search });
      await flush();

      component.onSearch('pba7');
      await flush();

      expect(search).toHaveBeenLastCalledWith('w1', 'pba7', 1);
      expect(element.textContent).toContain('PBA-0007');
      expect(element.textContent).not.toContain('PBA-0001');
    });

    it('does not search again for the same text', async () => {
      const { component, flush, search } = setup();
      await flush();
      component.onSearch('');
      expect(search).toHaveBeenCalledTimes(1);

      component.onSearch('pba');
      component.onSearch('pba');
      expect(search).toHaveBeenCalledTimes(2);
    });

    it('explains when nothing matches the text', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(2))
        .mockResolvedValueOnce({ items: [], total: 0 });
      const { component, flush, element } = setup({ search });
      await flush();

      component.onSearch('zzz');
      await flush();

      expect(element.textContent).toContain('No se encontraron vehículos para «zzz»');
    });

    it('explains when the workshop has no vehicles yet', async () => {
      const { flush, element } = setup({
        search: vi.fn().mockResolvedValue({ items: [], total: 0 }),
      });
      await flush();
      expect(element.textContent).toContain('Aún no hay vehículos en tu taller');
    });

    it('ignores the answer of a search that was overtaken by a newer one', async () => {
      const slow = deferred<VehiclePage>();
      const fast = deferred<VehiclePage>();
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(1))
        .mockReturnValueOnce(slow.promise)
        .mockReturnValueOnce(fast.promise);
      const { component, flush } = setup({ search });
      await flush();

      component.onSearch('a');
      component.onSearch('ab');
      fast.resolve({ items: [vehicle(2)], total: 1 });
      await flush();
      slow.resolve({ items: [vehicle(9)], total: 30 });
      await flush();

      expect(component.items().map((v) => v.id)).toEqual(['v2']);
      expect(component.total()).toBe(1);
      expect(component.isLoading()).toBe(false);
    });
  });

  describe('search in the URL', () => {
    it('starts with no search when the URL has no ?q= (the router then passes undefined)', async () => {
      const { fixture, search, flush, component } = setup();
      fixture.componentRef.setInput('q', undefined);
      await flush();
      expect(search).toHaveBeenCalledWith('w1', '', 1);
      expect(component.query()).toBe('');
    });

    it('starts from the search kept in the URL', async () => {
      const { search, flush, element, component } = setup({ q: '  pba ' });
      await flush();
      expect(search).toHaveBeenCalledWith('w1', 'pba', 1);
      expect(component.query()).toBe('pba');
      expect(element.querySelector('input')?.value).toBe('pba');
    });

    it('writes the search in the URL without adding history entries', async () => {
      const { flush, component } = setup();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await flush();
      component.onSearch('pba');
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({
          queryParams: { q: 'pba', page: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        }),
      );
      component.onSearch('');
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { q: null, page: null } }),
      );
    });
  });

  describe('the table', () => {
    it('has a column for each piece of the detail', async () => {
      const { flush, element } = setup();
      await flush();
      const headers = [...element.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
      expect(headers).toEqual([
        'Placa',
        'Vehículo',
        'Año',
        'Color',
        'Transmisión',
        'VIN',
        'Clave',
        'Propietario',
        'Notas',
        'Acciones',
      ]);
    });

    it('shows every field of a vehicle in its row', async () => {
      const search = vi.fn().mockResolvedValue({
        items: [
          vehicle(1, {
            color: 'Azul',
            transmission: 'automatic',
            vin: '1HGBH41JXMN109186',
            notes: 'Rayón en la puerta',
          }),
        ],
        total: 1,
      });
      const { flush, element } = setup({ search });
      await flush();
      const text = element.querySelector('tbody tr')!.textContent!.replace(/\s+/g, ' ');
      expect(text).toContain('PBA-0001');
      expect(text).toContain('Chevrolet Modelo1');
      expect(text).toContain('2018');
      expect(text).toContain('Azul');
      expect(text).toContain('Automática');
      expect(text).toContain('1HGBH41JXMN109186');
      expect(text).toContain('Nombre1 Apellido1');
      expect(text).toContain('0990000001');
      expect(text).toContain('Rayón en la puerta');
    });

    it('shows a dash for what a vehicle does not have, and says there is no owner or key', async () => {
      const search = vi.fn().mockResolvedValue({
        items: [
          vehicle(1, {
            color: null,
            transmission: null,
            vin: null,
            notes: null,
            hasKey: false,
            keyCode: null,
            owner: null,
          }),
        ],
        total: 1,
      });
      const { flush, element } = setup({ search });
      await flush();
      const row = element.querySelector('tbody tr')!;
      expect(
        [...row.querySelectorAll('td')].map((td) => td.textContent?.trim()).slice(2, 5),
      ).toEqual(['—', '—', '—']);
      expect(row.textContent).toContain('Sin clave');
      expect(row.textContent).toContain('Sin propietario actual');
    });

    it('links the owner to their customer page, and leaves the phone out when there is none', async () => {
      const search = vi.fn().mockResolvedValue({
        items: [
          vehicle(1, { owner: { id: 'c1', firstName: 'Ana', lastName: 'Paz', phone: null } }),
        ],
        total: 1,
      });
      const { flush, element } = setup({ search });
      await flush();
      const link = element.querySelector('tbody a')!;
      expect(link.getAttribute('href')).toBe('/customers/c1');
      expect(element.querySelector('tbody tr')!.textContent).not.toContain('099');
    });

    it('has a real table with a name for screen readers', async () => {
      const { flush, element } = setup();
      await flush();
      expect(element.querySelector('table caption')?.textContent).toContain('Vehículos del taller');
      expect(element.querySelectorAll('tbody tr')).toHaveLength(2);
    });
  });

  describe('pagination', () => {
    it('shows which records it shows out of how many', async () => {
      const { flush, element } = setup({ search: vi.fn().mockResolvedValue(page(15, 42)) });
      await flush();
      expect(element.textContent).toContain('Mostrando 1–15 de 42');
    });

    it('has no page buttons when everything fits in one page', async () => {
      const { flush, element } = setup();
      await flush();
      expect(element.querySelector('nav button')).toBeNull();
    });

    it('asks the server for the page that was clicked, and shows it', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(15, 40))
        .mockResolvedValueOnce({ items: [vehicle(20)], total: 40 });
      const { flush, element, component } = setup({ search });
      await flush();

      element.querySelector<HTMLButtonElement>('nav button[aria-label="Página 2"]')!.click();
      await flush();

      expect(search).toHaveBeenLastCalledWith('w1', '', 2);
      expect(component.page()).toBe(2);
      expect(element.textContent).toContain('PBA-00020');
      expect(element.textContent).toContain('Mostrando 16–30 de 40');
    });

    it('keeps the table in view, dimmed, while the next page loads', async () => {
      const next = deferred<VehiclePage>();
      const search = vi.fn().mockResolvedValueOnce(page(15, 40)).mockReturnValueOnce(next.promise);
      const { flush, element, component } = setup({ search });
      await flush();

      component.goToPage(2);
      await flush();

      expect(component.isPaging()).toBe(true);
      expect(component.isLoading()).toBe(false);
      expect(element.querySelector('table')).not.toBeNull();
      expect(
        element.querySelector('nav button[aria-label="Página 2"]')?.hasAttribute('disabled'),
      ).toBe(true);
      next.resolve(page(1, 40));
      await flush();
      expect(component.isPaging()).toBe(false);
    });

    it('writes the page in the URL, and starts from it', async () => {
      const { flush, component, navigate } = setup({
        page: '3',
        search: vi.fn().mockResolvedValue(page(15, 60)),
      });
      await flush();
      expect(component.page()).toBe(3);
      navigate.mockClear();

      component.goToPage(2);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { page: 2 }, replaceUrl: true }),
      );
      component.goToPage(1);
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { page: null } }),
      );
    });

    it.each(['0', '-4', 'abc', ''])(
      'starts from the first page when ?page=%s is not valid',
      async (value) => {
        const { flush, search, component } = setup({ page: value });
        await flush();
        expect(component.page()).toBe(1);
        expect(search).toHaveBeenCalledWith('w1', '', 1);
      },
    );

    it('goes back to the first page when a search changes the results', async () => {
      const search = vi.fn().mockResolvedValue(page(15, 60));
      const { flush, component } = setup({ page: '3', search });
      await flush();

      component.onSearch('pba');
      await flush();

      expect(component.page()).toBe(1);
      expect(search).toHaveBeenLastCalledWith('w1', 'pba', 1);
    });

    it('goes back to the first page when the one it was on no longer exists', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce({ items: [], total: 0 })
        .mockResolvedValue(page(2));
      const { flush, component } = setup({ page: '4', search });
      await flush();

      expect(search).toHaveBeenNthCalledWith(1, 'w1', '', 4);
      expect(search).toHaveBeenNthCalledWith(2, 'w1', '', 1);
      expect(component.page()).toBe(1);
      expect(component.items()).toHaveLength(2);
    });

    it('drops the answer of a page it already left', async () => {
      const slow = deferred<VehiclePage>();
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(15, 60))
        .mockReturnValueOnce(slow.promise)
        .mockResolvedValueOnce({ items: [vehicle(33)], total: 60 });
      const { flush, component } = setup({ search });
      await flush();

      component.goToPage(2);
      component.goToPage(3);
      await flush();
      slow.resolve({ items: [vehicle(22)], total: 60 });
      await flush();

      expect(component.items().map((v) => v.id)).toEqual(['v33']);
    });
  });

  describe('errors', () => {
    it('shows an error with retry, never "no vehicles", when the first load fails', async () => {
      const search = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(page(2));
      const { component, flush, element } = setup({ search });
      await flush();

      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'No se pudieron cargar los vehículos',
      );
      expect(element.textContent).not.toContain('Aún no hay vehículos');

      component.retry();
      await flush();
      expect(element.textContent).toContain('PBA-0001');
    });
  });

  describe('roles', () => {
    const labels = (el: HTMLElement) =>
      [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());

    it.each(['owner', 'advisor'] as const)('the %s can register and edit', async (role) => {
      const { flush, element } = setup({ role });
      await flush();
      expect(labels(element)).toContain('Nuevo vehículo');
      expect(labels(element).filter((l) => l === 'Editar')).toHaveLength(2);
      expect(element.querySelector('app-vehicle-dialog')).not.toBeNull();
      expect(element.textContent).toContain('PBA-0001');
    });

    it('the mechanic sees the same list but cannot register, edit or open the dialog', async () => {
      const { flush, element } = setup({ role: 'mechanic' });
      await flush();
      expect(element.textContent).toContain('PBA-0001');
      expect(labels(element)).not.toContain('Nuevo vehículo');
      expect(labels(element)).not.toContain('Editar');
      expect(element.querySelector('app-vehicle-dialog')).toBeNull();
      // El historial de órdenes sí es para todos los roles.
      expect(labels(element).filter((l) => l === 'Historial')).toHaveLength(2);
    });

    it('names each Editar button after its vehicle', async () => {
      const { flush, element } = setup();
      await flush();
      expect(
        element.querySelector('button[aria-label="Editar el vehículo PBA-0001"]'),
      ).not.toBeNull();
    });
  });

  describe('the vehicle modal', () => {
    it('opens clean to register, as a titled modal', async () => {
      const { flush, element, component } = setup();
      await flush();
      [...element.querySelectorAll('button')]
        .find((b) => b.textContent?.trim() === 'Nuevo vehículo')!
        .click();
      await flush();

      const dialog = element.querySelector<HTMLDialogElement>('app-vehicle-dialog dialog')!;
      expect(dialog.open).toBe(true);
      expect(dialog.textContent).toContain('Nuevo vehículo');
      expect(dialog.textContent).toContain('Cliente dueño');
      expect(component.dialog.owner()).toBeNull();
    });

    it('opens to edit with the vehicle loaded and its owner shown, not editable', async () => {
      const { flush, element, getById } = setup();
      await flush();
      element
        .querySelector<HTMLButtonElement>('button[aria-label="Editar el vehículo PBA-0001"]')!
        .click();
      await flush();
      await flush();

      expect(getById).toHaveBeenCalledWith('v1');
      const dialog = element.querySelector<HTMLDialogElement>('app-vehicle-dialog dialog')!;
      expect(dialog.textContent).toContain('Editar vehículo');
      expect(dialog.textContent).toContain('Nombre1 Apellido1');
      expect(dialog.querySelector('app-owner-picker')).toBeNull();
    });

    it('registers a vehicle for the chosen customer and reloads the list', async () => {
      const { flush, component, create, search } = setup();
      await flush();
      component.dialog.openCreate(owner);

      await component.dialog.submit(input);
      await flush();

      expect(create).toHaveBeenCalledWith('w1', 'c1', input);
      expect(component.dialog.isOpen()).toBe(false);
      expect(search).toHaveBeenCalledTimes(2);
    });

    it('updates a vehicle and reloads the list', async () => {
      const { flush, component, update, search } = setup();
      await flush();
      await component.dialog.openEdit('v1', null);
      await component.dialog.submit({ ...input, color: 'Azul' });
      await flush();

      expect(update).toHaveBeenCalledWith('w1', 'v1', { ...input, color: 'Azul' });
      expect(search).toHaveBeenCalledTimes(2);
    });

    it('looks for the vehicle that already has the plate in the list', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(2))
        .mockResolvedValueOnce({ items: [vehicle(1)], hasMore: false });
      const { flush, component } = setup({ search });
      await flush();

      component.showByPlate('PBA-0001');
      await flush();

      expect(search).toHaveBeenLastCalledWith('w1', 'PBA-0001', 1);
      expect(component.query()).toBe('PBA-0001');
    });
  });

  describe('the order history modal', () => {
    const historyButton = (el: HTMLElement, plate = 'PBA-0001') =>
      el.querySelector<HTMLButtonElement>(
        `button[aria-label="Historial de órdenes del vehículo ${plate}"]`,
      )!;
    const modal = (el: HTMLElement) =>
      el.querySelector<HTMLDialogElement>('app-vehicle-orders-dialog dialog')!;
    const orderRow = {
      id: 'o1',
      number: 'OT-2025-0001',
      status: 'inspecting',
      reportedProblem: 'Ruido al frenar',
      createdAt: '2025-03-01T15:00:00Z',
    };

    it.each(['owner', 'advisor', 'mechanic'] as const)('is available to the %s', async (role) => {
      const { flush, element } = setup({ role });
      await flush();
      expect(historyButton(element)).not.toBeNull();
    });

    it('opens with the orders of that vehicle, titled with its plate', async () => {
      const listOrders = vi.fn().mockResolvedValue({ items: [orderRow], total: 1 });
      const { flush, element } = setup({ listOrders });
      await flush();

      historyButton(element).click();
      await flush();

      expect(listOrders).toHaveBeenCalledWith('v1', 1);
      expect(modal(element).open).toBe(true);
      expect(modal(element).textContent).toContain('Historial de órdenes · PBA-0001');
      expect(modal(element).textContent).toContain('OT-2025-0001');
      expect(modal(element).textContent).toContain('En inspección');
    });

    it('closes without leaving the page or changing the list', async () => {
      const { flush, element, component, search } = setup();
      await flush();
      historyButton(element).click();
      await flush();

      component.orders.close();
      await flush();

      expect(modal(element).open).toBe(false);
      expect(search).toHaveBeenCalledTimes(1);
    });
  });

  describe('registering for a customer (?nuevo=)', () => {
    it('opens the register modal with that customer already chosen, and removes the param', async () => {
      const { flush, component, getOwnerById, navigate } = setup({ nuevo: 'c1' });
      await flush();
      await flush();

      expect(getOwnerById).toHaveBeenCalledWith('c1');
      expect(component.dialog.isOpen()).toBe(true);
      expect(component.dialog.title()).toBe('Nuevo vehículo');
      expect(component.dialog.owner()).toEqual(owner);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { nuevo: null }, replaceUrl: true }),
      );
    });

    it('opens it for choosing a customer when that customer is gone', async () => {
      const { flush, component } = setup({
        nuevo: 'c9',
        getOwnerById: vi.fn().mockResolvedValue(null),
      });
      await flush();
      await flush();
      expect(component.dialog.isOpen()).toBe(true);
      expect(component.dialog.owner()).toBeNull();
    });

    it('does not open for a mechanic', async () => {
      const { flush, component, getOwnerById } = setup({ role: 'mechanic', nuevo: 'c1' });
      await flush();
      expect(getOwnerById).not.toHaveBeenCalled();
      expect(component.dialog.isOpen()).toBe(false);
    });
  });
});
