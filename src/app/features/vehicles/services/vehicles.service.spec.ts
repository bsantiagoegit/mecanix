import { TestBed } from '@angular/core/testing';
import { DataError, NotFoundError, ValidationError } from '@core/errors';
import { SupabaseService } from '@core/supabase';
import { DuplicatePlateError } from '../models/duplicate-plate.error';
import { VEHICLE_PAGE_SIZE, VehicleInput } from '../models/vehicle.model';
import { VehiclesService } from './vehicles.service';

const row = (n: number, over: Record<string, unknown> = {}) => ({
  id: `v${n}`,
  license_plate: `PBA-000${n}`,
  make: 'Chevrolet',
  model: 'Spark',
  year: 2018,
  vin: null,
  has_key: true,
  key_code: '4821',
  owner_id: `c${n}`,
  owner_first_name: 'Carlos',
  owner_last_name: 'Cliente',
  ...over,
});

/** Cadena de consulta falsa: cada método devuelve la misma cadena, que además se puede esperar. */
function query(result: unknown) {
  const calls: Record<string, unknown[][]> = {};
  const chain: Record<string, unknown> = {};
  for (const name of ['select', 'update', 'eq', 'neq', 'is', 'limit', 'single', 'maybeSingle']) {
    chain[name] = (...args: unknown[]) => {
      (calls[name] ??= []).push(args);
      return ['single', 'maybeSingle'].includes(name) ? Promise.resolve(result) : chain;
    };
  }
  chain['then'] = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return { chain, calls };
}

const fullRow = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  license_plate: 'PBA-1234',
  make: 'Chevrolet',
  model: 'Spark',
  year: 2018,
  color: 'Rojo',
  vin: null,
  transmission: 'manual',
  has_key: true,
  key_code: '4821',
  notes: null,
  ...over,
});

const input: VehicleInput = {
  licensePlate: 'PBA-1234',
  make: 'Chevrolet',
  model: 'Spark',
  year: 2018,
  color: '',
  vin: '',
  transmission: 'manual',
  hasKey: true,
  keyCode: '4821',
  notes: '',
};

