import { TestBed } from '@angular/core/testing';
import { initialAuthState } from '@core/auth/store/auth.state';
import { NotFoundError } from '@core/errors';
import { initialWorkshopState } from '@core/workshops/store/workshop.state';
import { ToastService } from '@shared/services/toast.service';
import { provideTestStore } from '../../../../testing/utils/store';
import { DuplicatePlateError } from '../models/duplicate-plate.error';
import { OwnerOption, Vehicle, VehicleInput } from '../models/vehicle.model';
import { VehicleDialogState } from './vehicle-dialog.state';
import { VehicleFormState } from './vehicle-form.state';
import { VehiclesService } from './vehicles.service';

const vehicle: Vehicle = {
  id: 'v1',
  licensePlate: 'PBA-1234',
  make: 'Chevrolet',
  model: 'Spark',
  year: 2018,
  vin: null,
  hasKey: true,
  keyCode: '4821',
  color: 'Rojo',
  transmission: 'manual',
  notes: null,
};

const input: VehicleInput = {
  licensePlate: 'PBA-1234',
  make: 'Chevrolet',
  model: 'Spark',
  year: 2018,
  color: 'Rojo',
  vin: '',
  transmission: 'manual',
  hasKey: true,
  keyCode: '4821',
  notes: '',
};

const owner: OwnerOption = { id: 'c1', fullName: 'Carlos Cliente', phone: '0991000001' };

function deferred<T>() {
  const control = {} as { resolve: (v: T) => void; reject: (e: unknown) => void };
  const promise = new Promise<T>((resolve, reject) => {
    control.resolve = resolve;
    control.reject = reject;
  });
  return { promise, ...control };
}

function setup(service: Record<string, unknown> = {}) {
  const vehicles = {
    getById: vi.fn().mockResolvedValue(vehicle),
    create: vi.fn().mockResolvedValue(vehicle),
    update: vi.fn().mockResolvedValue(vehicle),
    searchOwners: vi.fn().mockResolvedValue([owner]),
    ...service,
  };
  TestBed.configureTestingModule({
    providers: [
      VehicleFormState,
      VehicleDialogState,
      provideTestStore({
        auth: { ...initialAuthState, isAuthenticated: true, activeWorkshopId: 'w1' },
        workshops: { ...initialWorkshopState, active: { id: 'w1' } as never },
      }),
      { provide: VehiclesService, useValue: vehicles },
    ],
  });
  const state = TestBed.inject(VehicleDialogState);
  const onSaved = vi.fn();
  state.onSaved = onSaved;
  return { state, vehicles, onSaved, toast: TestBed.inject(ToastService) };
}

