import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SEARCH_DEBOUNCE_MS } from '@shared/components/search-box/search-box';
import { OwnerOption } from '../../models/vehicle.model';
import { OwnerPicker } from './owner-picker';

const owner = (n: number): OwnerOption => ({
  id: `c${n}`,
  fullName: `Nombre${n} Apellido${n}`,
  phone: `099000000${n}`,
});

function setup(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(OwnerPicker);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const searched: string[] = [];
  const picked: OwnerOption[] = [];
  let cleared = 0;
  fixture.componentInstance.searched.subscribe((t) => searched.push(t));
  fixture.componentInstance.picked.subscribe((o) => picked.push(o));
  fixture.componentInstance.cleared.subscribe(() => cleared++);
  return { fixture, el, searched, picked, cleared: () => cleared };
}

describe('OwnerPicker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('asks for a customer with a search field marked as required', () => {
    const { el } = setup();
    expect(el.querySelector('label')?.textContent).toContain('Cliente dueño');
    expect(el.querySelector('label')?.textContent).toContain('*');
    expect(el.querySelector('input')?.placeholder).toBe('Nombre, celular o cédula');
  });

  it('tells the parent what is searched, after the user stops typing', () => {
    const { el, searched } = setup();
    const input = el.querySelector('input')!;
    input.value = '  carlos  ';
    input.dispatchEvent(new Event('input'));
    expect(searched).toEqual([]);
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    expect(searched).toEqual(['carlos']);
  });

  it('lists the customers found and lets the user pick one', () => {
    const { fixture, el, picked } = setup({ results: [owner(1), owner(2)] });
    const buttons = el.querySelectorAll<HTMLButtonElement>(
      'ul[aria-label="Clientes encontrados"] button',
    );
    const text = (b: Element) =>
      [...b.querySelectorAll('span')].map((s) => s.textContent!.trim()).join(' ');
    expect([...buttons].map(text)).toEqual([
      'Nombre1 Apellido1 0990000001',
      'Nombre2 Apellido2 0990000002',
    ]);
    buttons[1].click();
    fixture.detectChanges();
    expect(picked).toEqual([owner(2)]);
  });

  it('says it is searching, and shows an error instead of an empty list when the search fails', () => {
    const searching = setup({ isSearching: true });
    expect(searching.el.textContent).toContain('Buscando');

    TestBed.resetTestingModule();
    const failed = setup({ searchError: true });
    expect(failed.el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo buscar');
  });

  it('shows the picked customer instead of the search, with a way to change it', () => {
    const { fixture, el, cleared } = setup({ selected: owner(1) });
    expect(el.querySelector('input')).toBeNull();
    expect(el.textContent).toContain('Nombre1 Apellido1');
    expect(el.textContent).toContain('0990000001');

    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Cambiar'))!.click();
    fixture.detectChanges();
    expect(cleared()).toBe(1);
  });

  it('shows the validation error', () => {
    const { el } = setup({ error: 'Elige un cliente' });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Elige un cliente');
  });

  it('links to Customers, in a new tab, when the customer is not registered', () => {
    const { el } = setup();
    const link = el.querySelector<HTMLAnchorElement>('a[href="/customers"]')!;
    expect(link.textContent).toContain('Registra al cliente');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});
