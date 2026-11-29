import { Component, input, model, output } from '@angular/core';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { Skeleton } from '@shared/components/skeleton/skeleton';
import { OwnerOption, VehicleInput, VehicleOwner } from '../../models/vehicle.model';
import { VehicleDialogView } from '../../services/vehicle-dialog.state';
import { PlateConflict, VehicleForm } from '../vehicle-form/vehicle-form';

/**
 * Modal de vehículo, el mismo para registrar y para editar (UC-VEH-01 y 04). Es presentacional:
 * muestra lo que le dicen sus entradas y avisa de lo que el usuario hace; quien lo usa lo conecta a
 * `VehicleDialogState`.
 */
@Component({
  selector: 'app-vehicle-dialog',
  imports: [Button, Modal, Skeleton, VehicleForm],
  templateUrl: './vehicle-dialog.html',
})
export class VehicleDialog {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly view = input<VehicleDialogView>('ready');
  readonly initial = input<VehicleInput | null>(null);
  readonly submitLabel = input('Guardar');
  readonly isSubmitting = input(false);
  readonly error = input<string | null>(null);
  readonly plateConflict = input<PlateConflict | null>(null);

  readonly ownerEditable = input(false);
  readonly owner = input<OwnerOption | VehicleOwner | null>(null);
  readonly ownerResults = input<readonly OwnerOption[]>([]);
  readonly ownerSearching = input(false);
  readonly ownerSearchError = input(false);

  readonly submitted = output<VehicleInput>();
  readonly ownerSearched = output<string>();
  readonly ownerPicked = output<OwnerOption>();
  readonly ownerCleared = output<void>();
  readonly retry = output<void>();
  /** El usuario pidió ver el vehículo que ya tiene esa placa; el modal se cierra. */
  readonly existingOpened = output<string>();

  readonly skeletonFields = [1, 2, 3, 4];
}
