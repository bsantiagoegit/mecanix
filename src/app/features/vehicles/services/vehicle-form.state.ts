import { Injectable, inject, signal } from '@angular/core';
import { NotFoundError } from '@core/errors';
import { DuplicatePlateError } from '../models/duplicate-plate.error';
import { PlateConflict } from '../components/vehicle-form/vehicle-form';
import { OwnerOption, Vehicle } from '../models/vehicle.model';
import { VehiclesService } from './vehicles.service';

/** Resultado de guardar: el vehículo guardado, o por qué no se pudo. */
export type SaveResult =
  { ok: true; vehicle: Vehicle } | { ok: false; reason: 'conflict' | 'not-found' | 'failed' };

/**
 * Estado local de un formulario de vehículo en uso (registrar o editar): qué se está guardando, el
 * choque de placa y la búsqueda del propietario. Se provee en cada página que lo usa; no es global.
 */
@Injectable()
export class VehicleFormState {
  private readonly vehicles = inject(VehiclesService);

  readonly isSubmitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly conflict = signal<PlateConflict | null>(null);

  /** Búsqueda del propietario: lo que se encontró, si está buscando y si falló. */
  readonly ownerResults = signal<OwnerOption[]>([]);
  readonly ownerSearching = signal(false);
  readonly ownerSearchError = signal(false);

  /** Se descarta la respuesta de una búsqueda de propietario que ya quedó atrás. */
  private ownerSearch = 0;

  /** Vuelve al estado de un formulario nuevo (p. ej. al abrir el modal otra vez). */
  reset(): void {
    this.ownerSearch++;
    this.isSubmitting.set(false);
    this.error.set(null);
    this.conflict.set(null);
    this.ownerResults.set([]);
    this.ownerSearching.set(false);
    this.ownerSearchError.set(false);
  }

  /** Busca clientes por nombre, celular o cédula. Un texto vacío limpia los resultados. */
  async searchOwners(workshopId: string, text: string): Promise<void> {
    const search = ++this.ownerSearch;
    this.ownerSearchError.set(false);
    if (text.trim() === '') {
      this.ownerResults.set([]);
      this.ownerSearching.set(false);
      return;
    }
    this.ownerSearching.set(true);
    try {
      const results = await this.vehicles.searchOwners(workshopId, text);
      if (search === this.ownerSearch) this.ownerResults.set(results);
    } catch {
      if (search === this.ownerSearch) {
        this.ownerResults.set([]);
        this.ownerSearchError.set(true);
      }
    } finally {
      if (search === this.ownerSearch) this.ownerSearching.set(false);
    }
  }

  /**
   * Ejecuta el guardado y deja el estado listo para mostrar el resultado. Un fallo no toca el
   * formulario: se conserva lo escrito para reintentar.
   */
  async save(save: () => Promise<Vehicle>, failureMessage: string): Promise<SaveResult> {
    this.isSubmitting.set(true);
    this.error.set(null);
    this.conflict.set(null);
    try {
      const vehicle = await save();
      return { ok: true, vehicle };
    } catch (err) {
      if (err instanceof DuplicatePlateError) {
        this.conflict.set({ licensePlate: err.licensePlate, existing: err.existing });
        return { ok: false, reason: 'conflict' };
      }
      if (err instanceof NotFoundError) {
        // Si el que desapareció es el cliente, hay que avisarlo en el formulario; si es el vehículo
        // (editando), el modal pasa a "no encontrado". Lo distingue quien guarda por `entity`.
        return { ok: false, reason: err.entity === 'customer' ? 'failed' : 'not-found' };
      }
      this.error.set(failureMessage);
      return { ok: false, reason: 'failed' };
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
