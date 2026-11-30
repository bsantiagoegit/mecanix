import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Select, SelectOption } from './select';

const OPTIONS: SelectOption[] = [
  { value: 'advisor', label: 'Asesor' },
  { value: 'mechanic', label: 'Mecánico' },
  { value: 'owner', label: 'Dueño', disabled: true },
];

@Component({
  imports: [Select, ReactiveFormsModule],
  template: `
    <app-select
      label="Rol"
      [required]="required()"
      [options]="options"
      [formControl]="control"
      [error]="error()"
      [placeholder]="'Elige un rol'"
    />
    <button id="outside" type="button">fuera</button>
  `,
})
class Host {
  readonly options = OPTIONS;
  readonly control = new FormControl<string | null>('advisor');
  readonly required = signal(true);
  readonly error = signal('');
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const trigger = () => el.querySelector<HTMLButtonElement>('button[role="combobox"]')!;
  const options = () => [...el.querySelectorAll<HTMLElement>('[role="option"]')];
  const press = (key: string) => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  return { fixture, host: fixture.componentInstance, el, trigger, options, press };
}

describe('Select', () => {
  it('shows the selected option label and the placeholder when there is none', () => {
    const { fixture, host, trigger } = setup();
    expect(trigger().textContent).toContain('Asesor');
    host.control.setValue(null);
    fixture.detectChanges();
    expect(trigger().textContent).toContain('Elige un rol');
  });

  it('is a combobox with its label and required mark', () => {
    const { el, trigger } = setup();
    expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('label')?.textContent).toContain('Rol');
    expect(trigger().getAttribute('aria-labelledby')).toBe(el.querySelector('label')?.id);
    expect(trigger().getAttribute('aria-required')).toBe('true');
  });

  it('opens a listbox with every option and marks the selected one', () => {
    const { fixture, trigger, options } = setup();
    trigger().click();
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(options().map((o) => o.textContent?.trim())).toEqual(['Asesor', 'Mecánico', 'Dueño']);
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    expect(options()[1].getAttribute('aria-selected')).toBe('false');
    expect(options()[2].getAttribute('aria-disabled')).toBe('true');
  });

  it('chooses an option with the mouse, updates the form and closes', () => {
    const { fixture, host, trigger, options } = setup();
    trigger().click();
    fixture.detectChanges();
    options()[1].click();
    fixture.detectChanges();
    expect(host.control.value).toBe('mechanic');
    expect(trigger().textContent).toContain('Mecánico');
    expect(options().length).toBe(0);
  });

  it('does not choose a disabled option', () => {
    const { fixture, host, trigger, options } = setup();
    trigger().click();
    fixture.detectChanges();
    options()[2].click();
    fixture.detectChanges();
    expect(host.control.value).toBe('advisor');
    expect(options().length).toBe(3);
  });

  it('opens with the arrow keys and moves the active option, skipping disabled ones', () => {
    const { fixture, trigger, press } = setup();
    press('ArrowDown');
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    const active = () => trigger().getAttribute('aria-activedescendant');
    const first = active();
    press('ArrowDown');
    expect(active()).not.toBe(first);
    press('ArrowDown'); // «Dueño» está deshabilitado: se queda en «Mecánico»
    expect(fixture.nativeElement.querySelector(`#${active()}`).textContent).toContain('Mecánico');
    press('ArrowUp');
    expect(fixture.nativeElement.querySelector(`#${active()}`).textContent).toContain('Asesor');
  });

  it('chooses the active option with Enter', () => {
    const { host, press } = setup();
    press('ArrowDown');
    press('ArrowDown');
    press('Enter');
    expect(host.control.value).toBe('mechanic');
  });

  it('jumps with Home and End', () => {
    const { fixture, trigger, press } = setup();
    press('ArrowDown');
    press('End');
    expect(
      fixture.nativeElement.querySelector(`#${trigger().getAttribute('aria-activedescendant')}`)
        .textContent,
    ).toContain('Mecánico');
    press('Home');
    expect(
      fixture.nativeElement.querySelector(`#${trigger().getAttribute('aria-activedescendant')}`)
        .textContent,
    ).toContain('Asesor');
  });

  it('closes with Escape without letting it reach a surrounding modal', () => {
    const { fixture, trigger } = setup();
    trigger().click();
    fixture.detectChanges();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    const stop = vi.spyOn(event, 'stopPropagation');
    trigger().dispatchEvent(event);
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(event.defaultPrevented).toBe(true);
    expect(stop).toHaveBeenCalled();
  });

  it('lets Escape through when it is closed', () => {
    const { trigger } = setup();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    trigger().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('closes with Tab and on a click outside', () => {
    const { fixture, el, trigger, press } = setup();
    trigger().click();
    fixture.detectChanges();
    press('Tab');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');

    trigger().click();
    fixture.detectChanges();
    el.querySelector<HTMLElement>('#outside')!.dispatchEvent(
      new Event('pointerdown', { bubbles: true }),
    );
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('finds an option by typing its first letter', () => {
    const { host, press } = setup();
    press('m');
    expect(host.control.value).toBe('mechanic');
  });

  it('marks the control as touched when it closes', () => {
    const { fixture, host, trigger } = setup();
    expect(host.control.touched).toBe(false);
    trigger().click();
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    expect(host.control.touched).toBe(true);
  });

  it('does not open when disabled by the form', () => {
    const { fixture, host, trigger, options } = setup();
    host.control.disable();
    fixture.detectChanges();
    expect(trigger().disabled).toBe(true);
    trigger().click();
    fixture.detectChanges();
    expect(options().length).toBe(0);
  });

  it('shows the error and links it to the field', () => {
    const { fixture, host, el, trigger } = setup();
    host.error.set('Elige un rol');
    fixture.detectChanges();
    const message = el.querySelector('[role="alert"]');
    expect(message?.textContent).toContain('Elige un rol');
    expect(trigger().getAttribute('aria-invalid')).toBe('true');
    expect(trigger().getAttribute('aria-describedby')).toBe(message?.id);
  });
});

describe('Select without a visible label', () => {
  @Component({
    imports: [Select],
    template: `<app-select
      ariaLabel="Rol de Ana"
      size="sm"
      [options]="options"
      [value]="value()"
      (valueChange)="value.set($event)"
    />`,
  })
  class Standalone {
    readonly options = OPTIONS;
    readonly value = signal<string | null>('mechanic');
  }

  it('uses the aria-label, and works with value and valueChange', () => {
    const fixture = TestBed.createComponent(Standalone);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const trigger = el.querySelector<HTMLButtonElement>('button')!;
    expect(trigger.getAttribute('aria-label')).toBe('Rol de Ana');
    expect(trigger.textContent).toContain('Mecánico');
    trigger.click();
    fixture.detectChanges();
    el.querySelectorAll<HTMLElement>('[role="option"]')[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe('advisor');
  });
});

@Component({
  imports: [Select],
  template: `
    <app-select
      label="Marca"
      [options]="options()"
      [searchable]="true"
      [allowCustom]="allowCustom()"
      [remote]="remote()"
      [searching]="searching()"
      [selectedLabel]="selectedLabel()"
      [value]="value()"
      (valueChange)="value.set($event)"
      (searched)="searched.push($event)"
    />
  `,
})
class SearchHost {
  readonly options = signal<SelectOption[]>([
    { value: 'kia', label: 'Kía' },
    { value: 'mazda', label: 'Mazda' },
    { value: 'toyota', label: 'Toyota' },
  ]);
  readonly allowCustom = signal(false);
  readonly remote = signal(false);
  readonly searching = signal(false);
  readonly selectedLabel = signal<string | null>(null);
  readonly value = signal<string | null>(null);
  readonly searched: string[] = [];
}

describe('Select (panel placement)', () => {
  it('renders the panel as a popover, in the top layer, so no ancestor displaces it', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const showPopover = vi.fn();
    (HTMLElement.prototype as unknown as { showPopover: () => void }).showPopover = showPopover;
    try {
      const el = fixture.nativeElement as HTMLElement;
      el.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
      fixture.detectChanges();
      await fixture.whenStable();

      const panel = el.querySelector('[role="listbox"]')!.parentElement!;
      expect(panel.getAttribute('popover')).toBe('manual');
      expect(showPopover).toHaveBeenCalledTimes(1);
    } finally {
      delete (HTMLElement.prototype as unknown as { showPopover?: () => void }).showPopover;
    }
  });

  it('pins the panel by its top or its bottom, and frees the other side', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
    fixture.detectChanges();
    const panel = el.querySelector<HTMLElement>('[role="listbox"]')!.parentElement!;
    // Un popover trae `inset: 0` del navegador: el lado libre debe ser `auto`, o el panel se estira.
    const sides = [panel.style.top, panel.style.bottom];
    expect(sides).toContain('auto');
    expect(sides.filter((side) => side.endsWith('px'))).toHaveLength(1);
    expect(panel.style.right).toBe('auto');
  });

  it('shrinks with its container instead of growing with the text of the button', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-select').className).toContain('min-w-0');
  });

  it('makes the panel exactly as wide as a form field, and lets long texts wrap', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
    fixture.detectChanges();
    const panel = el.querySelector<HTMLElement>('[role="listbox"]')!.parentElement!;
    expect(panel.style.width).not.toBe('');
    expect(panel.style.maxWidth).toContain('100vw');
    const label = el.querySelector('[role="option"] span.min-w-0')!;
    expect(label.className).toContain('break-words');
    expect(label.className).not.toContain('truncate');
  });

  it('does not scroll the ancestors when it opens (that would close it)', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      const el = fixture.nativeElement as HTMLElement;
      el.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
      fixture.detectChanges();
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });
});

