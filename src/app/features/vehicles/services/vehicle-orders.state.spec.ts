import { TestBed } from '@angular/core/testing';
import { OrderPage, VehicleOrder } from '../models/vehicle.model';
import { VehicleOrdersState } from './vehicle-orders.state';
import { VehiclesService } from './vehicles.service';

const order = (n: number): VehicleOrder => ({
  id: `o${n}`,
  number: `OT-2025-${String(n).padStart(4, '0')}`,
  status: 'inspecting',
  reportedProblem: 'Ruido al frenar',
  createdAt: '2025-03-01T15:00:00Z',
});

const page = (items: VehicleOrder[], total = items.length): OrderPage => ({ items, total });

function deferred<T>() {
  const control = {} as { resolve: (v: T) => void; reject: (e: unknown) => void };
  const promise = new Promise<T>((resolve, reject) => {
    control.resolve = resolve;
    control.reject = reject;
  });
  return { promise, ...control };
}

function setup(listOrders = vi.fn().mockResolvedValue(page([order(1)], 40))) {
  TestBed.configureTestingModule({
    providers: [VehicleOrdersState, { provide: VehiclesService, useValue: { listOrders } }],
  });
  return { state: TestBed.inject(VehicleOrdersState), listOrders };
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('VehicleOrdersState', () => {
  it('is closed and empty to begin with', () => {
    const { state } = setup();
    expect(state.isOpen()).toBe(false);
    expect(state.vehicle()).toBeNull();
    expect(state.items()).toEqual([]);
  });

  it('opens on the first page of the vehicle, loading it', async () => {
    const { state, listOrders } = setup();
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });
    expect(state.isOpen()).toBe(true);
    expect(state.status()).toBe('loading');

    await flush();

    expect(listOrders).toHaveBeenCalledWith('v1', 1);
    expect(state.items()).toEqual([order(1)]);
    expect(state.total()).toBe(40);
    expect(state.page()).toBe(1);
    expect(state.status()).toBe('ready');
  });

  it('asks the server for the page it is sent to', async () => {
    const { state, listOrders } = setup();
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });
    await flush();

    state.goTo(3);
    expect(state.page()).toBe(3);
    expect(state.status()).toBe('loading');
    await flush();

    expect(listOrders).toHaveBeenLastCalledWith('v1', 3);
    expect(state.status()).toBe('ready');
  });

  it('starts clean when it opens another vehicle', async () => {
    const { state, listOrders } = setup();
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });
    await flush();
    state.goTo(2);
    await flush();

    state.open({ id: 'v2', licensePlate: 'PBA-5678' });

    expect(state.page()).toBe(1);
    expect(state.items()).toEqual([]);
    expect(state.total()).toBe(0);
    await flush();
    expect(listOrders).toHaveBeenLastCalledWith('v2', 1);
  });

  it('flags a failure and tries again on retry, on the same page', async () => {
    const listOrders = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(page([order(1)]));
    const { state } = setup(listOrders);
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });
    await flush();
    expect(state.status()).toBe('error');

    state.retry();
    await flush();

    expect(listOrders).toHaveBeenCalledTimes(2);
    expect(state.status()).toBe('ready');
    expect(state.items()).toEqual([order(1)]);
  });

  it('drops the answer of a page it already left', async () => {
    const slow = deferred<OrderPage>();
    const listOrders = vi
      .fn()
      .mockResolvedValueOnce(page([order(1)], 40))
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(page([order(3)], 40));
    const { state } = setup(listOrders);
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });
    await flush();

    state.goTo(2);
    state.goTo(3);
    await flush();
    slow.resolve(page([order(2)], 40));
    await flush();

    expect(state.items()).toEqual([order(3)]);
  });

  it('ignores what arrives after it was closed', async () => {
    const late = deferred<OrderPage>();
    const { state } = setup(vi.fn().mockReturnValue(late.promise));
    state.open({ id: 'v1', licensePlate: 'PBA-1234' });

    state.close();
    late.resolve(page([order(1)]));
    await flush();

    expect(state.isOpen()).toBe(false);
    expect(state.items()).toEqual([]);
  });
});
