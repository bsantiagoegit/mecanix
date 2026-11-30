import { Component, computed, input } from '@angular/core';
import { cn } from '../../utils/cn';

/**
 * Los botones de acción al final de un formulario. En el DOM van en el orden natural (secundarios
 * primero y la acción principal al final); en pantallas chicas se apilan **con la principal
 * arriba** y a todo el ancho, y desde `sm` se alinean a la derecha en una fila.
 *
 * Con `sticky` quedan fijos al pie de lo que se desplaza (el cuerpo de un modal), para no tener que
 * bajar hasta el final del formulario: pensado para el cuerpo de `app-modal` (`px-6 py-4`): es sólido (un desenfoque anidado dentro del modal no funciona y dejaría ver el texto de abajo); los márgenes negativos y `-bottom-4` compensan ese relleno para que el pie llegue al borde.
 */
@Component({
  selector: 'app-form-actions',
  host: { '[class]': 'classes()' },
  template: '<ng-content />',
})
export class FormActions {
  readonly sticky = input(false);

  readonly classes = computed(() =>
    cn(
      'flex flex-col-reverse gap-3 sm:flex-row sm:justify-end',
      // En una columna cada botón ocupa todo el ancho.
      '[&_button]:w-full sm:[&_button]:w-auto',
      this.sticky() &&
        'sticky -bottom-4 z-10 -mx-6 -mb-4 border-t border-glass-border bg-surface px-6 py-4',
    ),
  );
}
