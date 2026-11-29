import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Select, SelectOption } from '@shared/components/select/select';
import { OwnerOption } from '../../models/vehicle.model';

/**
 * Elegir al cliente dueño del vehículo entre los que ya existen (UC-VEH-01), en un desplegable con
 * buscador. Es presentacional: avisa de lo que se busca y de a quién se elige; quien lo usa hace la
 * búsqueda (al abrir pide la primera página, con el texto vacío). No crea clientes
 * (los features no comparten componentes): si el cliente no está, un enlace lleva a Clientes.
 */
@Component({
  selector: 'app-owner-picker',
  imports: [RouterLink, Select],
  templateUrl: './owner-picker.html',
})
export class OwnerPicker {
  /** El cliente elegido, si ya hay uno. */
  readonly selected = input<OwnerOption | null>(null);
  readonly results = input<readonly OwnerOption[]>([]);
  readonly isSearching = input(false);
  readonly searchError = input(false);
  /** Mensaje de validación ("Elige un cliente") cuando se intentó enviar sin elegir. */
  readonly error = input('');

  /** El texto buscado, ya sin espacios sobrantes y con espera. */
  readonly searched = output<string>();
  readonly picked = output<OwnerOption>();

  /** Las opciones del desplegable: un cliente cada una, con su celular si se conoce. */
  readonly options = computed<SelectOption[]>(() =>
    this.results().map((owner) => ({ value: owner.id, label: this.describe(owner) })),
  );

  describe(owner: OwnerOption): string {
    return owner.phone ? `${owner.fullName} · ${owner.phone}` : owner.fullName;
  }

  onPick(id: string | null): void {
    const owner = this.results().find((o) => o.id === id);
    if (owner) this.picked.emit(owner);
  }
}
