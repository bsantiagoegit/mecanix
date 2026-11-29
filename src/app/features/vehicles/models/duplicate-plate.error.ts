import { VehicleMatch } from './vehicle.model';

/**
 * La placa ya pertenece a otro vehículo del taller (la placa es única por taller entre los
 * vehículos no eliminados). Lleva al vehículo existente, si se pudo consultar, para que el usuario
 * lo use en lugar de registrar otro.
 */
export class DuplicatePlateError extends Error {
  constructor(
    public readonly licensePlate: string,
    public readonly existing: VehicleMatch | null,
  ) {
    super(`Duplicate vehicle plate: ${licensePlate}`);
    this.name = 'DuplicatePlateError';
  }
}
