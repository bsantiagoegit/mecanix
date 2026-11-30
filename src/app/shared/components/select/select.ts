import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  forwardRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { cn } from '../../utils/cn';
import { Icon } from '../icon/icon';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface PanelPosition {
  top: number | null;
  bottom: number | null;
  left: number;
  /** Ancho del botón. */
  width: number;
  /** El panel mide exactamente `width` (campos de formulario); si no, `width` es el mínimo. */
  fixedWidth: boolean;
  maxHeight: number;
}

let nextId = 0;

/** Compara sin mayúsculas ni tildes ("Mazda" encuentra "mazda"; "Kia" no distingue "Kía"). */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
const PANEL_MAX_HEIGHT = 240;
const PANEL_GAP = 4;
const VIEWPORT_MARGIN = 8;
const TYPEAHEAD_RESET_MS = 600;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Desplegable propio (patrón ARIA "select-only combobox"): se ve igual en todos los sistemas
 * operativos porque el panel lo dibuja la app, no el navegador. Funciona con formularios reactivos
 * (`formControlName`) y también suelto, con `[value]` y `(valueChange)`.
 *
 * Teclado: Enter, Espacio y flechas abren; flechas, Inicio y Fin mueven; Enter o Espacio eligen;
 * Esc y Tab cierran; escribir una letra salta a la opción que empieza así.
 */
