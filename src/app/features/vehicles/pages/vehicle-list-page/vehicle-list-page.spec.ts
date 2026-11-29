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
  vin: null,
  hasKey: true,
  keyCode: '4821',
  owner: { id: `c${n}`, firstName: `Nombre${n}`, lastName: `Apellido${n}` },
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

const page = (n: number, hasMore = false): VehiclePage => ({
  items: Array.from({ length: n }, (_, i) => vehicle(i + 1)),
  hasMore,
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
    create?: ReturnType<typeof vi.fn>;
    update?: ReturnType<typeof vi.fn>;
    getById?: ReturnType<typeof vi.fn>;
    getOwnerById?: ReturnType<typeof vi.fn>;
    searchOwners?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const search = options.search ?? vi.fn().mockResolvedValue(page(2));
  const create = options.create ?? vi.fn().mockResolvedValue(full);
  const update = options.update ?? vi.fn().mockResolvedValue(full);
  const getById = options.getById ?? vi.fn().mockResolvedValue(full);
  const getOwnerById = options.getOwnerById ?? vi.fn().mockResolvedValue(owner);
  const searchOwners = options.searchOwners ?? vi.fn().mockResolvedValue([owner]);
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
        useValue: { search, create, update, getById, getOwnerById, searchOwners },
      },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(VehicleListPage);
  if (options.q !== undefined) fixture.componentRef.setInput('q', options.q);
  if (options.nuevo !== undefined) fixture.componentRef.setInput('nuevo', options.nuevo);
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

    expect(search).toHaveBeenCalledWith('w1', '');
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
        .mockResolvedValueOnce({ items: [vehicle(7)], hasMore: false });
      const { component, flush, element } = setup({ search });
      await flush();

      component.onSearch('pba7');
      await flush();

      expect(search).toHaveBeenLastCalledWith('w1', 'pba7');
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
        .mockResolvedValueOnce({ items: [], hasMore: false });
      const { component, flush, element } = setup({ search });
      await flush();

      component.onSearch('zzz');
      await flush();

      expect(element.textContent).toContain('No se encontraron vehículos para «zzz»');
    });

    it('explains when the workshop has no vehicles yet', async () => {
      const { flush, element } = setup({
        search: vi.fn().mockResolvedValue({ items: [], hasMore: false }),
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
      fast.resolve({ items: [vehicle(2)], hasMore: false });
      await flush();
      slow.resolve({ items: [vehicle(9)], hasMore: true });
      await flush();

      expect(component.items().map((v) => v.id)).toEqual(['v2']);
      expect(component.hasMore()).toBe(false);
      expect(component.isLoading()).toBe(false);
    });
  });

  describe('search in the URL', () => {
    it('starts with no search when the URL has no ?q= (the router then passes undefined)', async () => {
      const { fixture, search, flush, component } = setup();
      fixture.componentRef.setInput('q', undefined);
      await flush();
      expect(search).toHaveBeenCalledWith('w1', '');
      expect(component.query()).toBe('');
    });

    it('starts from the search kept in the URL', async () => {
      const { search, flush, element, component } = setup({ q: '  pba ' });
      await flush();
      expect(search).toHaveBeenCalledWith('w1', 'pba');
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
          queryParams: { q: 'pba' },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        }),
      );
      component.onSearch('');
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { q: null } }),
      );
    });
  });

  describe('pagination', () => {
    it('shows "Cargar más" only when there are more pages', async () => {
      const { flush, element } = setup({ search: vi.fn().mockResolvedValue(page(2, true)) });
      await flush();
      expect(element.textContent).toContain('Cargar más');
    });

    it('hides "Cargar más" on the last page', async () => {
      const { flush, element } = setup();
      await flush();
      expect(element.textContent).not.toContain('Cargar más');
    });

    it('appends the next page asking from the current offset', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce({ items: [vehicle(1), vehicle(2)], hasMore: true })
        .mockResolvedValueOnce({ items: [vehicle(3)], hasMore: false });
      const { component, flush, element } = setup({ search });
      await flush();

      await component.loadMore();
      await flush();

      expect(search).toHaveBeenLastCalledWith('w1', '', 2);
      expect(component.items().map((v) => v.id)).toEqual(['v1', 'v2', 'v3']);
      expect(element.textContent).not.toContain('Cargar más');
    });

    it('keeps the loaded vehicles and offers a retry when loading more fails', async () => {
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(2, true))
        .mockRejectedValueOnce(new Error('x'));
      const { component, flush, element } = setup({ search });
      await flush();

      await component.loadMore();
      await flush();

      expect(component.items()).toHaveLength(2);
      expect(component.moreError()).toContain('No se pudieron cargar más');
      expect(element.textContent).toContain('Cargar más');
    });

    it('does not load twice at once', async () => {
      const next = deferred<VehiclePage>();
      const search = vi.fn().mockResolvedValueOnce(page(2, true)).mockReturnValueOnce(next.promise);
      const { component, flush } = setup({ search });
      await flush();

      void component.loadMore();
      void component.loadMore();
      expect(search).toHaveBeenCalledTimes(2);

      next.resolve(page(1));
      await flush();
    });

    it('drops a "load more" answer that arrives after a new search', async () => {
      const more = deferred<VehiclePage>();
      const search = vi
        .fn()
        .mockResolvedValueOnce(page(2, true))
        .mockReturnValueOnce(more.promise)
        .mockResolvedValueOnce({ items: [vehicle(8)], hasMore: false });
      const { component, flush } = setup({ search });
      await flush();

      void component.loadMore();
      component.onSearch('x');
      await flush();
      more.resolve(page(3));
      await flush();

      expect(component.items().map((v) => v.id)).toEqual(['v8']);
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
      expect(element.querySelector('dialog')).not.toBeNull();
      expect(element.textContent).toContain('PBA-0001');
    });

    it('the mechanic sees the same list but cannot register, edit or open the dialog', async () => {
      const { flush, element } = setup({ role: 'mechanic' });
      await flush();
      expect(element.textContent).toContain('PBA-0001');
      expect(labels(element)).not.toContain('Nuevo vehículo');
      expect(labels(element)).not.toContain('Editar');
      expect(element.querySelector('dialog')).toBeNull();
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

      const dialog = element.querySelector('dialog')!;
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
      const dialog = element.querySelector('dialog')!;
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

      expect(search).toHaveBeenLastCalledWith('w1', 'PBA-0001');
      expect(component.query()).toBe('PBA-0001');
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
