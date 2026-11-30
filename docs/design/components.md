# Componentes Base

**Sistema de Gestión para Taller Mecánico Automotriz — SaaS Multi-Tenant**

- **Versión:** 1.0
- **Fecha:** Octubre 2026

---

## Propósito

Definir el catálogo de componentes base que viven en `shared/components/`. Cada componente es standalone, con `input()` y `output()`, sin lógica de negocio.

---

## Catálogo

### Formularios

#### `app-button`

**Propósito**: botón genérico.

**Inputs**:

- `variant`: `'primary' | 'secondary' | 'danger' | 'ghost' | 'link'` (default: `'primary'`).
- `size`: `'sm' | 'md' | 'lg'` (default: `'md'`).
- `type`: `'button' | 'submit' | 'reset'` (default: `'button'`).
- `disabled`: `boolean` (default: `false`).
- `loading`: `boolean` (default: `false`).
- `fullWidth`: `boolean` (default: `false`).

**Outputs**:

- `clicked`: emite cuando se hace click (si no está disabled ni loading).

**Ejemplo**:

```html
<app-button variant="primary" (clicked)="save()">Guardar</app-button>
<app-button variant="danger" [loading]="isDeleting()" (clicked)="delete()">Eliminar</app-button>
```

**Estados visuales**:

- Default, hover, active, focus, disabled, loading.

**Acciones en curso**: mientras una petición está en vuelo, el botón de la acción va con `loading` (muestra un spinner y queda bloqueado) y el manejador de la página sale de inmediato si ya hay una en curso (`if (isSubmitting()) return;`), para que ni un doble clic ni `Enter` repitan la petición. El **spinner es exclusivo de los botones de acción**; para cargar datos se usa el esqueleto (`app-skeleton`).

**Cursor**: todo lo accionable (`button`, `[role=button]`, `select`, `label[for]`) muestra `cursor: pointer` por regla global en `styles.css`, y `not-allowed` si está deshabilitado.

#### `app-input`

**Propósito**: campo de texto.

**Inputs**:

- `type`: `'text' | 'email' | 'tel' | 'number' | 'password' | 'search'` (default: `'text'`).
- `label`: `string`.
- `placeholder`: `string`.
- `hint`: `string` (texto de ayuda debajo).
- `error`: `string` (mensaje de error).
- `required`: `boolean`.
- `disabled`: `boolean`.
- `autocomplete`: `string`.
- `revealable`: `boolean` (default: `false`). Solo aplica si `type="password"`. Muestra un botón de ojo para ver/ocultar.
- `icon`: `AppIconName | null` (default: `null`). Icono decorativo al inicio del campo; el texto deja espacio para él. `app-search-box` lo usa con la lupa (`search`).

**Model**: `value` (`model<string>()`).

**Ayuda junto a la etiqueta**: el contenido con el atributo `labelHelp` se proyecta a la derecha de la etiqueta, p. ej. un `app-tooltip` (solo con `label`).

**Ejemplo con revealable**:

```html
<app-input
  type="password"
  label="Clave del vehículo"
  [(value)]="keyCode"
  [revealable]="true"
  hint="Solo si el vehículo tiene inmovilizador"
/>
```

#### `app-icon`

