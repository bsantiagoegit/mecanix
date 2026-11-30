# Feature `vehicles`

Los vehículos que llegan al taller. Un vehículo es independiente del cliente: su dueño se guarda aparte y puede cambiar ([RT-15](../../../../docs/domain/business-rules.md)), pero siempre pertenece a un taller. Todo vive en **una sola página**, la lista: una **tabla** con el detalle de cada vehículo, búsqueda, paginación de 15 en 15, el **historial de órdenes** en un modal y el **registro y la edición** en otro. No hay página de detalle.

## Casos de uso

Definidos en [`docs/domain/use-cases/04-vehiculos.md`](../../../../docs/domain/use-cases/04-vehiculos.md).

| ID        | Caso de uso                                      | Prioridad | Estado                                                |
| --------- | ------------------------------------------------ | --------- | ----------------------------------------------------- |
| UC-VEH-01 | Registrar vehículo                               | MVP       | **Implementado** (modal de `vehicle-list-page`)       |
| UC-VEH-02 | Buscar vehículo por placa o VIN                  | MVP       | **Implementado** (`vehicle-list-page`)                |
| UC-VEH-03 | Ver detalle de vehículo                          | MVP       | **Implementado** (las columnas de la tabla)           |
| UC-VEH-04 | Editar vehículo                                  | MVP       | **Implementado** (mismo modal de `vehicle-list-page`) |
| UC-VEH-05 | Ver historial completo de órdenes de un vehículo | MVP       | **Implementado** (modal con tabla paginada)           |
| UC-VEH-06 | Registrar transferencia de propiedad             | Fase 2    | No iniciado                                           |
| UC-VEH-07 | Eliminar vehículo (soft delete)                  | Fase 2    | No iniciado (la base de datos ya limita al `owner`)   |

## Estructura

```
features/vehicles/
├── components/
│   ├── owner-picker/         ← elegir al cliente dueño entre los existentes, presentacional
│   ├── vehicle-dialog/       ← el modal de registrar y editar, presentacional
│   ├── vehicle-form/         ← formulario de vehículo (registrar y editar), presentacional
│   └── vehicle-orders-dialog/ ← el modal del historial de órdenes (tabla paginada), presentacional
├── pages/
│   └── vehicle-list-page/    ← la tabla de vehículos, búsqueda y paginación; abre los modales
├── services/
│   ├── vehicles.service.ts   ← acceso a datos: búsqueda paginada, órdenes, lectura, alta, edición, placa y propietarios
│   ├── vehicle-orders.state.ts ← estado del modal del historial (vehículo, página, carga)
│   ├── vehicle-dialog.state.ts ← estado del modal (abrir, cargar, guardar, elegir propietario)
│   └── vehicle-form.state.ts ← estado local de un formulario en uso (guardado, choque de placa, búsqueda del propietario)
├── models/
│   ├── vehicle.model.ts      ← VehicleSummary, Vehicle, VehicleInput, VehicleOrder, estados de orden y su normalización
│   └── duplicate-plate.error.ts
├── vehicles.routes.ts
└── README.md
```

## Rutas

| Ruta        | Página            | Protección                                                               |
| ----------- | ----------------- | ------------------------------------------------------------------------ |
| `/vehicles` | `VehicleListPage` | `workshopGuard` del shell: cualquier rol con taller, también el mecánico |

El enlace "Vehículos" del encabezado lo ven los tres roles; el botón "Nuevo vehículo" y el "Editar" de cada fila, solo `owner` y `advisor`; "Historial" lo ven los tres. **Registrar, editar y el historial no tienen ruta**: son modales de la lista. La autoridad real es la base de datos (RLS y triggers), no el guard.

## Búsqueda y paginación

`VehiclesService.search(workshopId, texto, página)` llama a la función `search_vehicles` ([detalle](../../../../docs/architecture/data-model/tables/02-customers-vehicles.md)). La función, no la app, decide qué se compara y qué se devuelve: el texto se compara con la **placa y el VIN sin espacios ni guiones y sin distinguir mayúsculas** (`pba 12` encuentra `PBA-1234`), y cada vehículo llega con todo lo que muestra la tabla y su **propietario actual** (o `null`). El texto viaja como parámetro; no se arman filtros `ilike` en el cliente.

