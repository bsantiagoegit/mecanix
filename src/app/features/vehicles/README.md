# Feature `vehicles`

Los vehículos que llegan al taller. Un vehículo es independiente del cliente: su dueño se guarda aparte y puede cambiar ([RT-15](../../../../docs/domain/business-rules.md)), pero siempre pertenece a un taller. Por ahora están la **lista con búsqueda** y el **registro y la edición**; el detalle (con propietario, clave e historial de órdenes) llega en la siguiente rama.

## Casos de uso

Definidos en [`docs/domain/use-cases/04-vehiculos.md`](../../../../docs/domain/use-cases/04-vehiculos.md).

| ID        | Caso de uso                                      | Prioridad | Estado                                                |
| --------- | ------------------------------------------------ | --------- | ----------------------------------------------------- |
| UC-VEH-01 | Registrar vehículo                               | MVP       | **Implementado** (modal de `vehicle-list-page`)       |
| UC-VEH-02 | Buscar vehículo por placa o VIN                  | MVP       | **Implementado** (`vehicle-list-page`)                |
| UC-VEH-03 | Ver detalle de vehículo                          | MVP       | Pendiente                                             |
| UC-VEH-04 | Editar vehículo                                  | MVP       | **Implementado** (mismo modal de `vehicle-list-page`) |
| UC-VEH-05 | Ver historial completo de órdenes de un vehículo | MVP       | Pendiente                                             |
| UC-VEH-06 | Registrar transferencia de propiedad             | Fase 2    | No iniciado                                           |
| UC-VEH-07 | Eliminar vehículo (soft delete)                  | Fase 2    | No iniciado (la base de datos ya limita al `owner`)   |

## Estructura

```
features/vehicles/
├── components/
│   ├── owner-picker/         ← elegir al cliente dueño entre los existentes, presentacional
│   ├── vehicle-card/         ← una fila de la lista: placa, marca, modelo, año, propietario y clave
│   ├── vehicle-dialog/       ← el modal de registrar y editar, presentacional
│   └── vehicle-form/         ← formulario de vehículo (registrar y editar), presentacional
├── pages/
│   └── vehicle-list-page/    ← lista, búsqueda, paginación; abre el modal de registrar y editar
├── services/
│   ├── vehicles.service.ts   ← acceso a datos: búsqueda, lectura, alta, edición, placa y propietarios
│   ├── vehicle-dialog.state.ts ← estado del modal (abrir, cargar, guardar, elegir propietario)
│   └── vehicle-form.state.ts ← estado local de un formulario en uso (guardado, choque de placa, búsqueda del propietario)
├── models/
│   ├── vehicle.model.ts      ← VehicleSummary, Vehicle, VehicleInput, OwnerOption y su normalización
│   └── duplicate-plate.error.ts
├── vehicles.routes.ts
└── README.md
```

## Rutas

| Ruta        | Página            | Protección                                                               |
| ----------- | ----------------- | ------------------------------------------------------------------------ |
| `/vehicles` | `VehicleListPage` | `workshopGuard` del shell: cualquier rol con taller, también el mecánico |

El enlace "Vehículos" del encabezado lo ven los tres roles; el botón "Nuevo vehículo" y el "Editar" de cada fila, solo `owner` y `advisor`. **Registrar y editar no tienen ruta**: son un modal de la lista. La autoridad real es la base de datos (RLS y triggers), no el guard.

## Búsqueda y paginación

`VehiclesService.search(workshopId, texto, offset)` llama a la función `search_vehicles` ([detalle](../../../../docs/architecture/data-model/tables/02-customers-vehicles.md)). La función, no la app, decide qué se compara y qué se devuelve: el texto se compara con la **placa y el VIN sin espacios ni guiones y sin distinguir mayúsculas** (`pba 12` encuentra `PBA-1234`), y cada vehículo llega con su **propietario actual** (o `null`). El texto viaja como parámetro; no se arman filtros `ilike` en el cliente.

- **Paginación**: 20 por página. El servicio pide una fila de más para saber si hay otra página (`hasMore`) sin hacer un conteo; "Cargar más" pide desde el `offset` de lo ya cargado y agrega.
- **Espera al escribir**: `SearchBox` (componente compartido) emite el texto 300 ms después de la última tecla y solo si cambió.
- **Búsqueda en la URL**: lo buscado se guarda en `?q=` (sin añadir entradas al historial del navegador), así que se puede volver o compartir la lista tal como estaba. Con `withComponentInputBinding`, si la URL no trae `?q=` el router entrega `undefined`: la página lo trata como "sin búsqueda".
- **Respuestas desordenadas**: cada búsqueda lleva un número de petición; si llega la respuesta de una que ya quedó atrás (o de un "cargar más" anterior), se descarta.
- **Fallos**: un error al cargar se muestra como error con "Reintentar", nunca como "no hay vehículos". Si falla "cargar más" se conserva lo ya cargado y se ofrece reintentar.
- **Estados**: cargando (esqueleto de filas), vacío del taller ("Aún no hay vehículos en tu taller"), vacío de la búsqueda ("No se encontraron vehículos para «…»"), error y lista.

El estado es local a la página (signals): no hay slice de NgRx porque no es estado global.