@Component({
  selector: 'app-select',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Select), multi: true }],
  host: {
    // `min-w-0`: dentro de una cuadrícula o un flex no debe ensancharse por el texto del botón.
    class: 'block min-w-0',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(window:resize)': 'close()',
  },
  imports: [Icon],
  templateUrl: './select.html',
})
export class Select implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly selectId = `select-${nextId++}`;
  readonly listboxId = `${this.selectId}-listbox`;

  readonly options = input<readonly SelectOption[]>([]);
  readonly label = input('');
  readonly placeholder = input('Selecciona una opción');
  readonly hint = input('');
  readonly error = input('');
  readonly required = input(false);
  readonly disabled = input(false);
  /** Nombre accesible cuando no hay `label` visible (p. ej. un desplegable dentro de una fila). */
  readonly ariaLabel = input<string | null>(null);
  readonly size = input<'sm' | 'md'>('md');

  /** Muestra un buscador dentro del panel que filtra las opciones por lo que se escribe. */
  readonly searchable = input(false);
  /** Las opciones las filtra quien usa el componente (p. ej. con una consulta): no se filtra aquí. */
  readonly remote = input(false);
  /** Deja usar un texto que no está en la lista ("Usar «texto»"); el valor es ese texto. */
  readonly allowCustom = input(false);
  /** Hay una búsqueda remota en curso. */
  readonly searching = input(false);
  readonly searchPlaceholder = input('Buscar…');
  readonly emptyText = input('Sin resultados');
  /** Texto del valor elegido cuando no está entre las opciones actuales (resultado de otra búsqueda). */
  readonly selectedLabel = input<string | null>(null);

  /** Lo escrito en el buscador (con espera), para quien filtra las opciones; también al abrir (vacío). */
  readonly searched = output<string>();

  readonly value = model<string | null>(null);

  readonly isOpen = signal(false);
  readonly activeIndex = signal(-1);
  readonly position = signal<PanelPosition | null>(null);
  private readonly formDisabled = signal(false);

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};
  private typeahead = '';
  private typeaheadTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  readonly query = signal('');
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  /** Las opciones que se ven: filtradas por lo escrito y, si se permite, con el texto propio. */
  readonly visibleOptions = computed<readonly SelectOption[]>(() => {
    const all = this.options();
    const text = this.query().trim();
    if (!this.searchable() || !text) return all;
    const found = this.remote() ? all : all.filter((o) => fold(o.label).includes(fold(text)));
    const exact = all.some((o) => fold(o.label) === fold(text));
    return this.allowCustom() && !exact
      ? [...found, { value: text, label: `Usar «${text}»` }]
      : found;
  });

  readonly selected = computed<SelectOption | null>(() => {
    const value = this.value();
    const found = this.options().find((o) => o.value === value);
    if (found) return found;
    if (!value) return null;
    if (this.selectedLabel()) return { value, label: this.selectedLabel()! };
    return this.allowCustom() ? { value, label: value } : null;
  });

  readonly triggerClasses = computed(() =>
    cn(
      'flex w-full items-center justify-between gap-2 rounded-md border bg-surface text-left text-fg transition-colors',
      'focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed',
      this.size() === 'sm' ? 'h-9 px-2 text-sm' : 'h-11 px-3 text-base',
      this.error()
        ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-500/20'
        : 'border-border focus:border-primary-500 focus:ring-primary-500/20',
    ),
  );

  focusTrigger(): void {
    this.trigger()?.nativeElement.focus();
  }

  optionClasses(option: SelectOption, index: number): string {
    return cn(
      'flex items-center gap-2 px-3 py-2 text-sm',
      index === this.activeIndex() && 'bg-neutral-100 dark:bg-neutral-800',
      option.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
    );
  }

  optionId(index: number): string {
    return `${this.selectId}-option-${index}`;
  }

  // ---- ControlValueAccessor ----
  writeValue(value: string | null): void {
    this.value.set(value ?? null);
  }
  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
    if (isDisabled) this.close();
  }

  // ---- Abrir y cerrar ----
  toggle(): void {
    if (this.isOpen()) this.close();
    else this.open();
  }

  open(): void {
    if (this.isDisabled() || this.isOpen()) return;
    this.query.set('');
    const options = this.visibleOptions();
    const selectedIndex = options.findIndex((o) => o.value === this.value() && !o.disabled);
    this.position.set(this.computePosition());
    this.activeIndex.set(selectedIndex >= 0 ? selectedIndex : this.nextEnabled(-1, 1));
    this.isOpen.set(true);
    document.addEventListener('scroll', this.onAnyScroll, true);
    if (this.searchable() && this.remote()) this.searched.emit('');
    // El panel existe tras el siguiente pintado: recién entonces se puede enfocar el buscador.
    afterNextRender(
      () => {
        // Capa superior del navegador: un ancestro con `backdrop-filter` o `transform` (el modal
        // de vidrio, el menú) haría que `fixed` midiera desde él y no desde la pantalla.
        this.panel()?.nativeElement.showPopover?.();
        this.searchInput()?.nativeElement.focus();
        this.scrollActiveIntoView();
      },
      { injector: this.injector },
    );
  }

  close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    document.removeEventListener('scroll', this.onAnyScroll, true);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.activeIndex.set(-1);
    this.onTouched();
  }

  private choose(index: number): void {
    const option = this.visibleOptions()[index];
    if (!option || option.disabled) return;
    this.close();
    this.trigger()?.nativeElement.focus();
    if (option.value === this.value()) return;
    this.value.set(option.value);
    this.onChange(option.value);
  }

  onOptionClick(index: number): void {
    this.choose(index);
  }

  onOptionHover(index: number): void {
    if (!this.visibleOptions()[index]?.disabled) this.activeIndex.set(index);
  }

  // ---- Teclado ----
  onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled()) return;
    const open = this.isOpen();

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!open) {
          this.open();
          return;
        }
        this.move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      case 'Home':
      case 'End': {
        if (!open) return;
        event.preventDefault();
        this.activeIndex.set(
          event.key === 'Home'
            ? this.nextEnabled(-1, 1)
            : this.nextEnabled(this.visibleOptions().length, -1),
        );
        this.scrollActiveIntoView();
        return;
      }
      case 'Enter':
      case ' ': {
        // En el buscador el espacio es un carácter más.
        if (event.key === ' ' && (this.typeahead || this.searchable())) break;
        event.preventDefault();
        if (open) this.choose(this.activeIndex());
        else this.open();
        return;
      }
      case 'Escape': {
        if (!open) return;
        // Dentro de un modal, Esc cierra solo el desplegable, no el modal.
        event.preventDefault();
        event.stopPropagation();
        this.close();
        this.trigger()?.nativeElement.focus();
        return;
      }
      case 'Tab': {
        this.close();
        return;
      }
    }

    if (
      !this.searchable() &&
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      this.onTypeahead(event.key);
    }
  }

  private move(step: 1 | -1): void {
    const next = this.nextEnabled(this.activeIndex(), step);
    if (next >= 0) this.activeIndex.set(next);
    this.scrollActiveIntoView();
  }

  /** Siguiente opción habilitada a partir de `from` en la dirección `step`; -1 si no hay. */
  private nextEnabled(from: number, step: 1 | -1): number {
    const options = this.visibleOptions();
    for (let i = from + step; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled) return i;
    }
    return from >= 0 && from < options.length ? from : -1;
  }

  /** Lo escrito en el buscador: filtra y, si las opciones son remotas, avisa con espera. */
  onSearchInput(text: string): void {
    this.query.set(text);
    this.activeIndex.set(this.nextEnabled(-1, 1));
    if (this.remote()) {
      if (this.searchTimer) clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => this.searched.emit(text.trim()), SEARCH_DEBOUNCE_MS);
    }
  }

  private onTypeahead(char: string): void {
    this.typeahead += char.toLowerCase();
    if (this.typeaheadTimer) clearTimeout(this.typeaheadTimer);
    this.typeaheadTimer = setTimeout(() => (this.typeahead = ''), TYPEAHEAD_RESET_MS);

    const options = this.visibleOptions();
    const start = Math.max(this.activeIndex(), 0);
    const ordered = [...options.keys()].map((i) => (i + start) % options.length);
    // Una letra repetida recorre las opciones que empiezan igual: se busca desde la siguiente.
    const candidates = this.typeahead.length === 1 ? [...ordered.slice(1), ordered[0]] : ordered;
    const found = candidates.find(
      (i) => !options[i]?.disabled && options[i].label.toLowerCase().startsWith(this.typeahead),
    );
    if (found === undefined) return;

    if (this.isOpen()) {
      this.activeIndex.set(found);
      this.scrollActiveIntoView();
    } else {
      this.choose(found);
    }
  }

  // ---- Fuera del desplegable ----
  onDocumentPointerDown(event: Event): void {
    if (this.isOpen() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  /** Cualquier scroll (la página o el cuerpo de un modal) cierra el panel, salvo el del propio panel. */
  private readonly onAnyScroll = (event: Event): void => {
    if (this.isOpen() && !this.panel()?.nativeElement.contains(event.target as Node)) this.close();
  };

  // ---- Posición ----
  /**
   * El panel es un popover (capa superior, `fixed`) para que no lo recorte un contenedor con
   * scroll (p. ej. el cuerpo de un modal) ni lo desplace un ancestro con `backdrop-filter`. Se abre hacia abajo y, si no cabe, hacia arriba.
   */
  private computePosition(): PanelPosition {
    const rect = this.trigger()!.nativeElement.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - PANEL_GAP - VIEWPORT_MARGIN;
    const above = rect.top - PANEL_GAP - VIEWPORT_MARGIN;
    const up = below < PANEL_MAX_HEIGHT && above > below;
    const room = up ? above : below;
    return {
      top: up ? null : rect.bottom + PANEL_GAP,
      bottom: up ? window.innerHeight - rect.top + PANEL_GAP : null,
      // Que el panel no se salga de la pantalla por la derecha (el botón es más angosto que ella).
      left: Math.max(
        VIEWPORT_MARGIN,
        Math.min(rect.left, window.innerWidth - rect.width - VIEWPORT_MARGIN),
      ),
      width: rect.width,
      // Un campo de formulario abre un panel del mismo ancho que él, y los textos largos pasan
      // a la línea siguiente; un desplegable chico (en una fila o una barra) puede ensancharse.
      fixedWidth: this.size() === 'md',
      maxHeight: Math.max(96, Math.min(PANEL_MAX_HEIGHT + (this.searchable() ? 52 : 0), room)),
    };
  }

  /**
   * Deja visible la opción activa moviendo **solo el scroll de la lista**. No se usa
   * `scrollIntoView`: además de la lista desplaza a los ancestros (el cuerpo de un modal), y ese
   * scroll cerraría el desplegable recién abierto (ver `onAnyScroll`).
   */
  private scrollActiveIntoView(): void {
    const index = this.activeIndex();
    if (index < 0) return;
    const panel = this.panel()?.nativeElement;
    const list = panel?.querySelector<HTMLElement>('[role="listbox"]');
    const option = panel?.querySelector<HTMLElement>(`#${this.optionId(index)}`);
    if (!list || !option) return;

    const top = option.offsetTop - list.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }
}
