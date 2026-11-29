import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Por qué un VIN no es válido. */
export type VinProblem = 'characters' | 'forbidden' | 'length';

/** Un VIN tiene 17 caracteres (ISO 3779). */
export const VIN_LENGTH = 17;

/**
 * Comprueba un VIN: solo letras y números, 17 en total y sin `I`, `O` ni `Q` (se confunden con 1
 * y 0). Se acepta en minúsculas. Devuelve el problema, o `null` si es válido. Solo se valida el
 * formato, no el dígito verificador de la posición 9, que es propio de los vehículos
 * norteamericanos.
 */
export function checkVin(value: string): VinProblem | null {
  const vin = value.trim().toUpperCase();
  if (!/^[A-Z0-9]+$/.test(vin)) return 'characters';
  if (/[IOQ]/.test(vin)) return 'forbidden';
  if (vin.length !== VIN_LENGTH) return 'length';
  return null;
}

export function isValidVin(value: string): boolean {
  return checkVin(value) === null;
}

/**
 * Validador de VIN. Usa la clave de error `vin`, cuyo valor es el problema. Vacío es válido (el VIN
 * es opcional): combinar con `Validators.required` si hiciera falta.
 */
export function vinValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const problem = checkVin(String(value));
  return problem ? { vin: problem } : null;
}