**Propósito**: icono de [Lucide](https://lucide.dev/icons/) por nombre ([ADR-015](../architecture/adr/ADR-015-iconos-lucide.md)). Es la única forma de poner un icono: **no se pegan `<svg>` en las plantillas**.

**Inputs**:

- `name`: `AppIconName` (obligatorio). Tipo derivado del registro `APP_ICONS` (`shared/components/icon/icons.ts`): un nombre que no existe no compila.
- `size`: `number` en píxeles (default: `16`).
- `strokeWidth`: `number` (default: `2`).
- `title`: `string | null`. Sin él, el icono es decorativo (`aria-hidden`); con él, se anuncia.

**Color**: hereda el del texto (`currentColor`), así que se colorea con las clases `text-*` del contenedor o del propio `app-icon`.

**Accesibilidad**: el nombre accesible lo lleva el botón o enlace que contiene el icono (`aria-label`), no el icono.

**Añadir un icono**: importarlo de `@lucide/angular` (las clases se llaman `Lucide` + nombre, p. ej. `LucidePencil`) y registrarlo en `APP_ICONS` con su nombre en kebab-case. Solo se empaquetan los registrados.

**Ejemplo**:

```html
<button type="button" aria-label="Cerrar"><app-icon name="x" [size]="20" /></button>
<app-icon name="check" class="text-success-600" />
```

Iconos registrados hoy: `check`, `chevron-down`, `eye`, `eye-off`, `info`, `key-round`, `loader-circle` (spinner de `app-button`), `lock-open` y `x`.

#### `app-tooltip`

**Propósito**: botón "i" que muestra un recuadro de ayuda. El contenido se proyecta (texto o componente).

**Inputs**: `ariaLabel`: `string` (default: `Más información`).

**Comportamiento**: se abre al pasar el ratón, al enfocarlo con el teclado y al tocarlo (el toque lo fija abierto, porque en el móvil no hay hover). Se cierra al salir, con `Esc` (que **no** cierra el modal que lo contenga) y al tocar fuera. Es `role="tooltip"` enlazado con `aria-describedby`; el recuadro es `fixed`, se abre hacia arriba (hacia abajo si no hay lugar) y se mantiene dentro de la pantalla.

#### `app-password-rules`

**Propósito**: lista de lo que debe tener una contraseña, con cada regla marcada como cumplida o pendiente según lo escrito (✓ y texto para lectores de pantalla). Sale de `PASSWORD_RULES` en `@shared/utils/password.validator`, las mismas reglas que valida el formulario.

**Inputs**: `value`: `string | null`.

**Uso**: dentro de un tooltip junto a la etiqueta de la contraseña:

```html
<app-input type="password" label="Contraseña" formControlName="password" [revealable]="true">
  <app-tooltip labelHelp ariaLabel="Requisitos de la contraseña">
    <app-password-rules [value]="form.controls.password.value" />
  </app-tooltip>
</app-input>
```

La validación está en `@shared/utils/password.validator.ts` (`passwordValidator`, `passwordsMatchValidator`, `passwordErrorMessage`): mínimo 8 caracteres, mayúscula, minúscula y número, igual que `config.toml` de Supabase. Solo va donde se **crea** una contraseña (registro, restablecer, aceptar invitación), no en el inicio de sesión.

#### `app-textarea`

**Propósito**: campo de texto largo.

**Inputs**: `label`, `placeholder`, `hint`, `error`, `required`, `disabled` (como `app-input`), `rows` (default: `4`) y `maxChars` (límite de caracteres; no se llama `maxlength` por la misma razón que en `app-input`). Con `maxChars` muestra un **contador** "12/500".

**Valor**: `ControlValueAccessor` (`formControlName`) y `value` (`model<string>()`). Marca `touched` al salir.

**Accesibilidad**: la etiqueta está asociada al campo; el error se anuncia (`role="alert"`) y se enlaza con `aria-describedby`.

#### `app-search-box`

**Propósito**: campo de búsqueda con espera, para las listas con búsqueda (clientes, vehículos…).

**Inputs**:

- `label`: `string` (default: `Buscar`). Cada lista nombra su búsqueda ("Buscar cliente").
- `placeholder`, `hint`: `string`.
- `initial`: `string`. Texto con el que arranca (p. ej. la búsqueda guardada en la URL).

**Output**: `search` emite el texto **sin espacios sobrantes** 300 ms después de la última tecla, y solo si cambió respecto a lo último emitido (también emite `''` cuando se borra el campo). Quien lo usa hace la búsqueda y descarta las respuestas que llegan desordenadas.

**Ejemplo**:

```html
<app-search-box
  label="Buscar vehículo"
  placeholder="Placa o VIN"
  [initial]="query()"
  (search)="onSearch($event)"
/>
```

#### `app-select`

**Propósito**: desplegable de selección. **Reemplaza al `<select>` nativo**: el panel de opciones de un `<select>` lo dibuja el sistema operativo (en macOS, Windows, Android e iOS se ve distinto y no se puede estilizar), así que `app-select` dibuja el suyo con Tailwind para que se vea igual en todas las plataformas. No se usa `<select>` en las pantallas.

**Inputs**:

- `options`: `Array<{ value: string; label: string; disabled?: boolean }>` (`SelectOption`).
- `label`: `string`. Sin etiqueta visible, pasar `ariaLabel` (p. ej. `Rol de Ana Pérez` en una fila).
- `placeholder`: `string` (default: `Selecciona una opción`).
- `hint`, `error`: `string`.
- `required`, `disabled`: `boolean`.
- `size`: `'sm' | 'md'` (default: `'md'`; `sm` para filas y barras).
- `searchable`: `boolean`. Agrega un **buscador dentro del panel** que filtra las opciones por lo escrito (sin distinguir mayúsculas ni tildes) y recibe el foco al abrir. Con buscador, las letras se escriben en él (no saltan de opción) y el espacio es un carácter más.
- `remote`: `boolean`. Con `searchable`, las opciones las filtra quien lo usa (p. ej. con una consulta al servidor): no se filtra aquí. Emite `searched` **al abrir** (con texto vacío, para traer las primeras) y **tras una pausa de 300 ms** al escribir; `searching` muestra «Buscando…».
- `allowCustom`: `boolean`. Con `searchable`, ofrece «Usar «texto»» cuando lo escrito no es una opción, y el valor pasa a ser ese texto (p. ej. una marca que no está en la lista).
- `selectedLabel`: `string | null`. Texto del valor elegido cuando ya no está entre las opciones actuales (el cliente elegido en una búsqueda anterior).
- `searchPlaceholder`, `emptyText`: textos del buscador y de «sin resultados».

**Valor**: es un `ControlValueAccessor` (funciona con `formControlName` / `formControl`) y también suelto con `[value]` y `(valueChange)` (`model<string | null>`). Al cerrarse marca el control como `touched`.

**Comportamiento**:

- Es el patrón ARIA «select-only combobox»: un `<button role="combobox">` con `aria-expanded`, `aria-controls` y `aria-activedescendant`, y un `<ul role="listbox">` con `role="option"` y `aria-selected`. El foco se queda en el botón (con `searchable`, pasa al buscador del panel, que también es un `combobox`).
- El panel es un **popover** (`popover="manual"`, capa superior del navegador) con `position: fixed`: no lo recorta un contenedor con scroll (por ejemplo el cuerpo de un modal) ni lo desplaza un ancestro con `backdrop-filter` o `transform` (el modal de vidrio, el menú), que hacen que `fixed` mida desde ellos y no desde la pantalla. Se abre hacia abajo y, si no cabe, hacia arriba; se cierra al desplazarse o cambiar el tamaño de la ventana.
- **Ancho**: en un campo de formulario (`size="md"`) el panel mide **exactamente lo que el botón** y los textos largos pasan a la línea siguiente; con `size="sm"` (filas y barras) el botón es el ancho mínimo y el panel puede ensancharse. En ambos casos nunca pasa del ancho de la pantalla. El propio componente lleva `min-w-0` para no ensancharse por el texto del botón dentro de una cuadrícula.
- La opción elegida lleva una marca (✓); las deshabilitadas no se pueden elegir ni recibir el foco con las flechas.

**Teclado**: `Enter`, `Espacio` o flechas abren; flechas, `Inicio` y `Fin` mueven; `Enter` o `Espacio` eligen; `Esc` cierra **sin cerrar el modal que lo contenga**; `Tab` cierra; escribir una letra salta a la opción que empieza así.

**Ejemplo**:

```html
<app-select label="Rol" formControlName="role" [options]="roleOptions" />

<app-select
  size="sm"
  [ariaLabel]="'Rol de ' + name"
  [options]="roleOptions"
  [value]="role"
  (valueChange)="change($event)"
/>
```

#### `app-checkbox`

**Propósito**: casilla de verificación propia: se ve igual en todas las plataformas (la nativa no se puede estilizar).

**La etiqueta se proyecta** (`<app-checkbox>Tiene clave</app-checkbox>`), así que puede llevar texto o un enlace, y es el nombre accesible de la casilla.

**Inputs**:

- `hint`: `string` (ayuda debajo de la etiqueta).
- `disabled`: `boolean`.

**Valor**: `ControlValueAccessor` (`formControlName`) y `checked` (`model<boolean>()`, para `[(checked)]` suelto). Marca `touched` al salir.

#### `app-radio-group`

**Propósito**: opciones mutuamente excluyentes.

**Inputs**:

- `label`: `string`.
- `options`: `Array<{ value: string; label: string; hint?: string }>`.
- `direction`: `'row' | 'column'` (default: `'column'`).

**Model**: `value` (`model<string | null>()`).

---

### Layout

#### `app-card`

**Propósito**: contenedor de información.

**Inputs**:

- `padding`: `'none' | 'sm' | 'md' | 'lg'` (default: `'md'`).
- `shadow`: `'none' | 'sm' | 'md'` (default: `'sm'`).
- `clickable`: `boolean` (default: `false`).

**Outputs**:

- `clicked`: si `clickable` es `true`.

**Ejemplo**:

```html
<app-card>
  <h3>Título</h3>
  <p>Contenido</p>
</app-card>
```

#### `app-tabs`

**Propósito**: navegación entre secciones.

**Inputs**:

- `tabs`: `Array<{ id: string; label: string; badge?: string }>`.
- `activeId`: `string`.

**Outputs**:

- `activeIdChange`: emite cuando cambia la tab.

---

### Utilidades

#### `app-theme-toggle`

**Propósito**: cambiar entre tema claro, oscuro y sistema.

**Inputs**: ninguno (usa `ThemeService` internamente).

**Outputs**: ninguno (persiste en `localStorage`).

**UI**: 3 botones en un grupo, alineados horizontalmente:

- ☀️ Claro
- 🌙 Oscuro
- 💻 Sistema

El botón activo se marca visualmente.

**Ejemplo**:

```html
<app-theme-toggle />
```

---

### Feedback

#### `app-form-actions`

**Propósito**: los botones de acción al final de un formulario. Se usan **siempre** en lugar de un `div flex justify-end` armado a mano, para que todos los formularios se comporten igual en el móvil.

**Orden**: en el HTML, los secundarios primero y la acción principal al final (`Cancelar`, `+ Vehículo`, `Registrar`). Se ve así:

- **Pantallas chicas**: apilados, **la acción principal arriba**, a todo el ancho.
- **Desde `sm`**: en una fila, alineados a la derecha, en el orden del HTML.

**Inputs**: `sticky: boolean` (default `false`). Con `true`, los botones quedan **fijos al pie** de lo que se desplaza, así que no hay que bajar hasta el final del formulario para guardar. Se activa cuando el formulario va dentro del cuerpo de un `app-modal` (`px-6 py-4`; el componente compensa ese relleno).

```html
<app-form-actions [sticky]="true">
  <app-button variant="ghost" (clicked)="cancel()">Cancelar</app-button>
  <app-button type="submit">Guardar</app-button>
</app-form-actions>
```

#### `app-table`

**Propósito**: tabla de datos con el estilo de la app. Se usa **siempre** en lugar de armar una `<table>` a mano.

- Se le proyectan `<thead>` y `<tbody>` normales; `caption` (obligatorio) es el nombre accesible de la tabla (no se ve).
- Da el contenedor con **scroll horizontal**: en pantallas chicas la tabla se desplaza dentro de su tarjeta en lugar de apretarse o ensanchar la página. El contenedor es `relative` para que un `sr-only` dentro de la tabla (p. ej. el encabezado de una columna de acciones) no cree scroll en la página.
- Estiliza encabezados (`th`: pequeños y apagados), celdas, bordes entre filas y el realce al pasar el cursor.

```html
<app-card padding="none">
  <app-table caption="Vehículos del taller">
    <thead>
      <tr>
        <th scope="col">Placa</th>
        …
      </tr>
    </thead>
    <tbody>
      @for (…) {
      <tr>
        <td>…</td>
      </tr>
      }
    </tbody>
  </app-table>
  <app-pagination [page]="page()" [total]="total()" (pageChange)="goToPage($event)" />
</app-card>
```

#### `app-pagination`

**Propósito**: paginación de una tabla. Muestra "Mostrando 16–30 de 42", «Anterior», «Siguiente» y los números de página (la primera, la última y las vecinas de la actual, con «…» donde falten).

**Estándar**: **toda tabla de la app muestra 15 registros por página** (`TABLE_PAGE_SIZE` en `pagination.ts`), y **cada página se pide al servidor** con ese mismo tamaño (no se carga todo para cortar en el cliente). Las tablas no eligen su propio tamaño.

**Inputs**: `page` (desde 1) y `total` (obligatorios), `pageSize` (default 15), `label` (nombre de la navegación), `disabled` (hay una página cargándose: los botones no responden) y `bordered` (default `true`; con `false` va sin borde ni relleno, para el pie de un modal). **Output**: `pageChange(page)`.

**Comportamiento**: no muestra nada con `total = 0`; con una sola página muestra solo la cuenta. La página actual lleva `aria-current="page"`. Quien la usa carga la página que pide; al cambiar una búsqueda, vuelve a la 1.

**En un modal**: va en el pie fijo (`slot actions`), a la vista aunque la tabla se desplace. Tiene que ser un `@if` de primer nivel dentro de `app-modal` para que Angular lo proyecte.

#### `app-modal`

**Propósito**: diálogo modal.

**Implementación**: sobre el elemento nativo `<dialog>` (`showModal()`): el navegador aporta la trampa de foco, el cierre con `Esc`, el fondo inerte y la devolución del foco a quien lo abrió, **sin `@angular/cdk`** (que no es dependencia del proyecto). Al abrirse, el foco va al primer campo del contenido y no al botón de cerrar.

**Comportamiento**:

- Un clic en el fondo **no** lo cierra (para no perder lo escrito en un formulario). Se cierra con la X, `Esc` o desde el padre (`isOpen`).
- Con `closable = false` no hay X y `Esc` se ignora.
- El contenido proyectado se crea con el padre; para que un formulario empiece limpio cada vez que se abre, envolverlo en `@if (isOpen())` dentro del modal.
- El slot `[actions]` va en un pie fijo; el cuerpo hace scroll si no cabe (en móvil ocupa casi todo el alto).

**Inputs**:

- `title`: `string`.
- `size`: `'sm' | 'md' | 'lg' | 'xl'` (default: `'md'`; `xl` es para tablas anchas, como el historial de órdenes).
- `closable`: `boolean` (default: `true`).

**Model**: `isOpen` (`model<boolean>()`).

**Outputs**:

- `closed`: emite cuando se cierra.

**Ejemplo**:

```html
<app-modal title="Confirmar" [(isOpen)]="showConfirm">
  <p>¿Estás seguro?</p>
  <div actions>
    <app-button variant="ghost" (clicked)="showConfirm.set(false)">Cancelar</app-button>
    <app-button variant="danger" (clicked)="confirm()">Eliminar</app-button>
  </div>
</app-modal>
```

#### `app-bottom-sheet`

**Propósito**: acciones desde abajo (móvil).

**Inputs**:

- `title`: `string`.
- `closable`: `boolean`.

**Model**: `isOpen` (`model<boolean>()`).

**Razón**: en móvil, los modales centrados son difíciles de alcanzar con el pulgar. Los bottom sheets son más ergonómicos.

#### `app-toast`

**Propósito**: notificaciones temporales.

**Uso**: se maneja con un `ToastService` global. El componente `app-toast-container` se coloca en el `AppShell`.

**Tipos**: `success`, `error`, `warning`, `info`, `update`.

**Ejemplo**:

```typescript
this.toast.success('Cliente creado');
this.toast.error('No se pudo guardar');
this.toast.showUpdate('Hay una actualización', () => location.reload());
```

#### `app-skeleton`

**Propósito**: placeholder de carga.

**Inputs**:

- `variant`: `'text' | 'circle' | 'rect'` (default: `'text'`).
- `width`: `string` (default: `'100%'`).
- `height`: `string` (default: auto según variant).
- `count`: `number` (default: `1`).

**Ejemplo**:

```html
<app-skeleton variant="text" [count]="3" />
```

**Regla de uso**: es el único indicador de carga de **datos** (listas, fichas, formularios que esperan al servidor); el spinner queda solo en los botones de acción. El esqueleto copia la forma del contenido que llega (filas, campos) para que la página no salte. Es decorativo (`aria-hidden`), así que el bloque va envuelto en un contenedor con `role="status"`, `aria-busy="true"` y un texto `sr-only` ("Cargando clientes") para los lectores de pantalla. Solo pulsa si el usuario acepta movimiento (`motion-safe`).

**Dónde se usa hoy**: lista de clientes, formulario de edición de cliente (mientras llega el cliente), página de equipo y la verificación del enlace de restablecer contraseña.

#### `app-empty-state`

**Propósito**: estado vacío.

**Inputs**:

- `icon`: `AppIconName` (nombre de un icono registrado en `icons.ts`, ver `app-icon`).
- `title`: `string`.
- `message`: `string`.
- `actionLabel`: `string`.

**Outputs**:

- `action`: si tiene `actionLabel`.

#### `app-error-state`

**Propósito**: estado de error.

**Inputs**:

- `title`: `string` (default: `'Algo salió mal'`).
- `message`: `string`.
- `retryLabel`: `string` (default: `'Reintentar'`).

**Outputs**:

- `retry`: emite cuando el usuario toca "Reintentar".

#### `app-key-display`

**Propósito**: mostrar la clave del vehículo con toggle ver/ocultar.

**Inputs**:

- `keyCode`: `string | null`.
- `size`: `'sm' | 'md'` (default: `'md'`).

**Comportamiento**:

- Si `keyCode` es `null`, no muestra nada (quien lo usa decide qué mostrar para "sin clave"; la tarjeta de vehículo pone un candado abierto con "Sin clave").
- Si tiene valor, muestra un icono de llave y la clave oculta (`•••••`) con un botón de ojo.
- Al tocar el ojo, revela la clave; otro toque la oculta.
- El estado (revelada/oculta) es local al componente.
- La clave se oculta por comodidad (que no se lea por encima del hombro), no por seguridad: todos los roles la ven ([D-DS-17](./decisions.md)).

**Accesibilidad**: el botón se llama "Mostrar clave" u "Ocultar clave" y expone `aria-pressed`; mientras está oculta, los lectores de pantalla oyen "Clave oculta" en lugar de los puntos.

**Ejemplo**:

```html
<app-key-display [keyCode]="vehicle.keyCode" />
```

---

### Datos

#### `app-badge`

**Propósito**: etiqueta de estado.

**Inputs**:

- `variant`: `'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'`.
- `size`: `'sm' | 'md'`.

**Ejemplo**:

```html
<app-badge variant="success">Completada</app-badge>
<app-badge variant="warning">Pendiente</app-badge>
```

#### `app-avatar`

**Propósito**: foto o icono de usuario.

**Inputs**:

- `src`: `string` (URL de la foto).
- `name`: `string` (para iniciales si no hay foto).
- `size`: `'sm' | 'md' | 'lg'`.

**Ejemplo**:

```html
<app-avatar [name]="user().fullName" size="md" />
```

---

### Fotos

#### `app-photo-uploader`

**Propósito**: subir fotos desde cámara o galería.

**Inputs**:

- `maxPhotos`: `number`.
- `maxSizeMb`: `number` (default: 5).
- `entityType`: `'intake' | 'finding' | 'diagnosis' | 'repair' | 'work_order'`.
- `entityId`: `string`.
- `workOrderId`: `string`.

**Outputs**:

- `uploaded`: emite cuando se sube una foto.
- `removed`: emite cuando se elimina.

**Integración**: usa `PhotosService` para subir a Supabase Storage + insertar en tabla `photos`.

**Detalle**: ver [`storage/upload-flow.md`](../architecture/storage/upload-flow.md).

#### `app-photo-gallery`

**Propósito**: mostrar galería de fotos.

**Inputs**:

- `photos`: `Array<Photo>`.
- `columns`: `number` (default: 3 en móvil, 4 en desktop).
- `clickable`: `boolean` (default: `true`).

**Outputs**:

- `photoClicked`: emite cuando se toca una foto.

---

## Convenciones

### Estructura de cada componente

```
shared/components/{component-name}/
├── {component-name}.ts
├── {component-name}.html
├── {component-name}.css               ← solo si necesita estilos custom (no crear archivos vacíos)
└── {component-name}.spec.ts
```

### Naming

- Selector: `app-{component-name}`.
- Clase: `{ComponentName}`, sin sufijo `Component` ([D-FE-15](../architecture/frontend/decisions.md)).
- Archivos: `kebab-case`.

### API

- `input()` para datos de entrada.
- `output()` para eventos.
- `model()` para two-way binding.
- Signals internos para estado.

### Sin lógica de negocio

Los componentes base no saben de Supabase, ni del store, ni de ningún servicio del dominio. Solo reciben datos y emiten eventos.

---

## Referencias

- [README de design](./README.md)
- [Decisiones transversales](./decisions.md)
- [Tokens](./tokens.md)
- [Arquitectura Frontend](../architecture/frontend/feature-template.md)

---

_Componentes Base v1.0_