## La fila

`VehicleCard` muestra la placa, "marca modelo · año", el VIN si lo tiene, el propietario actual ("Sin propietario actual" si no hay) y, **junto a la placa** (es lo primero que se busca al recibir el vehículo), la **clave**: oculta con un ojo para verla (`app-key-display`, compartido) o "Sin clave" con un candado abierto. Todos los roles ven la clave ([D-DS-17](../../../../docs/design/decisions.md)); el ocultarla es por comodidad, no por seguridad. El mecánico ve el nombre del propietario porque la base de datos se lo da por `customers_public`, sin datos de contacto.

## Registrar y editar (UC-VEH-01 y 04)

Registrar y editar usan **el mismo modal** (`app-modal`) y el mismo formulario, en `VehicleListPage`, y solo para `owner` y `advisor` (el mecánico no ve los botones ni el modal):

- **Registrar**: "Nuevo vehículo" lo abre limpio. Pide, además de los datos del vehículo, el **cliente dueño**.
- **Editar**: el "Editar" de cada fila lo abre titulado "Editar vehículo". La lista no trae color, transmisión ni notas, así que primero se carga el vehículo completo (`getById`, con un esqueleto); si no existe más o falla, muestra "Vehículo no encontrado" o el error con "Reintentar". El propietario se **muestra pero no se cambia** (transferir es otro caso de uso).
- **Al guardar con éxito** el modal se cierra, avisa con un toast y recarga la lista. Si falla, se queda abierto con lo escrito. Editando, si no hay cambios no se llama al servidor y se avisa. Se cierra con "Cancelar", la X o `Esc`; un clic fuera **no** lo cierra.
- **`?nuevo=<id del cliente>`**: abre el modal de registrar con ese cliente ya elegido (es lo que usará "Registrar vehículo" en el detalle del cliente) y quita el parámetro de la URL. Si el cliente ya no existe, el modal se abre para elegir otro.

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
- **Placa repetida (bloquea)**: la base de datos decide (índice único por taller). Al chocar, `VehiclesService` busca al vehículo que ya la tiene y lanza `DuplicatePlateError`; el formulario lo nombra ("Esa placa ya pertenece a PBA-1234, Chevrolet Spark 2018") y deja de mostrarlo en cuanto la placa cambia. **"Ver vehículo"** cierra el modal y busca esa placa en la lista (cuando exista el detalle, irá a él).
- **Cliente eliminado mientras se registraba**: `create_vehicle` falla con `customer_not_found`; el formulario avisa, quita al cliente elegido y deja elegir otro, sin perder lo escrito.
- **Si falla el guardado** (red, servidor): el modal se queda abierto y conserva lo escrito. Si el vehículo se eliminó mientras se editaba, el modal pasa a "Vehículo no encontrado".

## Pendiente de las siguientes ramas

- Que cada fila enlace al detalle del vehículo, y el detalle con su propietario, la clave, el historial de órdenes y enlaces desde el cliente.
- "Registrar vehículo" desde el detalle del cliente (que enlazará a `/vehicles?nuevo=<id>`) y desde el estado vacío de sus vehículos.
- **Autoguardado de borrador** (D-PWA-06): pendiente, como en clientes.
- **Placas extranjeras o temporales**: no se pueden registrar por ahora.

## Dependencias

- `@core/auth` (`AuthFacade`, para el rol) y `@core/workshops` (`WorkshopFacade`, para el taller activo).
- `@core/supabase` (`SupabaseService`) y `@core/errors` desde el servicio.
- `@shared/components`: `Button`, `Card`, `Checkbox`, `Icon`, `Input`, `KeyDisplay`, `Modal`, `SearchBox`, `Select`, `Skeleton`, `Textarea`.
- No importa de otras features.

## Tests

- `vehicles.service.spec.ts`: parámetros de la función, página extra para `hasMore`, mapeo de filas, propietario `null`, sin clave y error mapeado.
- `vehicle-card.spec.ts`: placa, marca, modelo y año, propietario, clave oculta o "Sin clave", VIN.
- `vehicle-list-page.spec.ts`: carga, esqueleto, búsqueda y respuestas desordenadas, búsqueda en la URL, paginación, errores con reintento, comportamiento por rol, el modal de registrar y editar y `?nuevo=`.
- `vehicle-form.spec.ts`, `vehicle-dialog.spec.ts` y `owner-picker.spec.ts`: reglas y mensajes de cada campo, la clave, el propietario, el choque de placa y lo que el modal muestra y avisa.
- `vehicle-form.state.spec.ts` y `vehicle-dialog.state.spec.ts`: guardado y sus resultados, búsqueda del propietario con sus carreras, abrir, cargar, guardar, sin cambios y errores.
- `vehicles.routes.spec.ts`: que la feature solo tiene la ruta de la lista.
- `shared/components/key-display/key-display.spec.ts` y `search-box/search-box.spec.ts`: lo que hacen los componentes compartidos.
- La lógica de búsqueda, de alta y de roles de la base de datos se prueba en `supabase/tests/rpcs/search-vehicles.spec.ts`, `create-vehicle.spec.ts` y `supabase/tests/rls/vehicles-integrity.spec.ts`.