- **Paginación de 15 en 15**: cada página se pide al servidor (`TABLE_PAGE_SIZE`, el estándar de toda tabla de la app). La función devuelve además el **total** de coincidencias (`total_count`), con el que `app-pagination` muestra "Mostrando 16–30 de 42" y los números de página. Cambiar de página deja la tabla a la vista, atenuada y con los botones apagados, hasta que llega la nueva.
- **La página en la URL**: lo buscado va en `?q=` y la página en `?page=` (sin añadir entradas al historial), así que se puede recargar, volver o compartir la lista tal como estaba. Una búsqueda nueva vuelve a la página 1; una página que ya no existe (se borraron registros) vuelve a la 1; un `?page=` inválido se trata como 1. Con `withComponentInputBinding`, si la URL no trae el parámetro el router entrega `undefined`.
- **Espera al escribir**: `SearchBox` (componente compartido) emite el texto 300 ms después de la última tecla y solo si cambió.
- **Respuestas desordenadas**: cada petición lleva un número; si llega la respuesta de una búsqueda o página que ya quedó atrás, se descarta.
- **Fallos**: un error al cargar se muestra como error con "Reintentar", nunca como "no hay vehículos".
- **Estados**: cargando (esqueleto), vacío del taller ("Aún no hay vehículos en tu taller"), vacío de la búsqueda ("No se encontraron vehículos para «…»"), error y tabla.

El estado es local a la página (signals): no hay slice de NgRx porque no es estado global.

## La tabla (UC-VEH-03)

La tabla usa `app-table` y tiene un vehículo por fila. En pantallas chicas se desplaza horizontalmente dentro de su tarjeta, sin ensanchar la página. Columnas:

| Columna     | Qué muestra                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Placa       | La placa, en negrita                                                                                                                                                                                          |
| Vehículo    | Marca y modelo                                                                                                                                                                                                |
| Año         |                                                                                                                                                                                                               |
| Color       | "—" si no tiene                                                                                                                                                                                               |
| Transmisión | Manual, Automática, CVT u Otra; "—" si no tiene                                                                                                                                                               |
| VIN         | En letra monoespaciada; "—" si no tiene                                                                                                                                                                       |
| Clave       | Oculta con un ojo para verla (`app-key-display`) o "Sin clave" con un candado abierto. Todos los roles la ven ([D-DS-17](../../../../docs/design/decisions.md)); ocultarla es por comodidad, no por seguridad |
| Propietario | Su nombre, que enlaza a `/customers/:id`; debajo, el celular solo para `owner` y `advisor`. "Sin propietario actual" si no hay                                                                                |
| Notas       | Recortadas con "…" (el texto completo, al pasar el cursor); "—" si no tiene                                                                                                                                   |
| Acciones    | "Historial" (todos los roles) y "Editar" (`owner` y `advisor`)                                                                                                                                                |

El celular lo trae la misma función: sale de `customers`, que solo leen `owner` y `advisor` (RLS); para el mecánico esa unión no encuentra la fila y llega `NULL`, sin una regla de roles en el cliente.

## Historial de órdenes (UC-VEH-05)

"Historial" abre un **modal** (`VehicleOrdersDialog`, estado en `VehicleOrdersState`) con una tabla de las órdenes del vehículo, de la más reciente a la más antigua: número (o "Borrador" mientras no lo tiene), estado en español con su color, problema reportado y fecha. Es una tabla paginada de 15 en 15 como las demás: cada página se pide al servidor (`listOrders(vehicleId, página)`, que cuenta el total), y la paginación queda en el **pie fijo del modal**, a la vista aunque la tabla se desplace.

