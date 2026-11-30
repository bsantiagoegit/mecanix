import { Component, computed, forwardRef, input, model, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Icon } from '../icon/icon';
import { AppIconName } from '../icon/icons';

let nextId = 0;

@Component({
  selector: 'app-input',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Input),
      multi: true,
    },
  ],
  imports: [Icon],
  templateUrl: './input.html',
})
export class Input implements ControlValueAccessor {
  readonly inputId = `input-${nextId++}`;

  readonly type = input<'text' | 'email' | 'tel' | 'number' | 'password' | 'search'>('text');
  readonly label = input<string>('');
  readonly placeholder = input<string>('');
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input(false);
  readonly disabled = input(false);
  readonly autocomplete = input<string>('off');
  readonly revealable = input(false);
  /** Icono decorativo al inicio del campo (p. ej. la lupa de una búsqueda). */
  readonly icon = input<AppIconName | null>(null);
  /**
   * Cuántos caracteres se pueden escribir (atributo `maxlength` del campo); sin él, sin límite.
   * No se llama `maxlength` a propósito: con ese nombre Angular añadiría por su cuenta un
   * validador `maxlength` al `formControlName`, y pisaría los mensajes de cada formulario.
   */
  readonly maxChars = input<number | null>(null);
  /** Teclado que muestra el móvil (p. ej. `numeric` para teléfonos y cédulas). */
  readonly inputmode = input<'text' | 'numeric' | 'tel' | 'email' | 'search' | null>(null);

  readonly value = model<string>('');

  readonly revealed = signal(false);

  readonly inputType = computed(() => (this.revealed() ? 'text' : this.type()));

  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  readonly inputClasses = computed(() => {
    const base =
      (this.icon() ? 'h-11 w-full pl-10 pr-3' : 'h-11 w-full px-3') +
      ' rounded-md border bg-surface text-base text-fg transition-colors ' +
      'placeholder:text-fg-muted focus:outline-none focus:ring-2 ' +
      'disabled:opacity-50 disabled:cursor-not-allowed';
    return this.error()
      ? `${base} border-danger-500 focus:border-danger-500 focus:ring-danger-500/20`
      : `${base} border-border focus:border-primary-500 focus:ring-primary-500/20`;
  });

  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }

  toggleReveal(): void {
    this.revealed.update((v) => !v);
  }

  writeValue(value: string): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
