import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Por qué una placa no es válida. */
export type EcuadorPlateProblem = 'characters' | 'format';

/** Autos: 3 letras y 4 dígitos (`PBA-1234`) o 3 y 3 (formato antiguo, `PBA-123`). */
const CAR_PLATE = /^[A-Z]{3}-\d{3,4}$/;
/** Motos: 2 letras, 3 dígitos y 1 letra (`AB-123C`). */
const MOTORCYCLE_PLATE = /^[A-Z]{2}-\d{3}[A-Z]$/;

/**
 * Deja la placa como se guarda: en mayúsculas y con guion (`pba1234` y `pba 1234` pasan a
 * `PBA-1234`; `ab123c` a `AB-123C`). Si no reconoce el formato, solo la recorta y la pone en
 * mayúsculas: `checkEcuadorPlate` dirá qué le pasa. Es la misma regla que aplica la base de datos.
 */
export function normalizeEcuadorPlate(value: string): string {
  const compact = value.replace(/[\s-]+/g, '').toUpperCase();
  if (/^[A-Z]{3}\d{3,4}$/.test(compact)) return `${compact.slice(0, 3)}-${compact.slice(3)}`;
  if (/^[A-Z]{2}\d{3}[A-Z]$/.test(compact)) return `${compact.slice(0, 2)}-${compact.slice(2)}`;
  return value.trim().toUpperCase();
}

/**
 * Comprueba una placa ecuatoriana (se normaliza antes: `pba1234` es válida). Devuelve el problema,
 * o `null` si es válida. `characters`: tiene algo que no es letra, número, espacio ni guion;
 * `format`: no es un formato de auto ni de moto.
 */
export function checkEcuadorPlate(value: string): EcuadorPlateProblem | null {
  const plate = normalizeEcuadorPlate(value);
  if (/[^A-Z0-9-]/.test(plate.replace(/\s+/g, ''))) return 'characters';
  return CAR_PLATE.test(plate) || MOTORCYCLE_PLATE.test(plate) ? null : 'format';
}

export function isValidEcuadorPlate(value: string): boolean {
  return checkEcuadorPlate(value) === null;
}

/**
 * Validador de placa ecuatoriana. Usa la clave de error `ecuadorPlate`, cuyo valor es el problema
 * (`characters` o `format`). Vacío es válido: combinar con `Validators.required`.
 */
export function ecuadorPlateValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const problem = checkEcuadorPlate(String(value));
  return problem ? { ecuadorPlate: problem } : null;
}