- Estados del modal: cargando (esqueleto la primera vez; al cambiar de página la tabla se queda atenuada), sin órdenes ("Este vehículo aún no tiene órdenes") y error con "Reintentar" (nunca un historial vacío como si no hubiera órdenes). Se descartan las respuestas de un vehículo o una página que ya quedaron atrás, y lo que llega después de cerrar.
- Las órdenes todavía no enlazan a su detalle (llega con la feature de órdenes).
- **Lo que ve el mecánico lo decide la base de datos**: hoy la política de `work_orders` deja leer todas las órdenes del taller a cualquier miembro, y la regla "abiertas y solo las cerradas propias" ([actores y roles](../../../../docs/domain/actors-and-roles.md)) **no está aplicada**. Se aplicará con la feature de órdenes, que define qué es "propia".

## Registrar y editar (UC-VEH-01 y 04)

Registrar y editar usan **el mismo modal** (`app-modal`) y el mismo formulario, en `VehicleListPage`, y solo para `owner` y `advisor` (el mecánico no ve los botones ni el modal):

- **Registrar**: "Nuevo vehículo" lo abre limpio. Pide, además de los datos del vehículo, el **cliente dueño**.
- **Editar**: el "Editar" de cada fila lo abre titulado "Editar vehículo". La lista no trae color, transmisión ni notas, así que primero se carga el vehículo completo (`getById`, con un esqueleto); si no existe más o falla, muestra "Vehículo no encontrado" o el error con "Reintentar". El propietario se **muestra pero no se cambia** (transferir es otro caso de uso).
- **Al guardar con éxito** el modal se cierra, avisa con un toast y recarga la lista. Si falla, se queda abierto con lo escrito. Editando, si no hay cambios no se llama al servidor y se avisa. Se cierra con "Cancelar", la X o `Esc`; un clic fuera **no** lo cierra.
- **`?nuevo=<id del cliente>`**: abre el modal de registrar con ese cliente ya elegido (es lo que usan "+ Vehículo" del formulario y de la lista de clientes, y del detalle de un cliente) y quita el parámetro de la URL. Si el cliente ya no existe, el modal se abre para elegir otro.

`VehicleForm` es presentacional. Las reglas son las de [UC-VEH-01 y 04](../../../../docs/domain/use-cases/04-vehiculos.md), con utilidades globales de `@shared/utils`:

| Campo         | Validador                                              | Regla                                                                                                           |
| ------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Placa         | `ecuadorPlateValidator` (`ecuador-plate.validator.ts`) | Obligatoria. `PBA-1234`, `PBA-123` o moto `AB-123C`; se corrige al salir del campo (`pba1234` → `PBA-1234`)     |
| Año           | validador propio del formulario                        | Obligatorio, entero de 1900 al año actual + 1                                                                   |
| Marca, modelo | `app-select` con buscador + `Validators.required`      | Obligatorios. Se eligen del catálogo o se escribe uno propio («Usar «texto»»); cambiar la marca borra el modelo |
| Color         | `maxLength(30)`                                        | Opcional                                                                                                        |
| Transmisión   | `app-select`                                           | Opcional: Manual, Automática, CVT u Otra                                                                        |
| VIN           | `vinValidator` (`vin.validator.ts`)                    | Opcional. 17 caracteres, sin `I`, `O` ni `Q`; mensaje por motivo                                                |
| Clave         | `app-checkbox` "Tiene clave" + `app-input` con ojo     | Con clave, la clave es obligatoria; sin clave se vacía y se deshabilita                                         |
| Notas         | `app-textarea` con contador                            | Opcional, hasta 500                                                                                             |

