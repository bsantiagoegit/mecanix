import { Component, input } from '@angular/core';

/**
 * Tabla de datos con el estilo de la app. Se usa **siempre** en lugar de armar una `<table>` a
 * mano: da el contenedor con scroll horizontal (en pantallas chicas la tabla no se aprieta, se
 * desplaza) y el estilo de encabezados, celdas, filas y bordes.
 *
 * Se le proyectan `<thead>` y `<tbody>` normales; `caption` es el nombre accesible de la tabla.
 */
@Component({
  selector: 'app-table',
  host: { class: 'block' },
  templateUrl: './table.html',
})
export class Table {
  /** Qué contiene la tabla, para lectores de pantalla (no se ve). */
  readonly caption = input.required<string>();
}
