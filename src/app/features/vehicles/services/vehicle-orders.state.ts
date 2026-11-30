import { Injectable, inject, signal } from '@angular/core';
import { VehicleOrder } from '../models/vehicle.model';
import { VehiclesService } from './vehicles.service';

/** El vehículo cuyo historial se muestra. */
export interface OrdersVehicle {
  id: string;
  licensePlate: string;
}

/**
 * Estado del modal de historial de órdenes de un vehículo (UC-VEH-05): qué vehículo, qué página y
 * cómo va la carga. La página lo provee (no es global). Cada página se pide al servidor; se
 * descartan las respuestas de un vehículo o una página que ya quedaron atrás.
 */
@Injectable()
export class VehicleOrdersState {
  private readonly vehicles = inject(VehiclesService);

  readonly isOpen = signal(false);
  readonly vehicle = signal<OrdersVehicle | null>(null);
  readonly page = signal(1);
  readonly total = signal(0);
  readonly items = signal<VehicleOrder[]>([]);
  /** `loading` mientras se pide la página (la primera vez o al cambiar), `error` si falló. */
  readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  private requestId = 0;

  /** Abre el historial del vehículo, en su primera página. */
  open(vehicle: OrdersVehicle): void {
    this.vehicle.set(vehicle);
    this.page.set(1);
    this.total.set(0);
    this.items.set([]);
    this.isOpen.set(true);
    void this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    void this.load();
  }

  retry(): void {
    void this.load();
  }

  close(): void {
    this.isOpen.set(false);
    // Lo que llegue después ya no importa.
    this.requestId++;
  }

  private async load(): Promise<void> {
    const vehicle = this.vehicle();
    if (!vehicle) return;
    const request = ++this.requestId;
    this.status.set('loading');
    try {
      const page = await this.vehicles.listOrders(vehicle.id, this.page());
      if (request !== this.requestId) return;
      this.items.set(page.items);
      this.total.set(page.total);
      this.status.set('ready');
    } catch {
      if (request === this.requestId) this.status.set('error');
    }
  }
}
