import { Component, input, model, output } from '@angular/core';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { Pagination } from '@shared/components/pagination/pagination';
import { Skeleton } from '@shared/components/skeleton/skeleton';
import { Table } from '@shared/components/table/table';
import { formatDate } from '@shared/utils/format-date';
import { ORDER_STATUS, VehicleOrder } from '../../models/vehicle.model';

/** Clases de la etiqueta de estado según su tono (con su variante para el modo oscuro). */
const TONE_CLASSES = {
  neutral: 'bg-neutral-100 text-fg-muted dark:bg-neutral-800',
  info: 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300',
  warning: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  success: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  danger: 'bg-danger-50 text-danger-700 dark:bg-danger-500/15 dark:text-danger-500',
} as const;

/**
 * Modal con el historial de órdenes de un vehículo, en una tabla paginada (UC-VEH-05): número (o
 * «Borrador»), estado, problema reportado y fecha, de la más reciente a la más antigua. Es
 * presentacional; quien lo usa lo conecta a `VehicleOrdersState`. Todavía no enlaza al detalle de
 * la orden (llega con la feature de órdenes).
 */
@Component({
  selector: 'app-vehicle-orders-dialog',
  imports: [Button, Modal, Pagination, Skeleton, Table],
  templateUrl: './vehicle-orders-dialog.html',
})
export class VehicleOrdersDialog {
  readonly open = model(false);
  /** Placa del vehículo, para el título. */
  readonly licensePlate = input('');
  readonly orders = input<readonly VehicleOrder[]>([]);
  readonly page = input(1);
  readonly total = input(0);
  readonly status = input<'loading' | 'ready' | 'error'>('loading');

  readonly pageChange = output<number>();
  readonly retry = output<void>();

  readonly skeletonRows = [1, 2, 3, 4, 5];
  readonly formatDate = formatDate;

  statusLabel(order: VehicleOrder): string {
    return ORDER_STATUS[order.status]?.label ?? order.status;
  }

  statusClasses(order: VehicleOrder): string {
    return TONE_CLASSES[ORDER_STATUS[order.status]?.tone ?? 'neutral'];
  }
}
