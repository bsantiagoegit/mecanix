import { Injectable, computed, inject, signal } from '@angular/core';
import { NotFoundError } from '@core/errors';
import { WorkshopFacade } from '@core/workshops';
import { ToastService } from '@shared/services/toast.service';
import {
  OwnerOption,
  VehicleInput,
  VehicleOwner,
  isSameVehicleInput,
  vehicleToInput,
} from '../models/vehicle.model';
import { VehicleFormState } from './vehicle-form.state';
import { VehiclesService } from './vehicles.service';

/** Qué muestra el modal: el formulario (`ready`), la carga del vehículo a editar o un fallo. */
export type VehicleDialogView = 'loading' | 'ready' | 'not-found' | 'error';

const OWNER_GONE = 'El cliente elegido ya no está disponible. Elige otro e inténtalo de nuevo.';

/**
 * Estado del modal de vehículo: registrar uno nuevo (UC-VEH-01) o editar uno existente
 * (UC-VEH-04). Lo provee cada página que lo usa (no es global) y le dice qué hacer cuando se guarda
 * algo con `onSaved`.
 */
@Injectable()
export class VehicleDialogState {
  private readonly vehicles = inject(VehiclesService);
  private readonly workshops = inject(WorkshopFacade);
  private readonly toast = inject(ToastService);
  readonly form = inject(VehicleFormState);

  /** El modal está abierto (para registrar o para editar). */
  readonly isOpen = signal(false);
  /** Vehículo que se está editando; `null` si el modal es para registrar uno nuevo. */
  readonly editingId = signal<string | null>(null);
  /** Datos del vehículo a editar, cuando ya se cargaron. */
  readonly editInitial = signal<VehicleInput | null>(null);
  readonly view = signal<VehicleDialogView>('ready');
  /** Propietario elegido al registrar, o el actual (solo lectura) al editar. */
  readonly owner = signal<OwnerOption | VehicleOwner | null>(null);
  readonly title = computed(() => (this.editingId() ? 'Editar vehículo' : 'Nuevo vehículo'));

  /** Quien usa el estado lo asigna para refrescar lo que muestra tras guardar. */
  onSaved: () => void = () => {};

  /** Abre el modal para registrar, con un formulario limpio y, si se sabe, el propietario elegido. */
  openCreate(owner: OwnerOption | null = null): void {
    this.form.reset();
    this.editingId.set(null);
    this.editInitial.set(null);
    this.owner.set(owner);
    this.view.set('ready');
    this.isOpen.set(true);
  }

  /** Abre el modal para editar: carga el vehículo completo (la lista no trae color ni notas). */
  async openEdit(id: string, owner: VehicleOwner | null): Promise<void> {
    this.form.reset();
    this.editingId.set(id);
    this.editInitial.set(null);
    this.owner.set(owner);
    this.view.set('loading');
    this.isOpen.set(true);
    await this.loadEditing(id);
  }

  retryEdit(): void {
    const id = this.editingId();
    if (id) {
      this.view.set('loading');
      void this.loadEditing(id);
    }
  }

  close(): void {
    this.isOpen.set(false);
  }

  pickOwner(owner: OwnerOption): void {
    this.owner.set(owner);
    this.form.ownerResults.set([]);
  }

  clearOwner(): void {
    this.owner.set(null);
  }

  async searchOwners(text: string): Promise<void> {
    const workshopId = this.workshops.activeId();
    if (workshopId) await this.form.searchOwners(workshopId, text);
  }

  /** Guarda lo escrito: registra o actualiza según el modal; si sale bien, lo cierra y avisa. */
  async submit(input: VehicleInput): Promise<void> {
    const workshopId = this.workshops.activeId();
    if (!workshopId || this.form.isSubmitting()) return;

    const id = this.editingId();
    const initial = this.editInitial();
    if (id && initial && isSameVehicleInput(input, initial)) {
      this.toast.info('No hay cambios que guardar');
      return;
    }

    const owner = this.owner();
    if (!id && !owner) return; // el formulario no deja enviar sin propietario

    const result = await this.form.save(
      () =>
        id
          ? this.vehicles.update(workshopId, id, input)
          : this.vehicles.create(workshopId, owner!.id, input),
      id
        ? 'No se pudieron guardar los cambios. Revisa tu conexión e inténtalo de nuevo.'
        : 'No se pudo registrar el vehículo. Revisa tu conexión e inténtalo de nuevo.',
    );
    if (!result.ok) {
      // El vehículo desapareció mientras se editaba: ya no hay nada que guardar.
      if (result.reason === 'not-found') this.view.set('not-found');
      // El cliente elegido ya no está: se quita para que el usuario elija otro.
      if (result.reason === 'failed' && this.form.error() === null && !id) {
        this.form.error.set(OWNER_GONE);
        this.owner.set(null);
      }
      return;
    }

    this.close();
    this.toast.success(id ? 'Cambios guardados' : 'Vehículo registrado');
    this.onSaved();
  }

  private async loadEditing(id: string): Promise<void> {
    try {
      const vehicle = await this.vehicles.getById(id);
      // Se cerró el modal o se abrió otro vehículo mientras cargaba: se descarta.
      if (this.editingId() !== id || !this.isOpen()) return;
      if (!vehicle) {
        this.view.set('not-found');
        return;
      }
      this.editInitial.set(vehicleToInput(vehicle));
      this.view.set('ready');
    } catch (err) {
      if (this.editingId() === id) {
        this.view.set(err instanceof NotFoundError ? 'not-found' : 'error');
      }
    }
  }
}
