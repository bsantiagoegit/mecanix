import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Button } from '@shared/components/button/button';
import { FormActions } from '@shared/components/form-actions/form-actions';
import { Checkbox } from '@shared/components/checkbox/checkbox';
import { Input } from '@shared/components/input/input';
import { Select, SelectOption } from '@shared/components/select/select';
import { Textarea } from '@shared/components/textarea/textarea';
import {
  ecuadorPlateValidator,
  normalizeEcuadorPlate,
} from '@shared/utils/ecuador-plate.validator';
import { trimOnChange } from '@shared/utils/trim-on-change';
import { VIN_LENGTH, vinValidator } from '@shared/utils/vin.validator';
import {
  OwnerOption,
  TRANSMISSION_OPTIONS,
  VehicleInput,
  VehicleMatch,
  VehicleOwner,
  normalizeVehicleInput,
} from '../../models/vehicle.model';
import { MAKE_OPTIONS, modelOptionsFor } from '../../models/vehicle-catalog';
import { OwnerPicker } from '../owner-picker/owner-picker';

/** Choque de la placa escrita con la de otro vehículo (lo informa quien guarda). */
export interface PlateConflict {
  licensePlate: string;
  existing: VehicleMatch | null;
}

/** Mensaje para cada motivo por el que una placa no es válida (ver `checkEcuadorPlate`). */
const PLATE_MESSAGES: Record<string, string> = {
  characters: 'La placa solo puede tener letras, números y guion',
  format: 'La placa debe tener 3 letras y 3 o 4 números (PBA-1234), o ser de moto (AB-123C)',
};

/** Mensaje para cada motivo por el que un VIN no es válido (ver `checkVin`). */
const VIN_MESSAGES: Record<string, string> = {
  characters: 'El VIN solo puede tener letras y números',
  forbidden: 'El VIN no puede tener las letras I, O ni Q',
  length: `El VIN debe tener ${VIN_LENGTH} caracteres`,
};

const MIN_YEAR = 1900;

const EMPTY = {
  licensePlate: '',
  year: '',
  make: '',
  model: '',
  color: '',
  vin: '',
  transmission: '',
  hasKey: true,
  keyCode: '',
  notes: '',
};

/** Opciones de transmisión del selector; la primera deja el dato sin especificar. */
const TRANSMISSIONS: readonly SelectOption[] = [
  { value: '', label: 'Sin especificar' },
  ...TRANSMISSION_OPTIONS,
];

/** El año es un entero de 1900 al año actual + 1. */
function yearValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  if (value === '') return null;
  const year = Number(value);
  const max = new Date().getFullYear() + 1;
  return Number.isInteger(year) && year >= MIN_YEAR && year <= max ? null : { year: max };
}

/**
 * Formulario de vehículo, el mismo para registrar y editar (UC-VEH-01 y 04). Es presentacional:
 * valida y emite los datos; no sabe cómo se guardan ni consulta nada. Al registrar pide también el
 * cliente dueño (con `OwnerPicker`); al editar lo muestra sin poder cambiarlo.
 */
@Component({
  selector: 'app-vehicle-form',
  imports: [
    Button,
    Checkbox,
    Input,
    OwnerPicker,
    ReactiveFormsModule,
    Select,
    Textarea,
    FormActions,
  ],
  templateUrl: './vehicle-form.html',
})
export class VehicleForm {
  private readonly fb = inject(FormBuilder);

  /** Datos a editar; sin ellos el formulario empieza vacío (registrar). */
  readonly initial = input<VehicleInput | null>(null);
  readonly submitLabel = input('Guardar');
  readonly isSubmitting = input(false);
  readonly error = input<string | null>(null);
  readonly plateConflict = input<PlateConflict | null>(null);
  /** Muestra un botón "Cancelar" junto al de guardar (p. ej. dentro de un modal). */
  readonly cancellable = input(false);

  /** Al registrar se elige el propietario; al editar solo se muestra. */
  readonly ownerEditable = input(false);
  readonly owner = input<OwnerOption | VehicleOwner | null>(null);
  readonly ownerResults = input<readonly OwnerOption[]>([]);
  readonly ownerSearching = input(false);
  readonly ownerSearchError = input(false);

  readonly submitted = output<VehicleInput>();
  readonly cancelled = output<void>();
  readonly ownerSearched = output<string>();
  readonly ownerPicked = output<OwnerOption>();
  /** El usuario pidió ver el vehículo que ya tiene esa placa: quien muestra el formulario lo cierra. */
  readonly existingOpened = output<string>();

  readonly transmissions = TRANSMISSIONS;
  readonly makes = MAKE_OPTIONS;