describe('VehiclesService', () => {
  const rpc = vi.fn();
  const from = vi.fn();
  let service: VehiclesService;

  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ data: [], error: null });
    from.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { rpc, from } } }],
    });
    service = TestBed.inject(VehiclesService);
  });

  it('calls search_vehicles with the workshop, the text and one extra row to detect more pages', async () => {
    await service.search('w1', 'pba 12');

    expect(rpc).toHaveBeenCalledWith('search_vehicles', {
      p_workshop_id: 'w1',
      p_query: 'pba 12',
      p_limit: VEHICLE_PAGE_SIZE + 1,
      p_offset: 0,
    });
  });

  it('sends null when there is no text', async () => {
    await service.search('w1', '');
    await service.search('w1', '   ');

    expect(rpc.mock.calls[0][1].p_query).toBeNull();
    expect(rpc.mock.calls[1][1].p_query).toBeNull();
  });

  it('passes the offset and the page size', async () => {
    await service.search('w1', 'x', 40, 10);
    expect(rpc).toHaveBeenCalledWith('search_vehicles', {
      p_workshop_id: 'w1',
      p_query: 'x',
      p_limit: 11,
      p_offset: 40,
    });
  });

  it('maps the rows to vehicles with their owner', async () => {
    rpc.mockResolvedValue({ data: [row(1, { vin: '1HGBH41JXMN109186' })], error: null });

    const page = await service.search('w1', '');

    expect(page.items).toEqual([
      {
        id: 'v1',
        licensePlate: 'PBA-0001',
        make: 'Chevrolet',
        model: 'Spark',
        year: 2018,
        vin: '1HGBH41JXMN109186',
        hasKey: true,
        keyCode: '4821',
        owner: { id: 'c1', firstName: 'Carlos', lastName: 'Cliente' },
      },
    ]);
  });

  it('leaves the owner null for a vehicle that has none', async () => {
    rpc.mockResolvedValue({
      data: [row(2, { owner_id: null, owner_first_name: null, owner_last_name: null })],
      error: null,
    });
    expect((await service.search('w1', '')).items[0].owner).toBeNull();
  });

  it('maps a vehicle without a key', async () => {
    rpc.mockResolvedValue({ data: [row(3, { has_key: false, key_code: null })], error: null });
    expect((await service.search('w1', '')).items[0]).toMatchObject({
      hasKey: false,
      keyCode: null,
    });
  });

  it('says there are more pages when the extra row arrives, and does not return it', async () => {
    rpc.mockResolvedValue({
      data: Array.from({ length: VEHICLE_PAGE_SIZE + 1 }, (_, i) => row(i)),
      error: null,
    });

    const page = await service.search('w1', '');

    expect(page.items).toHaveLength(VEHICLE_PAGE_SIZE);
    expect(page.hasMore).toBe(true);
  });

  it('says there are no more pages when the answer fits', async () => {
    rpc.mockResolvedValue({ data: [row(1), row(2)], error: null });
    expect(await service.search('w1', '')).toMatchObject({ hasMore: false });
  });

  it('returns an empty page when there is no data', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await service.search('w1', '')).toEqual({ items: [], hasMore: false });
  });

  it('throws a mapped error when the call fails', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '500', message: 'boom' } });
    await expect(service.search('w1', '')).rejects.toBeInstanceOf(DataError);
  });

  describe('getById', () => {
    it('returns the full vehicle, active and by id', async () => {
      const { chain, calls } = query({ data: fullRow(), error: null });
      from.mockReturnValue(chain);

      const vehicle = await service.getById('v1');

      expect(from).toHaveBeenCalledWith('vehicles');
      expect(calls['eq']).toEqual([['id', 'v1']]);
      expect(calls['is']).toEqual([['deleted_at', null]]);
      expect(vehicle).toEqual({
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
      });
    });

    it('returns null when it does not exist, is deleted or belongs to another workshop', async () => {
      from.mockReturnValue(query({ data: null, error: null }).chain);
      expect(await service.getById('x')).toBeNull();
    });

    it('throws a mapped error when the query fails', async () => {
      from.mockReturnValue(query({ data: null, error: { code: '500', message: 'boom' } }).chain);
      await expect(service.getById('v1')).rejects.toBeInstanceOf(DataError);
    });
  });

  describe('create', () => {
    it('calls create_vehicle with the workshop, the owner and every field, empty ones as null', async () => {
      const { chain } = query({ data: fullRow(), error: null });
      rpc.mockReturnValue(chain);

      const vehicle = await service.create('w1', 'c1', input);

      expect(rpc).toHaveBeenCalledWith('create_vehicle', {
        p_workshop_id: 'w1',
        p_customer_id: 'c1',
        p_license_plate: 'PBA-1234',
        p_make: 'Chevrolet',
        p_model: 'Spark',
        p_year: 2018,
        p_color: null,
        p_vin: null,
        p_transmission: 'manual',
        p_has_key: true,
        p_key_code: '4821',
        p_notes: null,
      });
      expect(vehicle.id).toBe('v1');
    });

    it('sends the optional data when there is some', async () => {
      rpc.mockReturnValue(query({ data: fullRow(), error: null }).chain);
      await service.create('w1', 'c1', {
        ...input,
        color: 'Azul',
        vin: '1HGBH41JXMN109186',
        notes: 'Rayón',
        hasKey: false,
        keyCode: '',
        transmission: '',
      });
      expect(rpc.mock.calls[0][1]).toMatchObject({
        p_color: 'Azul',
        p_vin: '1HGBH41JXMN109186',
        p_notes: 'Rayón',
        p_has_key: false,
        p_key_code: null,
        p_transmission: null,
      });
    });

    it('throws DuplicatePlateError naming the vehicle that already has the plate', async () => {
      rpc.mockReturnValue(
        query({ data: null, error: { code: '23505', message: 'duplicate key idx_vehicles_plate' } })
          .chain,
      );
      from.mockReturnValue(
        query({ data: fullRow({ id: 'v9', license_plate: 'PBA-1234' }), error: null }).chain,
      );

      const error = await service
        .create('w1', 'c1', { ...input, licensePlate: 'pba1234' })
        .catch((e) => e);

      expect(error).toBeInstanceOf(DuplicatePlateError);
      expect(error.licensePlate).toBe('PBA-1234');
      expect(error.existing).toEqual({
        id: 'v9',
        licensePlate: 'PBA-1234',
        make: 'Chevrolet',
        model: 'Spark',
        year: 2018,
      });
    });

    it('still throws DuplicatePlateError when the existing vehicle cannot be looked up', async () => {
      rpc.mockReturnValue(
        query({ data: null, error: { code: '23505', message: 'duplicate key idx_vehicles_plate' } })
          .chain,
      );
      from.mockReturnValue(query({ data: null, error: { code: '500', message: 'boom' } }).chain);

      const error = await service.create('w1', 'c1', input).catch((e) => e);

      expect(error).toBeInstanceOf(DuplicatePlateError);
      expect(error.existing).toBeNull();
    });

    it('throws NotFoundError when the customer is gone', async () => {
      rpc.mockReturnValue(
        query({ data: null, error: { code: 'P0002', message: 'customer_not_found' } }).chain,
      );
      const error = await service.create('w1', 'c1', input).catch((e) => e);
      expect(error).toBeInstanceOf(NotFoundError);
      expect(error.entity).toBe('customer');
    });

    it('maps other database errors', async () => {
      rpc.mockReturnValue(
        query({ data: null, error: { code: '23514', message: 'vehicles_year_valid' } }).chain,
      );
      await expect(service.create('w1', 'c1', input)).rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('update', () => {
    it('updates the vehicle that is active, by id, and returns it', async () => {
      const { chain, calls } = query({ data: fullRow({ color: 'Azul' }), error: null });
      from.mockReturnValue(chain);

      const vehicle = await service.update('w1', 'v1', { ...input, color: 'Azul' });

      expect(from).toHaveBeenCalledWith('vehicles');
      expect(calls['update']?.[0][0]).toMatchObject({
        license_plate: 'PBA-1234',
        color: 'Azul',
        vin: null,
        has_key: true,
        key_code: '4821',
      });
      expect(calls['eq']).toEqual([['id', 'v1']]);
      expect(calls['is']).toEqual([['deleted_at', null]]);
      expect(vehicle.color).toBe('Azul');
    });

    it('throws NotFoundError when no row was updated', async () => {
      from.mockReturnValue(query({ data: null, error: null }).chain);
      await expect(service.update('w1', 'v1', input)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws DuplicatePlateError looking for the other vehicle, not itself', async () => {
      const update = query({ data: null, error: { code: '23505', message: 'idx_vehicles_plate' } });
      const lookup = query({ data: fullRow({ id: 'v9' }), error: null });
      from.mockReturnValueOnce(update.chain).mockReturnValueOnce(lookup.chain);

      const error = await service.update('w1', 'v1', input).catch((e) => e);

      expect(error).toBeInstanceOf(DuplicatePlateError);
      expect(lookup.calls['neq']).toEqual([['id', 'v1']]);
    });
  });

  describe('findByPlate', () => {
    it('looks for the normalized plate among the active vehicles of the workshop', async () => {
      const { chain, calls } = query({ data: fullRow(), error: null });
      from.mockReturnValue(chain);

      const match = await service.findByPlate('w1', 'pba 1234');

      expect(calls['eq']).toEqual([
        ['workshop_id', 'w1'],
        ['license_plate', 'PBA-1234'],
      ]);
      expect(calls['is']).toEqual([['deleted_at', null]]);
      expect(match).toMatchObject({ id: 'v1', licensePlate: 'PBA-1234' });
    });

    it('returns null when there is none', async () => {
      from.mockReturnValue(query({ data: null, error: null }).chain);
      expect(await service.findByPlate('w1', 'PBA-0000')).toBeNull();
    });

    it('can leave one vehicle out', async () => {
      const { chain, calls } = query({ data: null, error: null });
      from.mockReturnValue(chain);
      await service.findByPlate('w1', 'PBA-1234', 'v1');
      expect(calls['neq']).toEqual([['id', 'v1']]);
    });
  });

  describe('searchOwners', () => {
    it('searches customers with the text and a small page', async () => {
      rpc.mockResolvedValue({
        data: [{ id: 'c1', first_name: 'Carlos', last_name: 'Cliente', phone: '0991000001' }],
        error: null,
      });

      const owners = await service.searchOwners('w1', 'carlos');

      expect(rpc).toHaveBeenCalledWith('search_customers', {
        p_workshop_id: 'w1',
        p_query: 'carlos',
        p_limit: 20,
        p_offset: 0,
      });
      expect(owners).toEqual([{ id: 'c1', fullName: 'Carlos Cliente', phone: '0991000001' }]);
    });

    it('sends null when there is no text, and throws a mapped error on failure', async () => {
      await service.searchOwners('w1', '  ');
      expect(rpc.mock.calls[0][1].p_query).toBeNull();

      rpc.mockResolvedValue({ data: null, error: { code: '500', message: 'boom' } });
      await expect(service.searchOwners('w1', 'x')).rejects.toBeInstanceOf(DataError);
    });
  });

  describe('getOwnerById', () => {
    it('reads only the name from customers_public', async () => {
      const { chain, calls } = query({
        data: { id: 'c1', first_name: 'Carlos', last_name: 'Cliente' },
        error: null,
      });
      from.mockReturnValue(chain);

      const owner = await service.getOwnerById('c1');

      expect(from).toHaveBeenCalledWith('customers_public');
      expect(calls['is']).toEqual([['deleted_at', null]]);
      expect(owner).toEqual({ id: 'c1', fullName: 'Carlos Cliente', phone: null });
    });

    it('returns null when the customer is gone', async () => {
      from.mockReturnValue(query({ data: null, error: null }).chain);
      expect(await service.getOwnerById('c1')).toBeNull();
    });
  });
});
