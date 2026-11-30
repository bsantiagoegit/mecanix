import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormActions } from './form-actions';

@Component({
  imports: [FormActions],
  template: `
    <app-form-actions [sticky]="sticky()">
      <button type="button">Cancelar</button>
      <button type="submit">Guardar</button>
    </app-form-actions>
  `,
})
class Host {
  readonly sticky = signal(false);
}

describe('FormActions', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement.querySelector('app-form-actions') as HTMLElement;
    return { fixture, host: fixture.componentInstance, el };
  }

  it('projects the buttons in the given order', () => {
    const { el } = setup();
    expect([...el.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Cancelar',
      'Guardar',
    ]);
  });

  it('stacks the buttons with the main action first on small screens, in a row from sm', () => {
    const { el } = setup();
    expect(el.className).toContain('flex-col-reverse');
    expect(el.className).toContain('sm:flex-row');
    expect(el.className).toContain('sm:justify-end');
  });

  it('makes each button full width while stacked', () => {
    const { el } = setup();
    expect(el.className).toContain('[&_button]:w-full');
    expect(el.className).toContain('sm:[&_button]:w-auto');
  });

  it('is not sticky by default, and sticks to the bottom when asked', () => {
    const { fixture, host, el } = setup();
    expect(el.className).not.toContain('sticky');
    host.sticky.set(true);
    fixture.detectChanges();
    expect(el.className).toContain('sticky');
    expect(el.className).toContain('-bottom-4');
  });
});