describe('Select (searchable)', () => {
  function searchSetup() {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(SearchHost);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const open = () => {
      el.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
      fixture.detectChanges();
    };
    const type = (text: string) => {
      const input = el.querySelector<HTMLInputElement>('input[type="text"]')!;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const labels = () =>
      [...el.querySelectorAll<HTMLElement>('[role="option"]')].map((o) => o.textContent!.trim());
    return { fixture, host: fixture.componentInstance, el, open, type, labels };
  }
  afterEach(() => vi.useRealTimers());

  it('has a search field inside the panel, with the focus on it', async () => {
    const { el, open } = searchSetup();
    expect(el.querySelector('input[type="text"]')).toBeNull();
    open();
    await Promise.resolve();
    expect(el.querySelector('input[type="text"]')).not.toBeNull();
    expect(document.activeElement).toBe(el.querySelector('input[type="text"]'));
  });

  it('filters the options by what is typed, ignoring case and accents', () => {
    const { open, type, labels } = searchSetup();
    open();
    expect(labels()).toEqual(['Kía', 'Mazda', 'Toyota']);
    type('kia');
    expect(labels()).toEqual(['Kía']);
    type('zzz');
    expect(labels()).toEqual([]);
  });

  it('says there are no results', () => {
    const { el, open, type } = searchSetup();
    open();
    type('zzz');
    expect(el.textContent).toContain('Sin resultados');
  });

  it('picks the first match with Enter from the search field', () => {
    const { fixture, host, el, open, type } = searchSetup();
    open();
    type('maz');
    el.querySelector('input')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    expect(host.value()).toBe('mazda');
  });

  it('writing a space does not pick anything', () => {
    const { fixture, host, el, open } = searchSetup();
    open();
    el.querySelector('input')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    expect(host.value()).toBeNull();
  });

  it('offers the typed text as a value when custom values are allowed', () => {
    const { fixture, host, open, type, labels } = searchSetup();
    host.allowCustom.set(true);
    fixture.detectChanges();
    open();
    type('Marca Rara');
    expect(labels()).toEqual(['Usar «Marca Rara»']);
    fixture.nativeElement.querySelector('[role="option"]').click();
    fixture.detectChanges();
    expect(host.value()).toBe('Marca Rara');
    expect(fixture.nativeElement.querySelector('button[role="combobox"]').textContent).toContain(
      'Marca Rara',
    );
  });

  it('does not offer the text as custom when it is exactly an option', () => {
    const { fixture, host, open, type, labels } = searchSetup();
    host.allowCustom.set(true);
    fixture.detectChanges();
    open();
    type('mazda');
    expect(labels()).toEqual(['Mazda']);
  });

  it('with remote options it does not filter, and asks for them on open and after a pause', () => {
    const { fixture, host, open, type, labels } = searchSetup();
    host.remote.set(true);
    fixture.detectChanges();
    open();
    expect(host.searched).toEqual(['']);
    type('  ma  ');
    expect(labels()).toEqual(['Kía', 'Mazda', 'Toyota']);
    expect(host.searched).toEqual(['']);
    vi.advanceTimersByTime(300);
    expect(host.searched).toEqual(['', 'ma']);
  });

  it('shows the label of a value that the options no longer list', () => {
    const { fixture, host, el } = searchSetup();
    host.value.set('x1');
    host.selectedLabel.set('Cliente Uno · 0991111111');
    fixture.detectChanges();
    expect(el.querySelector('button[role="combobox"]')!.textContent).toContain(
      'Cliente Uno · 0991111111',
    );
  });

  it('says it is searching while the remote options come', () => {
    const { fixture, host, el, open } = searchSetup();
    host.remote.set(true);
    host.options.set([]);
    host.searching.set(true);
    fixture.detectChanges();
    open();
    expect(el.textContent).toContain('Buscando');
  });
});
