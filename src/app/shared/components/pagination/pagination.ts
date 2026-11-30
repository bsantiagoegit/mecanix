import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * Cuántos registros trae y muestra cada página de **toda tabla** de la app. Es un estándar: las
 * tablas no eligen su propio tamaño. Cada página se pide al servidor con este mismo tamaño.
 */
export const TABLE_PAGE_SIZE = 15;

/** Un número de página o un hueco («…») en la fila de números. */
export type PageItem = number | 'gap';

/**
 * Paginación de una tabla: "Mostrando 16–30 de 42", «Anterior», «Siguiente» y los números de
 * página (la primera, la última y las vecinas de la actual, con huecos). Es presentacional: avisa
 * con `pageChange` de la página que se pidió; quien la usa carga esa página. Con `disabled` (cargando)
 * no deja cambiar de página.
 */
@Component({
  selector: 'app-pagination',
  imports: [Icon],
  templateUrl: './pagination.html',
})
export class Pagination {
  /** Página actual, desde 1. */
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageSize = input(TABLE_PAGE_SIZE);
  /** Nombre de la navegación, p. ej. «Paginación de vehículos». */
  readonly label = input('Paginación');
  /**
   * Con borde y relleno propios (debajo de una tabla en una tarjeta). Sin ellos (`false`) cabe en
   * el pie de un modal, que ya los tiene.
   */
  readonly bordered = input(true);
  /** Hay una página cargándose: los botones no responden. */
  readonly disabled = input(false);

  readonly pageChange = output<number>();

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly from = computed(() =>
    this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );
  readonly to = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  readonly hasPrevious = computed(() => this.page() > 1);
  readonly hasNext = computed(() => this.page() < this.pageCount());

  /** Los números a mostrar: 1, la última y las vecinas de la actual, con «…» donde falten. */
  readonly items = computed<PageItem[]>(() => {
    const count = this.pageCount();
    const current = this.page();
    const wanted = new Set([1, count, current - 1, current, current + 1]);
    const pages = [...wanted].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
    const items: PageItem[] = [];
    pages.forEach((p, i) => {
      // Un «…» que esconde una sola página sería peor que mostrarla.
      if (i > 0 && p - pages[i - 1] === 2) items.push(p - 1);
      else if (i > 0 && p - pages[i - 1] > 2) items.push('gap');
      items.push(p);
    });
    return items;
  });

  go(page: number): void {
    if (this.disabled() || page < 1 || page > this.pageCount() || page === this.page()) return;
    this.pageChange.emit(page);
  }
}
