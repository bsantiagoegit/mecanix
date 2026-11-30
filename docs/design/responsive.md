# Responsive Design

**Sistema de Gestión para Taller Mecánico Automotriz — SaaS Multi-Tenant**

- **Versión:** 1.0
- **Fecha:** Octubre 2026

---

## Propósito

Definir la estrategia responsive de la aplicación. Mobile-first con 3 breakpoints.

---

## Breakpoints

| Breakpoint | Min width | Dispositivo típico                |
| ---------- | --------- | --------------------------------- |
| (default)  | 0         | Móvil vertical                    |
| `sm:`      | 640px     | Móvil horizontal / tablet pequeña |
| `md:`      | 768px     | Tablet                            |
| `lg:`      | 1024px    | Desktop                           |

**Nota**: no hay `xl:` ni `2xl:`. La app no necesita más.

---

## Mobile-first

**Regla**: escribir los estilos móviles primero, luego agregar `sm:`, `md:`, `lg:` cuando haga falta.

**Ejemplo**:

```html
<!-- Mobile: 1 columna. Tablet: 2 columnas. Desktop: 3 columnas. -->
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">...</div>
```

**Razón**: la app se usa principalmente en móvil. Optimizar para móvil primero garantiza que se vea bien ahí.

---

## Layouts típicos

### Layout de página

**Mobile**: contenido full-width con padding.

```html
<main class="p-page md:p-page-md">
  <!-- contenido -->
</main>
```

**Desktop**: contenido centrado con max-width.

```html
<main class="p-page md:p-page-md max-w-4xl mx-auto">
  <!-- contenido -->
</main>
```

### Navegación

Un **menú lateral** (`Shell`, `src/app/layout/`) con las secciones de la app, cada una con su icono de Lucide (`app-icon`) y un enlace que se resalta cuando es la página actual (`routerLinkActive` + `aria-current="page"`).

**Tablet y desktop (`md`, 768 px, en adelante)**: el menú está siempre visible a la izquierda (`w-64`) y el contenido se desplaza a su derecha.

**Mobile (menos de 768 px)**: una barra superior con el botón de menú y el nombre del taller; el menú es un **panel deslizable** desde la izquierda con un fondo oscuro detrás. Se cierra con su botón "X", con `Esc`, tocando el fondo o al elegir una sección. Cerrado, no es alcanzable con el teclado (`invisible`).

```html
<header class="md:hidden sticky top-0">…<button aria-label="Abrir el menú">…</button></header>
<aside class="fixed inset-y-0 left-0 w-64 md:translate-x-0 -translate-x-full">
  <nav aria-label="Principal">…</nav>
</aside>
```

**Decisión**: se prefirió un menú lateral también en mobile (en lugar de una barra inferior) porque cinco secciones con texto no caben en una fila sin apretarse. Las secciones que solo ve el dueño (Equipo, Configuración) se ocultan a los demás roles.

### Listado

**Mobile**: cards apiladas verticalmente.

```html
<div class="space-y-3">
  @for (item of items(); track item.id) {
  <app-card>...</app-card>
  }
</div>
```

**Desktop**: grid de cards.

```html
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  @for (item of items(); track item.id) {
  <app-card>...</app-card>
  }
</div>
```

### Formulario

**Mobile**: campos full-width, apilados.

```html
<form class="space-y-4">
  <app-input label="Nombre" />
  <app-input label="Apellido" />
  <app-button type="submit" [fullWidth]="true">Guardar</app-button>
</form>
```

**Desktop**: campos en grid de 2 columnas, botón alineado a la derecha.

```html
<form class="grid grid-cols-1 md:grid-cols-2 gap-4">
  <app-input label="Nombre" />
  <app-input label="Apellido" />
  <div class="md:col-span-2 flex justify-end">
    <app-button type="submit">Guardar</app-button>
  </div>
</form>
```

---

## Touch targets

**Regla**: todo elemento interactivo debe tener mínimo **44x44 px** en móvil.

**Aplicación**:

- Botones: `min-h-11` (44px) en móvil.
- Inputs: `h-11` (44px).
- Iconos clickeables: envolver en área de 44px.

**Ejemplo**:

```html
<button class="min-h-11 min-w-11 p-2">
  <app-icon name="x" [size]="20" />
</button>
```

---

## Safe areas (notch)

**Regla**: usar `env(safe-area-inset-*)` para respetar notch y home indicator en iPhone.

**Utilidades**:

```css
@layer utilities {
  .pt-safe {
    padding-top: env(safe-area-inset-top);
  }
  .pb-safe {
    padding-bottom: env(safe-area-inset-bottom);
  }
}
```

**Uso**:

```html
<nav class="fixed bottom-0 pb-safe">...</nav>
```

---

## Tipografía responsive

**Regla**: ajustar el tamaño de títulos en móvil vs desktop.

| Contexto          | Mobile      | Desktop        |
| ----------------- | ----------- | -------------- |
| Título de página  | `text-xl`   | `md:text-2xl`  |
| Título de sección | `text-lg`   | `md:text-xl`   |
| Texto principal   | `text-base` | `md:text-base` |

**Ejemplo**:

```html
<h1 class="text-xl md:text-2xl font-bold">Órdenes de trabajo</h1>
```

---

## Imágenes responsive

**Regla**: usar `loading="lazy"` y `decoding="async"` en todas las imágenes.

```html
<img [src]="photoUrl()" loading="lazy" decoding="async" class="w-full h-auto rounded-md" />
```

**Razón**: mejora performance en móvil.

---

## Orientación

**Regla**: la app se usa en **portrait** (vertical). No se optimiza para landscape.

**Razón**: el manifest define `orientation: portrait`. Los formularios y listados están diseñados para vertical.

**Excepción**: la galería de fotos puede verse mejor en landscape, pero no se optimiza.

---

## Referencias

- [README de design](./README.md)
- [Decisiones transversales](./decisions.md)
- [Tailwind responsive](https://tailwindcss.com/docs/responsive-design)

---

_Responsive Design v1.0_