  readonly form = this.fb.group({
    licensePlate: ['', [Validators.required, ecuadorPlateValidator]],
    year: ['', [Validators.required, yearValidator]],
    make: ['', [Validators.required, Validators.maxLength(60)]],
    model: ['', [Validators.required, Validators.maxLength(60)]],
    color: ['', [Validators.maxLength(30)]],
    vin: ['', [vinValidator]],
    transmission: [''],
    hasKey: [true],
    keyCode: ['', [Validators.required, Validators.maxLength(50)]],
    notes: ['', [Validators.maxLength(500)]],
  });

  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Se intentó enviar sin elegir al cliente dueño. */
  readonly ownerMissing = signal(false);

  readonly hasKey = computed(() => !!this.values().hasKey);

  /** Los modelos que se sugieren según la marca elegida (vacío si no está en el catálogo). */
  readonly models = computed(() => modelOptionsFor(String(this.values().make ?? '')));

  /** El nombre del propietario cuando solo se muestra (editando). */
  readonly ownerName = computed(() => {
    const owner = this.owner();
    if (!owner) return null;
    return 'fullName' in owner ? owner.fullName : `${owner.firstName} ${owner.lastName}`;
  });

  /** El propietario como lo entiende el selector (solo al registrar). */
  readonly pickedOwner = computed(() => {
    const owner = this.owner();
    return owner && 'fullName' in owner ? owner : null;
  });

  /** El choque de placa deja de verse en cuanto el usuario la cambia. */
  readonly visibleConflict = computed(() => {
    const conflict = this.plateConflict();
    const current = normalizeEcuadorPlate(String(this.values().licensePlate ?? ''));
    return conflict && conflict.licensePlate === current ? conflict : null;
  });

  constructor() {
    for (const field of ['licensePlate', 'year', 'color', 'vin', 'notes'] as const) {
      trimOnChange(this.form.controls[field]);
    }

    // Cambiar la marca a mano deja sin sentido el modelo anterior (era de otra marca). Solo si el
    // usuario la cambió: al cargar o limpiar el formulario el modelo viene con su marca.
    this.form.controls.make.valueChanges.subscribe(() => {
      if (this.form.controls.make.dirty) this.form.controls.model.setValue('');
    });

    // Sin clave no hay clave que guardar (el campo se vacía y se deshabilita, así no se valida),
    // y con clave hay que pedirla. Se oculta en lugar de quitarse del DOM: al quitarlo, el
    // validador `required` del campo dejaría su estado desactualizado.
    this.form.controls.hasKey.valueChanges.subscribe((hasKey) => {
      const keyCode = this.form.controls.keyCode;
      if (hasKey) {
        keyCode.enable();
      } else {
        keyCode.setValue('');
        keyCode.disable();
      }
    });

    effect(() => {
      const initial = this.initial();
      untracked(() => {
        this.ownerMissing.set(false);
        this.form.reset(
          initial
            ? {
                licensePlate: initial.licensePlate,
                year: String(initial.year),
                make: initial.make,
                model: initial.model,
                color: initial.color,
                vin: initial.vin,
                transmission: initial.transmission,
                hasKey: initial.hasKey,
                keyCode: initial.keyCode,
                notes: initial.notes,
              }
            : EMPTY,
        );
      });
    });

    // Elegido el propietario, el aviso de que faltaba deja de tener sentido.
    effect(() => {
      if (this.owner()) untracked(() => this.ownerMissing.set(false));
    });
  }

  /** Al salir de la placa se deja como se guarda: mayúsculas y con guion (`pba1234` → `PBA-1234`). */
  onPlateFocusOut(): void {
    const control = this.form.controls.licensePlate;
    const normalized = normalizeEcuadorPlate(control.value ?? '');
    if (normalized !== control.value) control.setValue(normalized);
  }

  onSubmit(): void {
    const missingOwner = this.ownerEditable() && !this.owner();
    this.ownerMissing.set(missingOwner);
    if (this.form.invalid || missingOwner) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit(
      normalizeVehicleInput({
        licensePlate: v.licensePlate ?? '',
        make: v.make ?? '',
        model: v.model ?? '',
        year: Number(v.year),
        color: v.color ?? '',
        vin: v.vin ?? '',
        transmission: (v.transmission ?? '') as VehicleInput['transmission'],
        hasKey: !!v.hasKey,
        keyCode: v.keyCode ?? '',
        notes: v.notes ?? '',
      }),
    );
  }

  fieldError(field: keyof typeof EMPTY): string {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) return '';
    if (control.errors['required']) return 'Este campo es obligatorio';
    if (control.errors['maxlength']) return 'Es demasiado largo';
    if (control.errors['ecuadorPlate']) return PLATE_MESSAGES[control.errors['ecuadorPlate']];
    if (control.errors['vin']) return VIN_MESSAGES[control.errors['vin']];
    if (control.errors['year']) {
      return `El año debe ser un número entre ${MIN_YEAR} y ${control.errors['year']}`;
    }
    return '';
  }

  /** Mensaje de la placa: el choque con otro vehículo bloquea igual que un error de formato. */
  plateError(): string {
    return this.visibleConflict()
      ? 'Ya existe un vehículo con esta placa'
      : this.fieldError('licensePlate');
  }
}
