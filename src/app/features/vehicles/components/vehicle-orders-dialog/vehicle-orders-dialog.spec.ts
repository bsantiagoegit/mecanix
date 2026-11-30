import { TestBed } from '@angular/core/testing';
import { VehicleOrder } from '../../models/vehicle.model';
import { VehicleOrdersDialog } from './vehicle-orders-dialog';

const order = (n: number, over: Partial<VehicleOrder> = {}): VehicleOrder => ({
  id: `o${n}`,
  number: `OT-2025-000${n}`,
  status: 'inspecting',
  reportedProblem: 'Ruido al frenar',
  createdAt: '2025-03-01T15:00:00Z',
  ...over,
});

function setup(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(VehicleOrdersDialog);
  fixture.componentRef.setInput('open', true);
  fixture.componentRef.setInput('licensePlate', 'PBA-1234');
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const pages: number[] = [];
  let retries = 0;
  fixture.componentInstance.pageChange.subscribe((p) => pages.push(p));
  fixture.componentInstance.retry.subscribe(() => retries++);
  return { fixture, el, pages, retries: () => retries };
}

describe('VehicleOrdersDialog', () => {
  it('is titled with the plate of the vehicle', () => {
    const { el } = setup({ status: 'ready', total: 1, orders: [order(1)] });
    expect(el.querySelector('h2')?.textContent).toContain('Historial de órdenes · PBA-1234');
  });

  it('shows the orders in a table: number, state, problem and date', () => {
    const { el } = setup({ status: 'ready', total: 1, orders: [order(1)] });
    expect([...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim())).toEqual([
      'Orden',
      'Estado',
      'Problema reportado',
      'Fecha',
    ]);
    const row = el.querySelector('tbody tr')!.textContent!;
    expect(row).toContain('OT-2025-0001');
    expect(row).toContain('En inspección');
    expect(row).toContain('Ruido al frenar');
    expect(row).toContain('1 mar 2025');
  });

  it('keeps the order it was given (newest first)', () => {
    const { el } = setup({ status: 'ready', total: 2, orders: [order(2), order(1)] });
    const numbers = [...el.querySelectorAll('tbody tr td:first-child')].map((td) =>
      td.textContent?.trim(),
    );
    expect(numbers).toEqual(['OT-2025-0002', 'OT-2025-0001']);
  });

  it('calls a draft "Borrador" while it has no number', () => {
    const { el } = setup({
      status: 'ready',
      total: 1,
      orders: [order(1, { number: null, status: 'draft' })],
    });
    expect(el.querySelector('tbody td')?.textContent?.trim()).toBe('Borrador');
  });

  it.each([
    ['received', 'Recibido'],
    ['awaiting_approval', 'Esperando aprobación'],
    ['in_progress', 'En reparación'],
    ['awaiting_parts', 'Esperando repuestos'],
    ['completed', 'Lista para entrega'],
    ['delivered', 'Entregada'],
    ['cancelled', 'Cancelada'],
  ] as const)('names the state %s "%s"', (status, label) => {
    const { el } = setup({ status: 'ready', total: 1, orders: [order(1, { status })] });
    expect(el.querySelector('tbody span')?.textContent?.trim()).toBe(label);
  });

  it('colors the state by its tone', () => {
    const { el } = setup({
      status: 'ready',
      total: 1,
      orders: [order(1, { status: 'cancelled' })],
    });
    expect(el.querySelector('tbody span')?.className).toContain('danger');
  });

  it('paginates, asking the parent for the page that was clicked', () => {
    const { el, pages } = setup({ status: 'ready', total: 40, orders: [order(1)] });
    expect(el.textContent).toContain('Mostrando 1–15 de 40');
    el.querySelector<HTMLButtonElement>('nav button[aria-label="Página 2"]')!.click();
    expect(pages).toEqual([2]);
  });

  it('shows a skeleton the first time it loads', () => {
    const { el } = setup({ status: 'loading' });
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Cargando órdenes');
    expect(el.querySelector('table')).toBeNull();
  });

  it('keeps the table, dimmed and with the buttons off, while another page loads', () => {
    const { el } = setup({ status: 'loading', total: 40, orders: [order(1)] });
    expect(el.querySelector('table')).not.toBeNull();
    expect(el.querySelector<HTMLButtonElement>('nav button[aria-label="Página 2"]')!.disabled).toBe(
      true,
    );
  });

  it('says the vehicle has no orders yet', () => {
    const { el } = setup({ status: 'ready', total: 0, orders: [] });
    expect(el.textContent).toContain('Este vehículo aún no tiene órdenes');
    expect(el.querySelector('table')).toBeNull();
  });

  it('shows an error with a retry, never an empty history', () => {
    const { el, retries } = setup({ status: 'error' });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar las órdenes',
    );
    expect(el.textContent).not.toContain('aún no tiene órdenes');
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Reintentar'))!.click();
    expect(retries()).toBe(1);
  });

  it('renders nothing while it is closed', () => {
    const { el } = setup({ open: false, status: 'ready', total: 1, orders: [order(1)] });
    expect(el.querySelector('table')).toBeNull();
  });
});
