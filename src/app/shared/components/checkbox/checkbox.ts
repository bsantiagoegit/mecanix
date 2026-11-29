import { Component, forwardRef, input, model, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Icon } from '../icon/icon';

let nextId = 0;

/**
 * Casilla de verificación propia (se ve igual en todas las plataformas). Funciona con formularios
 * reactivos (`formControlName`) y suelta, con `[(checked)]`. La etiqueta se proyecta, así que
 * puede llevar un texto o un enlace. El nombre accesible es esa etiqueta.
 */
@Component({
  selector: 'app-checkbox',
  imports: [Icon],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Checkbox), multi: true }],
  templateUrl: './checkbox.html',
})
export class Checkbox implements ControlValueAccessor {
  readonly inputId = `checkbox-${nextId++}`;

  readonly hint = input('');
  readonly disabled = input(false);
  readonly checked = model(false);

  private readonly formDisabled = signal(false);

  private onChange: (value: boolean) => void = () => {};
  onTouched: () => void = () => {};

  isDisabled(): boolean {
    return this.disabled() || this.formDisabled();
  }

  onToggle(event: Event): void {
    const value = (event.target as HTMLInputElement).checked;
    this.checked.set(value);
    this.onChange(value);
  }

  writeValue(value: boolean | null): void {
    this.checked.set(!!value);
  }
  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }
}
