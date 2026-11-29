import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  fixture.componentInstance.searched.subscribe((t) => searched.push(t));
  fixture.componentInstance.picked.subscribe((o) => picked.push(o));
  const trigger = () => el.querySelector<HTMLButtonElement>('button[role="combobox"]')!;
  const open = () => {
    trigger().click();
    fixture.detectChanges();
  };
  return { fixture, el, searched, picked, trigger, open };
}

describe('OwnerPicker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('asks for a customer with a required dropdown', () => {
    const { el, trigger } = setup();
    expect(el.querySelector('label')?.textContent).toContain('Cliente dueño');
    expect(el.querySelector('label')?.textContent).toContain('*');
    expect(trigger().textContent).toContain('Elige un cliente');
  });

  it('asks for the first customers when it opens, and then for what is typed after a pause', () => {
    const { fixture, el, searched, open } = setup();
    open();
    expect(searched).toEqual(['']);

    const input = el.querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(input.placeholder).toBe('Nombre, celular o cédula');
    input.value = '  carlos  ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(searched).toEqual(['']);
    vi.advanceTimersByTime(300);
    expect(searched).toEqual(['', 'carlos']);
  });

  it('lists the customers found and lets the user pick one', () => {
    const { fixture, el, picked, open } = setup({ results: [owner(1), owner(2)] });
    open();
    const options = [...el.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((o) => o.textContent!.trim())).toEqual([
      'Nombre1 Apellido1 · 0990000001',
      'Nombre2 Apellido2 · 0990000002',
    ]);
    options[1].click();
    fixture.detectChanges();
    expect(picked).toEqual([owner(2)]);
  });

  it('says it is searching, and shows an error instead of an empty list when the search fails', () => {
    const searching = setup({ isSearching: true });
    searching.open();
    expect(searching.el.textContent).toContain('Buscando');

    TestBed.resetTestingModule();
    const failed = setup({ searchError: true });
    expect(failed.el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo buscar');
  });

  it('shows the picked customer in the dropdown, even if the search no longer lists it', () => {
    const { trigger } = setup({ selected: owner(1), results: [] });
    expect(trigger().textContent).toContain('Nombre1 Apellido1 · 0990000001');
  });

  it('shows the validation message', () => {
    const { el } = setup({ error: 'Elige al cliente dueño del vehículo' });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Elige al cliente dueño');
  });

  it('links to the customers page in a new tab, to register one that is missing', () => {
    const { el } = setup();
    const link = el.querySelector<HTMLAnchorElement>('a')!;
    expect(link.getAttribute('href')).toBe('/customers');
    expect(link.target).toBe('_blank');
  });
});