describe('VehicleDialogState', () => {
  describe('registering', () => {
    it('opens clean, titled "Nuevo vehículo", with no owner', () => {
      const { state } = setup();
      state.form.error.set('antes');
      state.openCreate();
      expect(state.isOpen()).toBe(true);
      expect(state.title()).toBe('Nuevo vehículo');
      expect(state.editingId()).toBeNull();
      expect(state.editInitial()).toBeNull();
      expect(state.owner()).toBeNull();
      expect(state.view()).toBe('ready');
      expect(state.form.error()).toBeNull();
    });

    it('opens with the owner already chosen when it is given', () => {
      const { state } = setup();
      state.openCreate(owner);
      expect(state.owner()).toEqual(owner);
    });

    it('picks and clears the owner, and drops the search results when one is picked', () => {
      const { state } = setup();
      state.openCreate();
      state.form.ownerResults.set([owner]);
      state.pickOwner(owner);
      expect(state.owner()).toEqual(owner);
      expect(state.form.ownerResults()).toEqual([]);
      state.clearOwner();
      expect(state.owner()).toBeNull();
    });

    it('searches owners in the active workshop', async () => {
      const { state, vehicles } = setup();
      await state.searchOwners('carlos');
      expect(vehicles.searchOwners).toHaveBeenCalledWith('w1', 'carlos');
      expect(state.form.ownerResults()).toEqual([owner]);
    });

    it('creates the vehicle for the chosen owner, closes, thanks and tells who uses it', async () => {
      const { state, vehicles, onSaved, toast } = setup();
      const success = vi.spyOn(toast, 'success');
      state.openCreate(owner);

      await state.submit(input);

      expect(vehicles.create).toHaveBeenCalledWith('w1', 'c1', input);
      expect(state.isOpen()).toBe(false);
      expect(success).toHaveBeenCalledWith('Vehículo registrado');
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('does nothing without an owner', async () => {
      const { state, vehicles } = setup();
      state.openCreate();
      await state.submit(input);
      expect(vehicles.create).not.toHaveBeenCalled();
    });

    it('ignores a second submit while the first is in flight', async () => {
      const pending = deferred<Vehicle>();
      const { state, vehicles } = setup({ create: vi.fn(() => pending.promise) });
      state.openCreate(owner);

      const first = state.submit(input);
      await state.submit(input);
      pending.resolve(vehicle);
      await first;

      expect(vehicles.create).toHaveBeenCalledTimes(1);
    });

    it('keeps the modal open with the plate conflict when the plate is taken', async () => {
      const existing = {
        id: 'v9',
        licensePlate: 'PBA-1234',
        make: 'Kia',
        model: 'Rio',
        year: 2020,
      };
      const { state, onSaved } = setup({
        create: vi.fn().mockRejectedValue(new DuplicatePlateError('PBA-1234', existing)),
      });
      state.openCreate(owner);

      await state.submit(input);

      expect(state.isOpen()).toBe(true);
      expect(state.form.conflict()).toEqual({ licensePlate: 'PBA-1234', existing });
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('keeps the modal open and the data on a failure', async () => {
      const { state, onSaved } = setup({ create: vi.fn().mockRejectedValue(new Error('x')) });
      state.openCreate(owner);

      await state.submit(input);

      expect(state.isOpen()).toBe(true);
      expect(state.form.error()).toContain('No se pudo registrar el vehículo');
      expect(state.owner()).toEqual(owner);
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('asks for another customer when the chosen one is gone', async () => {
      const { state } = setup({
        create: vi.fn().mockRejectedValue(new NotFoundError('customer', 'c1')),
      });
      state.openCreate(owner);

      await state.submit(input);

      expect(state.isOpen()).toBe(true);
      expect(state.form.error()).toContain('El cliente elegido ya no está disponible');
      expect(state.owner()).toBeNull();
    });
  });

  describe('editing', () => {
    const summaryOwner = { id: 'c1', firstName: 'Carlos', lastName: 'Cliente' };

    it('opens "Editar vehículo" loading, then fills the form with the vehicle', async () => {
      const pending = deferred<Vehicle>();
      const { state, vehicles } = setup({ getById: vi.fn(() => pending.promise) });

      const opening = state.openEdit('v1', summaryOwner);
      expect(state.isOpen()).toBe(true);
      expect(state.title()).toBe('Editar vehículo');
      expect(state.view()).toBe('loading');
      expect(state.owner()).toEqual(summaryOwner);

      pending.resolve(vehicle);
      await opening;

      expect(vehicles.getById).toHaveBeenCalledWith('v1');
      expect(state.view()).toBe('ready');
      expect(state.editInitial()).toMatchObject({
        licensePlate: 'PBA-1234',
        year: 2018,
        keyCode: '4821',
      });
    });

    it('says the vehicle was not found, and an error when it could not be loaded', async () => {
      const gone = setup({ getById: vi.fn().mockResolvedValue(null) });
      await gone.state.openEdit('v1', null);
      expect(gone.state.view()).toBe('not-found');

      TestBed.resetTestingModule();
      const failed = setup({ getById: vi.fn().mockRejectedValue(new Error('x')) });
      await failed.state.openEdit('v1', null);
      expect(failed.state.view()).toBe('error');
    });

    it('retries loading', async () => {
      const getById = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(vehicle);
      const { state } = setup({ getById });
      await state.openEdit('v1', null);
      expect(state.view()).toBe('error');

      state.retryEdit();
      expect(state.view()).toBe('loading');
      await Promise.resolve();
      await Promise.resolve();
      expect(state.view()).toBe('ready');
    });

    it('drops the answer when the modal was closed or another vehicle was opened meanwhile', async () => {
      const slow = deferred<Vehicle>();
      const { state } = setup({
        getById: vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValue(vehicle),
      });
      const first = state.openEdit('v1', null);
      state.close();
      slow.resolve(vehicle);
      await first;
      expect(state.editInitial()).toBeNull();
    });

    it('does not call the server when nothing changed', async () => {
      const { state, vehicles, toast } = setup();
      const info = vi.spyOn(toast, 'info');
      await state.openEdit('v1', summaryOwner);

      await state.submit({ ...input, licensePlate: 'pba1234', color: ' Rojo ' });

      expect(vehicles.update).not.toHaveBeenCalled();
      expect(info).toHaveBeenCalledWith('No hay cambios que guardar');
      expect(state.isOpen()).toBe(true);
    });

    it('updates, closes, thanks and tells who uses it', async () => {
      const { state, vehicles, onSaved, toast } = setup();
      const success = vi.spyOn(toast, 'success');
      await state.openEdit('v1', summaryOwner);

      await state.submit({ ...input, color: 'Azul' });

      expect(vehicles.update).toHaveBeenCalledWith('w1', 'v1', { ...input, color: 'Azul' });
      expect(state.isOpen()).toBe(false);
      expect(success).toHaveBeenCalledWith('Cambios guardados');
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('switches to "not found" when the vehicle disappeared while editing', async () => {
      const { state } = setup({
        update: vi.fn().mockRejectedValue(new NotFoundError('vehicle', 'v1')),
      });
      await state.openEdit('v1', summaryOwner);

      await state.submit({ ...input, color: 'Azul' });

      expect(state.view()).toBe('not-found');
      expect(state.isOpen()).toBe(true);
    });

    it('shows the failure and keeps what was written when saving fails', async () => {
      const { state } = setup({ update: vi.fn().mockRejectedValue(new Error('x')) });
      await state.openEdit('v1', summaryOwner);

      await state.submit({ ...input, color: 'Azul' });

      expect(state.form.error()).toContain('No se pudieron guardar los cambios');
      expect(state.view()).toBe('ready');
      expect(state.owner()).toEqual(summaryOwner);
    });
  });
});
