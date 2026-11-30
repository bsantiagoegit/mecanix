import { normalizeEcuadorPlate } from '@shared/utils/ecuador-plate.validator';

/**
 * El propietario actual de un vehículo. Todos los roles ven su nombre; el celular (`phone`) solo
 * lo reciben `owner` y `advisor` (para el mechanic llega `null`).
 */
export interface VehicleOwner {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
}

/**
 * Vehículo tal como lo devuelve la búsqueda: todo lo que muestra la tabla. `owner` es `null` si no
 * tiene propietario actual. `keyCode` está solo si `hasKey`: todos los roles la ven (D-DS-17).
 */
export interface VehicleSummary {
  id: string;
  licensePlate: string;
  make: string;
  model: string;
  year: number;
  color: string | null;
  transmission: VehicleTransmission | null;
  vin: string | null;
  hasKey: boolean;
  keyCode: string | null;
  notes: string | null;
  owner: VehicleOwner | null;
}

/** Una página de resultados y cuántos vehículos coinciden en total (para la paginación). */
export interface VehiclePage {
  items: VehicleSummary[];
  total: number;
}

/** Tipos de transmisión que acepta la base de datos (`vehicles_transmission_valid`). */
export type VehicleTransmission = 'manual' | 'automatic' | 'cvt' | 'other';

export const TRANSMISSION_OPTIONS: readonly { value: VehicleTransmission; label: string }[] = [
  { value: 'manual', label: 'Manual' },
  { value: 'automatic', label: 'Automática' },
  { value: 'cvt', label: 'CVT' },
  { value: 'other', label: 'Otra' },
];

/** Vehículo completo, como se carga para editarlo (sin el propietario). */
export type Vehicle = Omit<VehicleSummary, 'owner'>;

/**
 * Lo que el formulario envía al registrar o editar. Los opcionales sin valor van como texto
 * vacío (`''`); la base de datos los guarda como `NULL`. `keyCode` va vacío si no hay clave.
 */
export interface VehicleInput {
  licensePlate: string;
  make: string;
  model: string;
  year: number;
  color: string;
  vin: string;
  transmission: VehicleTransmission | '';
  hasKey: boolean;
  keyCode: string;
  notes: string;
}

/** Un cliente que se puede elegir como propietario al registrar un vehículo. */
export interface OwnerOption {
  id: string;
  fullName: string;
  /** Solo lo ven `owner` y `advisor`; quien registra siempre es uno de los dos. */
  phone: string | null;
}

/** Otro vehículo del taller que choca con lo que se está escribiendo (la placa). */
export interface VehicleMatch {
  id: string;
  licensePlate: string;
  make: string;
  model: string;
  year: number;
}

/** Los textos del formulario normalizados como los guarda la base de datos. */
export function normalizeVehicleInput(raw: VehicleInput): VehicleInput {
  const hasKey = raw.hasKey;
  return {
    licensePlate: normalizeEcuadorPlate(raw.licensePlate),
    make: raw.make.trim(),
    model: raw.model.trim(),
    year: raw.year,
    color: raw.color.trim(),
    vin: raw.vin.trim().toUpperCase(),
    transmission: raw.transmission,
    hasKey,
    keyCode: hasKey ? raw.keyCode.trim() : '',
    notes: raw.notes.trim(),
  };
}

/** ¿Es lo mismo? Compara ya normalizado, igual que lo guarda la base de datos. */
export function isSameVehicleInput(a: VehicleInput, b: VehicleInput): boolean {
  const x = normalizeVehicleInput(a);
  const y = normalizeVehicleInput(b);
  return (
    x.licensePlate === y.licensePlate &&
    x.make === y.make &&
    x.model === y.model &&
    x.year === y.year &&
    x.color === y.color &&
    x.vin === y.vin &&
    x.transmission === y.transmission &&
    x.hasKey === y.hasKey &&
    x.keyCode === y.keyCode &&
    x.notes === y.notes
  );
}

/** Los datos de un vehículo como los pide el formulario. Los `null` quedan como texto vacío. */
export function vehicleToInput(vehicle: Vehicle): VehicleInput {
  return {
    licensePlate: vehicle.licensePlate,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    color: vehicle.color ?? '',
    vin: vehicle.vin ?? '',
    transmission: vehicle.transmission ?? '',
    hasKey: vehicle.hasKey,
    keyCode: vehicle.keyCode ?? '',
    notes: vehicle.notes ?? '',
  };
}

/** Estados de una orden de trabajo (`docs/domain/state-machine.md`). */
export type OrderStatus =
  | 'draft'
  | 'received'
  | 'inspecting'
  | 'awaiting_approval'
  | 'approved'
  | 'in_progress'
  | 'awaiting_parts'
  | 'completed'
  | 'delivered'
  | 'cancelled';

/** Una orden de trabajo del historial de un vehículo. `number` es `null` mientras es borrador. */
export interface VehicleOrder {
  id: string;
  number: string | null;
  status: OrderStatus;
  reportedProblem: string;
  createdAt: string;
}

/** Una página del historial de órdenes y cuántas tiene el vehículo en total. */
export interface OrderPage {
  items: VehicleOrder[];
  total: number;
}

/** Cómo se llama cada estado de una orden y qué color de etiqueta lleva. */
export const ORDER_STATUS: Readonly<
  Record<
    OrderStatus,
    { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
  >
> = {
  draft: { label: 'Borrador', tone: 'neutral' },
  received: { label: 'Recibido', tone: 'info' },
  inspecting: { label: 'En inspección', tone: 'info' },
  awaiting_approval: { label: 'Esperando aprobación', tone: 'warning' },
  approved: { label: 'Aprobada', tone: 'info' },
  in_progress: { label: 'En reparación', tone: 'info' },
  awaiting_parts: { label: 'Esperando repuestos', tone: 'warning' },
  completed: { label: 'Lista para entrega', tone: 'success' },
  delivered: { label: 'Entregada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};
