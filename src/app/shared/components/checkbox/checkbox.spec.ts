import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Checkbox } from './checkbox';

@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `<app-checkbox [formControl]="control" [hint]="hint()">Tiene clave</app-checkbox>`,
})
class FormHost {
  readonly control = new FormControl(true);
  readonly hint = signal('');
}

@Component({
  imports: [Checkbox],
  template: `<app-checkbox [(checked)]="on">Acepto</app-checkbox>`,
})
class StandaloneHost {
  readonly on = signal(false);
}

function setup() {
  const fixture = TestBed.createComponent(FormHost);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const input = () => el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  return { fixture, host: fixture.componentInstance, el, input };
}

describe('Checkbox', () => {
  it('shows the projected label, and the label names the input', () => {
    const { el, input } = setup();
    const label = el.querySelector('label')!;
    expect(label.textContent).toContain('Tiene clave');
    expect(label.getAttribute('for')).toBe(input().id);
  });

  it('starts with the form value', () => {
    const { input } = setup();
    expect(input().checked).toBe(true);
  });

  it('updates the form control when toggled', () => {
    const { fixture, host, input } = setup();
    input().click();
    fixture.detectChanges();
    expect(host.control.value).toBe(false);
    input().click();
    fixture.detectChanges();
    expect(host.control.value).toBe(true);
  });

  it('follows the form control when it changes from outside', () => {
    const { fixture, host, input } = setup();
    host.control.setValue(false);
    fixture.detectChanges();
    expect(input().checked).toBe(false);
  });

  it('treats null as unchecked', () => {
    const { fixture, host, input } = setup();
    host.control.setValue(null);
    fixture.detectChanges();
    expect(input().checked).toBe(false);
  });

  it('marks the control as touched on blur', () => {
    const { fixture, host, input } = setup();
    expect(host.control.touched).toBe(false);
    input().dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(host.control.touched).toBe(true);
  });

  it('is disabled when the control is disabled', () => {
    const { fixture, host, input } = setup();
    host.control.disable();
    fixture.detectChanges();
    expect(input().disabled).toBe(true);
  });

  it('shows the hint under the label', () => {
    const { fixture, host, el } = setup();
    host.hint.set('Si tiene inmovilizador');
    fixture.detectChanges();
    expect(el.textContent).toContain('Si tiene inmovilizador');
  });

  it('draws a check mark icon', () => {
    const { el } = setup();
    expect(el.querySelector('app-icon svg')).not.toBeNull();
  });

  it('works on its own with [(checked)]', () => {
    const fixture = TestBed.createComponent(StandaloneHost);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input')!;
    expect(input.checked).toBe(false);
    input.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.on()).toBe(true);
  });
});
