import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@shared/components/button/button';
import { SearchBox } from '@shared/components/search-box/search-box';
import { OwnerOption } from '../../models/vehicle.model';

/**
 * Elegir al cliente dueño del vehículo entre los que ya existen (UC-VEH-01). Es presentacional:
 * avisa de lo que se busca y de a quién se elige; quien lo usa hace la búsqueda. No crea clientes
 * (los features no comparten componentes): si el cliente no está, un enlace lleva a Clientes.
 */
@Component({
  selector: 'app-owner-picker',
  imports: [Button, RouterLink, SearchBox],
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
  readonly cleared = output<void>();
}