- **El campo de la clave se oculta, no se quita**: con `[required]` el campo registra su propio validador en el formulario, y al quitarlo del DOM ese validador dejaba el formulario inválido. Se deshabilita (un control deshabilitado no se valida) y se oculta con `hidden`.
- **Marca y modelo** (`vehicle-catalog.ts`): desplegables con buscador, con las marcas y modelos de uso común en Ecuador. No es una lista cerrada: la base guarda texto libre y el usuario puede escribir una marca o un modelo que no está («Usar «texto»»). Los modelos que se sugieren dependen de la marca elegida; una marca fuera del catálogo no sugiere modelos. Si el usuario **cambia la marca**, se borra el modelo (era de otra marca); al cargar o editar un vehículo no se toca. Para agregar marcas o modelos, se edita el catálogo.
- **Cliente dueño** (`OwnerPicker`): desplegable con buscador (`app-select` remoto). Al abrirlo trae los primeros 20 clientes del taller con `search_customers` y, al escribir, busca por nombre, celular o cédula; el elegido queda en el desplegable. **No crea clientes**: los features no comparten componentes. Si no está, un enlace ("Registra al cliente en Clientes") abre Clientes en otra pestaña para no perder lo escrito. Sin elegir cliente no se envía ("Elige al cliente dueño del vehículo"). Se descarta la respuesta de una búsqueda que ya quedó atrás.
- **Placa repetida (bloquea)**: la base de datos decide (índice único por taller). Al chocar, `VehiclesService` busca al vehículo que ya la tiene y lanza `DuplicatePlateError`; el formulario lo nombra ("Esa placa ya pertenece a PBA-1234, Chevrolet Spark 2018") y deja de mostrarlo en cuanto la placa cambia. **"Ver vehículo"** cierra el modal y busca esa placa en la lista, donde está todo su detalle.
- **Cliente eliminado mientras se registraba**: `create_vehicle` falla con `customer_not_found`; el formulario avisa, quita al cliente elegido y deja elegir otro, sin perder lo escrito.
- **Si falla el guardado** (red, servidor): el modal se queda abierto y conserva lo escrito. Si el vehículo se eliminó mientras se editaba, el modal pasa a "Vehículo no encontrado".

## Pendiente

- Que cada orden del historial enlace a su detalle (con la feature de órdenes) y aplicar a `work_orders` la regla de lo que ve el mecánico.
- **Autoguardado de borrador** (D-PWA-06): pendiente, como en clientes.
- **Placas extranjeras o temporales**: no se pueden registrar por ahora.

## Dependencias

- `@core/auth` (`AuthFacade`, para el rol) y `@core/workshops` (`WorkshopFacade`, para el taller activo).
- `@core/supabase` (`SupabaseService`) y `@core/errors` desde el servicio.
- `@shared/components`: `Button`, `Card`, `Checkbox`, `Icon`, `Input`, `KeyDisplay`, `Modal`, `SearchBox`, `Select`, `Skeleton`, `Textarea`.
- No importa de otras features.

## Tests

- `vehicles.service.spec.ts`: página pedida (15 filas desde su posición), total, mapeo de filas y del celular, propietario `null`, sin clave, órdenes paginadas y errores mapeados.
- `vehicle-orders.state.spec.ts` y `vehicle-orders-dialog.spec.ts`: abrir, cambiar de página, reintentar, respuestas que llegan tarde, columnas, estados con su color y paginación en el pie.
- `vehicle-list-page.spec.ts`: carga, esqueleto, la tabla y cada columna, búsqueda y respuestas desordenadas, búsqueda y página en la URL, paginación de 15 en 15, errores con reintento, comportamiento por rol, el historial, el modal de registrar y editar y `?nuevo=`.
- `vehicle-form.spec.ts`, `vehicle-dialog.spec.ts` y `owner-picker.spec.ts`: reglas y mensajes de cada campo, la clave, el propietario, el choque de placa y lo que el modal muestra y avisa.
- `vehicle-form.state.spec.ts` y `vehicle-dialog.state.spec.ts`: guardado y sus resultados, búsqueda del propietario con sus carreras, abrir, cargar, guardar, sin cambios y errores.
- `vehicles.routes.spec.ts`: que la feature solo tiene la ruta de la lista.
- `shared/components/key-display/key-display.spec.ts` y `search-box/search-box.spec.ts`: lo que hacen los componentes compartidos.
- La lógica de búsqueda, de alta y de roles de la base de datos se prueba en `supabase/tests/rpcs/search-vehicles.spec.ts`, `create-vehicle.spec.ts` y `supabase/tests/rls/vehicles-integrity.spec.ts`.
