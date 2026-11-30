import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthFacade } from '@core/auth';
import { WorkshopFacade } from '@core/workshops';
import { Button } from '@shared/components/button/button';
import { Card } from '@shared/components/card/card';
import { Icon } from '@shared/components/icon/icon';
import { KeyDisplay } from '@shared/components/key-display/key-display';
import { Pagination } from '@shared/components/pagination/pagination';
import { SearchBox } from '@shared/components/search-box/search-box';
import { Skeleton } from '@shared/components/skeleton/skeleton';
import { Table } from '@shared/components/table/table';
import { VehicleDialog } from '../../components/vehicle-dialog/vehicle-dialog';
import { VehicleOrdersDialog } from '../../components/vehicle-orders-dialog/vehicle-orders-dialog';
import { TRANSMISSION_OPTIONS, VehicleSummary } from '../../models/vehicle.model';
import { VehicleDialogState } from '../../services/vehicle-dialog.state';
import { VehicleFormState } from '../../services/vehicle-form.state';
import { VehicleOrdersState } from '../../services/vehicle-orders.state';
import { VehiclesService } from '../../services/vehicles.service';

/**
 * UC-VEH-02, 03 y 05: los vehículos del taller en una **tabla** con todo su detalle (datos, clave,
 * propietario y notas), con búsqueda por placa o VIN y paginación de 15 en 15. La ven los tres
 * roles. Cada fila abre el historial de órdenes del vehículo (UC-VEH-05) en un modal, y `owner` y
 * `advisor` además registran (UC-VEH-01) y editan (UC-VEH-04) en otro modal, sin salir de la lista.
 */
@Component({
  selector: 'app-vehicle-list-page',
  imports: [
    Button,
    Card,
    Icon,
    KeyDisplay,
    Pagination,
    RouterLink,
    SearchBox,
    Skeleton,
    Table,
    VehicleDialog,
    VehicleOrdersDialog,
  ],
  providers: [VehicleFormState, VehicleDialogState, VehicleOrdersState],
  templateUrl: './vehicle-list-page.html',
})
export class VehicleListPage {
  private readonly vehicles = inject(VehiclesService);
  private readonly workshops = inject(WorkshopFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthFacade);
  readonly dialog = inject(VehicleDialogState);
  readonly orders = inject(VehicleOrdersState);
  readonly form = this.dialog.form;

  /** Filas del esqueleto mientras carga. */
  readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  /** Búsqueda guardada en la URL (`?q=`). Con `withComponentInputBinding`, sin ella llega `undefined`. */
  readonly q = input<string | undefined>('');
  /** Página guardada en la URL (`?page=`), para volver a la misma. */
  readonly pageParam = input<string | undefined>(undefined, { alias: 'page' });

  /**
   * Cliente con el que abrir el modal de registrar (`?nuevo=<id>`), p. ej. desde "+ Vehículo" en
   * el detalle de un cliente. Se quita de la URL al abrir.
   */
  readonly nuevo = input<string | undefined>(undefined);

  /** Registrar y editar vehículos es de `owner` y `advisor`; el mecánico no ve esos botones. */
  readonly canManage = computed(() => this.auth.hasRole('owner', 'advisor'));

  /** Texto buscado (ya sin espacios sobrantes). Vacío lista todos. */
  readonly query = signal('');
  /** Página actual, desde 1. */
  readonly page = signal(1);
  readonly total = signal(0);
  readonly items = signal<VehicleSummary[]>([]);
  /** Primera carga o carga nueva (búsqueda, reintento): se muestra el esqueleto. */
  readonly isLoading = signal(true);
  /** Cambio de página: la tabla se queda a la vista, atenuada, hasta que llegue la nueva. */
  readonly isPaging = signal(false);
  readonly loadError = signal<string | null>(null);

  /** Se descartan las respuestas de una búsqueda o página que ya quedó atrás (llegan desordenadas). */
  private requestId = 0;
  private loadedWorkshopId: string | null = null;

  constructor() {
    this.dialog.onSaved = () => this.reloadCurrent();
    effect(() => {
      const ownerId = this.nuevo();
      if (ownerId && this.workshops.activeId() && this.canManage()) {
        untracked(() => void this.openCreateFor(ownerId));
      }
    });
    effect(() => {
      const id = this.workshops.activeId();
      const initialQuery = (this.q() ?? '').trim();
      const initialPage = Math.max(1, Math.floor(Number(this.pageParam())) || 1);
      if (id && id !== this.loadedWorkshopId) {
        this.loadedWorkshopId = id;
        untracked(() => {
          this.query.set(initialQuery);
          this.page.set(initialPage);
          void this.load(id, false);
        });
      }
    });
  }

  /** Abre el modal de registrar con el cliente ya elegido; si ya no existe, queda para elegir. */
  private async openCreateFor(ownerId: string): Promise<void> {
    this.updateUrl({ nuevo: null });
    const owner = await this.vehicles.getOwnerById(ownerId).catch(() => null);
    this.dialog.openCreate(owner);
  }

  /** "Ver vehículo" desde el aviso de placa repetida: se busca esa placa en la lista. */
  showByPlate(plate: string): void {
    this.onSearch(plate);
  }

  onSearch(text: string): void {
    if (text === this.query()) return;
    this.query.set(text);
    this.page.set(1);
    // La búsqueda y la página quedan en la URL (sin añadir al historial) para poder volver a ellas.
    this.updateUrl({ q: text || null, page: null });
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, false);
  }

  goToPage(page: number): void {
    if (page === this.page()) return;
    this.page.set(page);
    this.updateUrl({ page: page > 1 ? page : null });
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, true);
  }

  /** Vuelve a pedir lo que se ve (p. ej. tras guardar), sin esconder la tabla. */
  reloadCurrent(): void {
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, true);
  }

  retry(): void {
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, false);
  }

  transmissionLabel(value: VehicleSummary['transmission']): string {
    return TRANSMISSION_OPTIONS.find((option) => option.value === value)?.label ?? '—';
  }

  private updateUrl(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Pide la página actual. `keepTable`: cambio de página o recarga, sin esconder la tabla. */
  private async load(workshopId: string, keepTable: boolean): Promise<void> {
    const request = ++this.requestId;
    if (keepTable) this.isPaging.set(true);
    else this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const result = await this.vehicles.search(workshopId, this.query(), this.page());
      if (request !== this.requestId) return;
      // Una página que ya no existe (se borraron registros) vuelve a la primera.
      if (result.items.length === 0 && this.page() > 1) {
        this.page.set(1);
        this.updateUrl({ page: null });
        void this.load(workshopId, keepTable);
        return;
      }
      this.items.set(result.items);
      this.total.set(result.total);
    } catch {
      if (request !== this.requestId) return;
      // Un fallo no se muestra como "no hay vehículos": se avisa y se ofrece reintentar.
      this.items.set([]);
      this.total.set(0);
      this.loadError.set(
        'No se pudieron cargar los vehículos. Revisa tu conexión e inténtalo de nuevo.',
      );
    } finally {
      if (request === this.requestId) {
        this.isLoading.set(false);
        this.isPaging.set(false);
      }
    }
  }
}
