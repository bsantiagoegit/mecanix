import { TestBed } from '@angular/core/testing';
import { NotFoundError } from '@core/errors';
import { DuplicatePlateError } from '../models/duplicate-plate.error';
import { OwnerOption, Vehicle } from '../models/vehicle.model';
import { VehicleFormState } from './vehicle-form.state';
import { VehiclesService } from './vehicles.service';

const vehicle: Vehicle = {
  id: 'v1',
  licensePlate: 'PBA-1234',
  make: 'Kia',
  model: 'Rio',
  year: 2020,
  vin: null,
  hasKey: false,
  keyCode: null,
  color: null,
  transmission: null,
  notes: null,
};

const owner = (n: number): OwnerOption => ({ id: `c${n}`, fullName: `Nombre${n}`, phone: null });

function deferred<T>() {
  const control = {} as { resolve: (v: T) => void; reject: (e: unknown) => void };
  const promise = new Promise<T>((resolve, reject) => {
    control.resolve = resolve;
    control.reject = reject;
  });
  return { promise, ...control };
}

function setup(searchOwners = vi.fn().mockResolvedValue([owner(1)])) {
  TestBed.configureTestingModule({
    providers: [VehicleFormState, { provide: VehiclesService, useValue: { searchOwners } }],
  });
  return { state: TestBed.inject(VehicleFormState), searchOwners };
}

describe('VehicleFormState', () => {
  describe('save', () => {
    it('returns the saved vehicle and clears any previous message', async () => {
      const { state } = setup();
      state.error.set('antes');
      state.conflict.set({ licensePlate: 'X', existing: null });

      const result = await state.save(() => Promise.resolve(vehicle), 'falló');

      expect(result).toEqual({ ok: true, vehicle });
      expect(state.error()).toBeNull();
      expect(state.conflict()).toBeNull();
      expect(state.isSubmitting()).toBe(false);
    });

    it('is submitting while it saves', async () => {
      const { state } = setup();
      const pending = deferred<typeof vehicle>();
      const saving = state.save(() => pending.promise, 'falló');
      expect(state.isSubmitting()).toBe(true);
      pending.resolve(vehicle);
      await saving;
      expect(state.isSubmitting()).toBe(false);
    });

    it('keeps the plate conflict with the vehicle that has it', async () => {
      const { state } = setup();
      const existing = {
        id: 'v9',
        licensePlate: 'PBA-1234',
        make: 'Kia',
        model: 'Rio',
        year: 2020,
      };

      const result = await state.save(
        () => Promise.reject(new DuplicatePlateError('PBA-1234', existing)),
        'falló',
      );

      expect(result).toEqual({ ok: false, reason: 'conflict' });
      expect(state.conflict()).toEqual({ licensePlate: 'PBA-1234', existing });
      expect(state.error()).toBeNull();
    });

    it('says the vehicle is gone, but not the customer: that is a failure to show in the form', async () => {
      const { state } = setup();
      expect(
        await state.save(() => Promise.reject(new NotFoundError('vehicle', 'v1')), 'falló'),
      ).toEqual({ ok: false, reason: 'not-found' });
      expect(
        await state.save(() => Promise.reject(new NotFoundError('customer', 'c1')), 'falló'),
      ).toEqual({ ok: false, reason: 'failed' });
      expect(state.error()).toBeNull();
    });

    it('shows the failure message for any other error', async () => {
      const { state } = setup();
      const result = await state.save(() => Promise.reject(new Error('boom')), 'No se pudo');
      expect(result).toEqual({ ok: false, reason: 'failed' });
      expect(state.error()).toBe('No se pudo');
      expect(state.isSubmitting()).toBe(false);
    });
  });

  describe('searchOwners', () => {
    it('searches and keeps the results', async () => {
      const { state, searchOwners } = setup();
      await state.searchOwners('w1', 'carlos');
      expect(searchOwners).toHaveBeenCalledWith('w1', 'carlos');
      expect(state.ownerResults()).toEqual([owner(1)]);
      expect(state.ownerSearching()).toBe(false);
    });

    it('is searching while it waits', async () => {
      const pending = deferred<OwnerOption[]>();
      const { state } = setup(vi.fn(() => pending.promise));
      const searching = state.searchOwners('w1', 'c');
      expect(state.ownerSearching()).toBe(true);
      pending.resolve([]);
      await searching;
      expect(state.ownerSearching()).toBe(false);
    });

    it('an empty text clears the results without searching', async () => {
      const { state, searchOwners } = setup();
      await state.searchOwners('w1', 'carlos');
      await state.searchOwners('w1', '   ');
      expect(state.ownerResults()).toEqual([]);
      expect(searchOwners).toHaveBeenCalledTimes(1);
    });

    it('flags a failed search instead of showing an empty list', async () => {
      const { state } = setup(vi.fn().mockRejectedValue(new Error('x')));
      await state.searchOwners('w1', 'carlos');
      expect(state.ownerSearchError()).toBe(true);
      expect(state.ownerResults()).toEqual([]);
    });

    it('ignores an answer that was overtaken by a newer search', async () => {
      const slow = deferred<OwnerOption[]>();
      const { state } = setup(
        vi
          .fn()
          .mockReturnValueOnce(slow.promise)
          .mockResolvedValueOnce([owner(2)]),
      );
      const first = state.searchOwners('w1', 'a');
      await state.searchOwners('w1', 'ab');
      slow.resolve([owner(9)]);
      await first;
      expect(state.ownerResults()).toEqual([owner(2)]);
    });
  });

  it('reset leaves it like a new form and drops pending answers', async () => {
    const slow = deferred<OwnerOption[]>();
    const { state } = setup(vi.fn().mockReturnValue(slow.promise));
    state.error.set('algo');
    state.conflict.set({ licensePlate: 'X', existing: null });
    const searching = state.searchOwners('w1', 'a');

    state.reset();
    slow.resolve([owner(1)]);
    await searching;

    expect(state.error()).toBeNull();
    expect(state.conflict()).toBeNull();
    expect(state.ownerResults()).toEqual([]);
    expect(state.ownerSearching()).toBe(false);
    expect(state.isSubmitting()).toBe(false);
  });
});
