import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthFacade } from '@core/auth';
import { WorkshopFacade } from '@core/workshops';
import { Button } from '@shared/components/button/button';
import { Card } from '@shared/components/card/card';
import { SearchBox } from '@shared/components/search-box/search-box';
import { Skeleton } from '@shared/components/skeleton/skeleton';
import { VehicleCard } from '../../components/vehicle-card/vehicle-card';
import { VehicleDialog } from '../../components/vehicle-dialog/vehicle-dialog';
import { VehicleSummary } from '../../models/vehicle.model';
import { VehicleDialogState } from '../../services/vehicle-dialog.state';
import { VehicleFormState } from '../../services/vehicle-form.state';
import { VehiclesService } from '../../services/vehicles.service';

/**
 * UC-VEH-02: lista de vehículos del taller con búsqueda por placa o VIN y paginación. La ven los
 * tres roles. También registra (UC-VEH-01) y edita (UC-VEH-04) vehículos en el mismo modal, sin
 * salir de la lista, y solo para `owner` y `advisor`.
 */
@Component({
  selector: 'app-vehicle-list-page',
  imports: [Button, Card, SearchBox, Skeleton, VehicleCard, VehicleDialog],
  providers: [VehicleFormState, VehicleDialogState],
  templateUrl: './vehicle-list-page.html',
})
export class VehicleListPage {
  private readonly vehicles = inject(VehiclesService);
  private readonly workshops = inject(WorkshopFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthFacade);
  readonly dialog = inject(VehicleDialogState);
  readonly form = this.dialog.form;

  /** Filas del esqueleto mientras carga. */
  readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  /** Búsqueda guardada en la URL (`?q=`). Con `withComponentInputBinding`, sin ella llega `undefined`. */
  readonly q = input<string | undefined>('');

  /**
   * Cliente con el que abrir el modal de registrar (`?nuevo=<id>`), p. ej. desde "Registrar
   * vehículo" en el detalle de un cliente. Se quita de la URL al abrir.
   */
  readonly nuevo = input<string | undefined>(undefined);

  /** Registrar y editar vehículos es de `owner` y `advisor`; el mecánico no ve los botones. */
  readonly canManage = computed(() => this.auth.hasRole('owner', 'advisor'));

  /** Texto buscado (ya sin espacios sobrantes). Vacío lista todos. */
  readonly query = signal('');
  readonly items = signal<VehicleSummary[]>([]);
  readonly hasMore = signal(false);
  readonly isLoading = signal(true);
  readonly isLoadingMore = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly moreError = signal<string | null>(null);

  /** Se descartan las respuestas de una búsqueda que ya quedó atrás (llegan desordenadas). */
  private requestId = 0;
  private loadedWorkshopId: string | null = null;

  constructor() {
    this.dialog.onSaved = () => this.retry();
    effect(() => {
      const ownerId = this.nuevo();
      if (ownerId && this.workshops.activeId() && this.canManage()) {
        untracked(() => void this.openCreateFor(ownerId));
      }
    });
    effect(() => {
      const id = this.workshops.activeId();
      const initialQuery = (this.q() ?? '').trim();
      if (id && id !== this.loadedWorkshopId) {
        this.loadedWorkshopId = id;
        untracked(() => {
          this.query.set(initialQuery);
          void this.load(id, initialQuery);
        });
      }
    });
  }

  /** Abre el modal de registrar con el cliente ya elegido; si ya no existe, queda para elegir. */
  private async openCreateFor(ownerId: string): Promise<void> {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { nuevo: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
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
    // La búsqueda queda en la URL (sin añadir al historial) para poder volver a ella.
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: text || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, text);
  }

  async loadMore(): Promise<void> {
    const workshopId = this.workshops.activeId();
    if (!workshopId || this.isLoadingMore() || !this.hasMore()) return;

    const request = this.requestId;
    this.isLoadingMore.set(true);
    this.moreError.set(null);
    try {
      const page = await this.vehicles.search(workshopId, this.query(), this.items().length);
      if (request !== this.requestId) return;
      this.items.update((current) => [...current, ...page.items]);
      this.hasMore.set(page.hasMore);
    } catch {
      if (request === this.requestId) {
        this.moreError.set('No se pudieron cargar más vehículos. Inténtalo de nuevo.');
      }
    } finally {
      if (request === this.requestId) this.isLoadingMore.set(false);
    }
  }

  retry(): void {
    const workshopId = this.workshops.activeId();
    if (workshopId) void this.load(workshopId, this.query());
  }

  private async load(workshopId: string, query: string): Promise<void> {
    const request = ++this.requestId;
    this.isLoading.set(true);
    this.isLoadingMore.set(false);
    this.loadError.set(null);
    this.moreError.set(null);
    try {
      const page = await this.vehicles.search(workshopId, query);
      if (request !== this.requestId) return;
      this.items.set(page.items);
      this.hasMore.set(page.hasMore);
    } catch {
      if (request !== this.requestId) return;
      // Un fallo no se muestra como "no hay vehículos": se avisa y se ofrece reintentar.
      this.items.set([]);
      this.hasMore.set(false);
      this.loadError.set(
        'No se pudieron cargar los vehículos. Revisa tu conexión e inténtalo de nuevo.',
      );
    } finally {
      if (request === this.requestId) this.isLoading.set(false);
    }
  }
}
