import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Textarea } from './textarea';

@Component({
  imports: [Textarea, ReactiveFormsModule],
  template: `<app-textarea
    label="Notas"
    [formControl]="control"
    [required]="true"
    [maxChars]="max()"
    [error]="error()"
    [hint]="hint()"
    [rows]="3"
  />`,
})
class Host {
  readonly control = new FormControl('hola');
  readonly max = signal<number | null>(500);
  readonly error = signal('');
  readonly hint = signal('');
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const area = () => el.querySelector<HTMLTextAreaElement>('textarea')!;
  return { fixture, host: fixture.componentInstance, el, area };
}

describe('Textarea', () => {
  it('shows a label with the required mark, tied to the field', () => {
    const { el, area } = setup();
    const label = el.querySelector('label')!;
    expect(label.textContent).toContain('Notas');
    expect(label.textContent).toContain('*');
    expect(label.getAttribute('for')).toBe(area().id);
  });

  it('starts with the form value and the given rows', () => {
    const { area } = setup();
    expect(area().value).toBe('hola');
    expect(area().rows).toBe(3);
  });

  it('updates the form control as the user types', () => {
    const { fixture, host, area } = setup();
    area().value = 'una nota larga';
    area().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.control.value).toBe('una nota larga');
  });

  it('follows the control when it changes from outside', () => {
    const { fixture, host, area } = setup();
    host.control.setValue('otro');
    fixture.detectChanges();
    expect(area().value).toBe('otro');
  });

  it('limits what can be typed and shows a counter', () => {
    const { fixture, el, area } = setup();
    expect(area().getAttribute('maxlength')).toBe('500');
    expect(el.textContent).toContain('4/500');
    area().value = 'abcdefghij';
    area().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.textContent).toContain('10/500');
  });

  it('shows no limit and no counter without maxChars', () => {
    const { fixture, host, el, area } = setup();
    host.max.set(null);
    fixture.detectChanges();
    expect(area().hasAttribute('maxlength')).toBe(false);
    expect(el.textContent).not.toContain('/');
  });

  it('shows the error and links it to the field, hiding the hint', () => {
    const { fixture, host, el, area } = setup();
    host.hint.set('Ayuda');
    fixture.detectChanges();
    expect(el.textContent).toContain('Ayuda');

    host.error.set('Es obligatorio');
    fixture.detectChanges();
    const message = el.querySelector('[role="alert"]')!;
    expect(message.textContent).toContain('Es obligatorio');
    expect(area().getAttribute('aria-invalid')).toBe('true');
    expect(area().getAttribute('aria-describedby')).toBe(message.id);
    expect(el.textContent).not.toContain('Ayuda');
  });

  it('marks the control as touched on blur and disables with the control', () => {
    const { fixture, host, area } = setup();
    area().dispatchEvent(new Event('blur'));
    expect(host.control.touched).toBe(true);
    host.control.disable();
    fixture.detectChanges();
    expect(area().disabled).toBe(true);
  });
});
