import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDate } from '@shared/utils/format-date';
import { CustomerVehicle } from '../../models/customer.model';

/**
 * Los vehículos de un cliente: placa, marca, modelo y año. Con `showPeriod`, también desde y
 * hasta cuándo fue suyo y si es «Actual» o «Anterior» (historial, UC-CUST-05). Los vehículos
 * eliminados siguen apareciendo, marcados y sin enlace; los demás llevan a la lista de vehículos
 * filtrada por su placa (`/vehicles?q=PLACA`), donde está todo su detalle.
 */
@Component({
  selector: 'app-customer-vehicle-list',
  imports: [RouterLink],
  templateUrl: './customer-vehicle-list.html',
})
export class CustomerVehicleList {
  readonly vehicles = input.required<readonly CustomerVehicle[]>();
  readonly label = input('Vehículos');
  readonly showPeriod = input(false);

  readonly formatDate = formatDate;
}
