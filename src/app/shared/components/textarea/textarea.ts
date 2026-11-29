import { Component, computed, forwardRef, input, model, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/**
 * Campo de texto largo. Mismas entradas que `app-input` (etiqueta, ayuda, error, obligatorio…) más
 * `rows`, y con `maxChars` muestra un contador "12/500". Funciona con formularios reactivos.
 * No se llama `maxlength` por la misma razón que en `app-input`: Angular añadiría su propio
 * validador al `formControlName`.
 */
@Component({
  selector: 'app-textarea',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Textarea), multi: true }],
  templateUrl: './textarea.html',
})
export class Textarea implements ControlValueAccessor {
  readonly inputId = `textarea-${nextId++}`;

  readonly label = input('');
  readonly placeholder = input('');
  readonly hint = input('');
  readonly error = input('');
  readonly required = input(false);
  readonly disabled = input(false);
  readonly rows = input(4);
  /** Cuántos caracteres se pueden escribir; sin él, sin límite ni contador. */
  readonly maxChars = input<number | null>(null);

  readonly value = model('');

  private readonly formDisabled = signal(false);

  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  readonly classes = computed(() => {
    const base =
      'w-full px-3 py-2 rounded-md border bg-surface text-base text-fg transition-colors resize-y ' +
      'placeholder:text-fg-muted focus:outline-none focus:ring-2 ' +
      'disabled:opacity-50 disabled:cursor-not-allowed';
    return this.error()
      ? `${base} border-danger-500 focus:border-danger-500 focus:ring-danger-500/20`
      : `${base} border-border focus:border-primary-500 focus:ring-primary-500/20`;
  });

  onInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }
}
