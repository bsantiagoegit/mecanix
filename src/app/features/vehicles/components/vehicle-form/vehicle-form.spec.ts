import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OwnerOption, VehicleInput } from '../../models/vehicle.model';
import { VehicleForm } from './vehicle-form';

const owner: OwnerOption = { id: 'c1', fullName: 'Carlos Cliente', phone: '0991000001' };

const valid = {
  licensePlate: 'pba1234',
  year: '2018',
  make: 'Chevrolet',
  model: 'Spark',
  color: '',
  vin: '',
  transmission: '',
  hasKey: false,
  keyCode: '',
  notes: '',
};

function setup(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(VehicleForm);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  const submitted: VehicleInput[] = [];
  fixture.componentInstance.submitted.subscribe((v) => submitted.push(v));
  return {
    fixture,
    component: fixture.componentInstance,
    element: fixture.nativeElement as HTMLElement,
    submitted,
    submit: () => {
      fixture.componentInstance.onSubmit();
      fixture.detectChanges();
    },
  };
}

describe('VehicleForm', () => {
  describe('fields and rules', () => {
    it('marks plate, year, make and model as required', () => {
      const { fixture, component, submit, submitted } = setup();
      submit();
      expect(submitted).toEqual([]);
      for (const field of ['licensePlate', 'year', 'make', 'model'] as const) {
        expect(component.fieldError(field)).toBe('Este campo es obligatorio');
      }
      for (const field of ['color', 'vin', 'transmission', 'notes'] as const) {
        expect(component.fieldError(field)).toBe('');
      }
      expect(
        fixture.nativeElement.querySelectorAll('label span.text-danger-500').length,
      ).toBeGreaterThan(3);
    });

    it.each([
      ['ABC', 'La placa debe tener 3 letras'],
      ['PBA#1234', 'La placa solo puede tener letras, números y guion'],
    ])('explains why the plate "%s" is not valid', (plate, message) => {
      const { component, submit } = setup();
      component.form.patchValue({ ...valid, licensePlate: plate });
      submit();
      expect(component.fieldError('licensePlate')).toContain(message);
    });

    it.each(['pba1234', 'PBA-123', 'ab123c'])('accepts the plate "%s"', (plate) => {
      const { component, submit } = setup();
      component.form.patchValue({ ...valid, licensePlate: plate });
      submit();
      expect(component.fieldError('licensePlate')).toBe('');
    });

    it.each(['abc', '20x8', '1899', '99999', '2018.5'])('rejects the year "%s"', (year) => {
      const { component, submit } = setup();
      component.form.patchValue({ ...valid, year });
      submit();
      expect(component.fieldError('year')).toContain('El año debe ser un número entre 1900 y');
    });

    it('accepts next year, the last one the database allows, but not the one after', () => {
      const { component, submit } = setup();
      const next = new Date().getFullYear() + 1;
      component.form.patchValue({ ...valid, year: String(next) });
      submit();
      expect(component.fieldError('year')).toBe('');
      component.form.patchValue({ year: String(next + 1) });
      submit();
      expect(component.fieldError('year')).toContain(`entre 1900 y ${next}`);
    });

    it.each([
      ['1HGBH41JXMN10918', 'El VIN debe tener 17 caracteres'],
      ['1HGBH41JXMN10918I', 'El VIN no puede tener las letras I, O ni Q'],
      ['1HGBH41JXMN10918-', 'El VIN solo puede tener letras y números'],
    ])('explains why the VIN "%s" is not valid', (vin, message) => {
      const { component, submit } = setup();
      component.form.patchValue({ ...valid, vin });
      submit();
      expect(component.fieldError('vin')).toBe(message);
    });

    it('limits the lengths of the texts', () => {
      const { component, submit } = setup();
      component.form.patchValue({
        ...valid,
        make: 'x'.repeat(61),
        color: 'x'.repeat(31),
        notes: 'x'.repeat(501),
      });
      submit();
      for (const field of ['make', 'color', 'notes'] as const) {
        expect(component.fieldError(field)).toBe('Es demasiado largo');
      }
    });
  });

  describe('the key', () => {
    it('starts with "Tiene clave" marked and asks for the key', () => {
      const { component, element, submit } = setup();
      expect(component.form.controls.hasKey.value).toBe(true);
      expect(element.textContent).toContain('Clave del vehículo');
      component.form.patchValue({ ...valid, hasKey: true, keyCode: '' });
      submit();
      expect(component.fieldError('keyCode')).toBe('Este campo es obligatorio');
    });

    it('shows the key as a password with an eye', () => {
      const { element } = setup();
      const input = element.querySelector<HTMLInputElement>('input[type="password"]')!;
      expect(input).not.toBeNull();
      expect(element.querySelector('button[aria-label="Mostrar contraseña"]')).not.toBeNull();
    });

    it('hides and clears the key when the vehicle has none, and stops asking for it', () => {
      const { fixture, component, element, submitted, submit } = setup({ ownerEditable: false });
      component.form.patchValue({ ...valid, hasKey: true, keyCode: '4821' });
      component.form.controls.hasKey.setValue(false);
      fixture.detectChanges();

      const keyField = () =>
        element.querySelector<HTMLElement>('input[type="password"]')!.closest('[hidden]');
      expect(keyField()).not.toBeNull();
      expect(component.form.controls.keyCode.value).toBe('');
      expect(component.form.controls.keyCode.disabled).toBe(true);
      submit();
      expect(submitted[0]).toMatchObject({ hasKey: false, keyCode: '' });
    });

    it('asks for the key again when it is marked again', () => {
      const { fixture, component, element } = setup();
      component.form.controls.hasKey.setValue(false);
      fixture.detectChanges();
      component.form.controls.hasKey.setValue(true);
      fixture.detectChanges();
      expect(element.querySelector('input[type="password"]')!.closest('[hidden]')).toBeNull();
      expect(component.form.controls.keyCode.enabled).toBe(true);
      expect(component.form.controls.keyCode.invalid).toBe(true);
    });
  });

  describe('submitting', () => {
    it('emits the data normalized, with the year as a number', () => {
      const { component, submitted, submit } = setup();
      component.form.patchValue({
        ...valid,
        licensePlate: ' pba 1234 ',
        make: ' Chevrolet ',
        vin: '1hgbh41jxmn109186',
        transmission: 'manual',
        hasKey: true,
        keyCode: ' 4821 ',
        notes: ' Rayón ',
      });
      submit();

      expect(submitted).toEqual([
        {
          licensePlate: 'PBA-1234',
          make: 'Chevrolet',
          model: 'Spark',
          year: 2018,
          color: '',
          vin: '1HGBH41JXMN109186',
          transmission: 'manual',
          hasKey: true,
          keyCode: '4821',
          notes: 'Rayón',
        },
      ]);
    });

    it('does not emit an invalid form and touches every field', () => {
      const { component, submitted, submit } = setup();
      component.form.patchValue({ ...valid, year: '' });
      submit();
      expect(submitted).toEqual([]);
      expect(component.form.controls.make.touched).toBe(true);
    });

    it('puts the plate as it will be saved when the user leaves the field', () => {
      const { fixture, component, element } = setup();
      component.form.patchValue({ licensePlate: 'pba1234' });
      element
        .querySelector('input')!
        .closest('div[class]')!
        .parentElement!.dispatchEvent(new Event('focusout', { bubbles: true }));
      component.onPlateFocusOut();
      fixture.detectChanges();
      expect(component.form.controls.licensePlate.value).toBe('PBA-1234');
    });

    it('shows a "Cancelar" button only when asked, and "Guardar" with the label it gets', () => {
      const plain = setup({ submitLabel: 'Registrar vehículo' });
      const texts = (el: HTMLElement) =>
        [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());
      expect(texts(plain.element)).toContain('Registrar vehículo');
      expect(texts(plain.element)).not.toContain('Cancelar');

      TestBed.resetTestingModule();
      const withCancel = setup({ cancellable: true });
      const cancelled = vi.fn();
      withCancel.component.cancelled.subscribe(cancelled);
      [...withCancel.element.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Cancelar'))!
        .click();
      expect(cancelled).toHaveBeenCalledTimes(1);
    });

    it('shows a general error', () => {
      const { element } = setup({ error: 'No se pudo registrar' });
      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'No se pudo registrar',
      );
    });
  });

  describe('initial data', () => {
    const initial: VehicleInput = {
      licensePlate: 'PBA-1234',
      make: 'Kia',
      model: 'Rio',
      year: 2020,
      color: 'Gris',
      vin: '',
      transmission: 'automatic',
      hasKey: true,
      keyCode: '7733',
      notes: 'Nota',
    };

    it('fills the form for editing, with the year as text', () => {
      const { component } = setup({ initial });
      expect(component.form.getRawValue()).toMatchObject({
        licensePlate: 'PBA-1234',
        year: '2020',
        make: 'Kia',
        transmission: 'automatic',
        hasKey: true,
        keyCode: '7733',
        notes: 'Nota',
      });
    });

    it('goes back to an empty form for registering', () => {
      const { fixture, component } = setup({ initial });
      fixture.componentRef.setInput('initial', null);
      fixture.detectChanges();
      expect(component.form.getRawValue()).toMatchObject({
        licensePlate: '',
        year: '',
        hasKey: true,
      });
    });
  });

  describe('make and model', () => {
    const open = (el: HTMLElement, label: string, fixture: { detectChanges(): void }) => {
      const select = [...el.querySelectorAll('app-select')].find((s) =>
        s.textContent?.includes(label),
      )!;
      select.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
      fixture.detectChanges();
      return select;
    };

    it('picks the make from a searchable list', () => {
      const { fixture, component, element } = setup();
      const select = open(element, 'Marca', fixture);
      const input = select.querySelector<HTMLInputElement>('input[type="text"]')!;
      input.value = 'toyo';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      const options = [...select.querySelectorAll<HTMLElement>('[role="option"]')];
      expect(options.map((o) => o.textContent!.trim())).toContain('Toyota');
      options.find((o) => o.textContent!.trim() === 'Toyota')!.click();
      expect(component.form.controls.make.value).toBe('Toyota');
    });

    it('suggests the models of the chosen make', () => {
      const { fixture, component, element } = setup();
      component.form.patchValue({ make: 'Kia' });
      fixture.detectChanges();
      const select = open(element, 'Modelo', fixture);
      const labels = [...select.querySelectorAll<HTMLElement>('[role="option"]')].map((o) =>
        o.textContent!.trim(),
      );
      expect(labels).toContain('Rio');
      expect(labels).not.toContain('Corolla');
    });

    it('lets the user write a make or a model that is not in the list', () => {
      const { fixture, component, element } = setup();
      const select = open(element, 'Marca', fixture);
      const input = select.querySelector<HTMLInputElement>('input[type="text"]')!;
      input.value = 'Marca Rara';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      const custom = [...select.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
        o.textContent!.includes('Usar «Marca Rara»'),
      )!;
      custom.click();
      expect(component.form.controls.make.value).toBe('Marca Rara');
    });

    it('forgets the model when the user changes the make, but not when the form is loaded', () => {
      const { fixture, component, element } = setup({
        initial: { ...(valid as object), year: 2018, hasKey: false } as unknown as VehicleInput,
      });
      expect(component.form.controls.model.value).toBe('Spark');

      const select = open(element, 'Marca', fixture);
      [...select.querySelectorAll<HTMLElement>('[role="option"]')]
        .find((o) => o.textContent!.trim() === 'Kia')!
        .click();
      expect(component.form.controls.make.value).toBe('Kia');
      expect(component.form.controls.model.value).toBe('');
    });
  });

  describe('the owner', () => {
    it('asks for the customer when registering, and does not submit without one', () => {
      const { element, component, submitted, submit } = setup({ ownerEditable: true });
      expect(element.querySelector('app-owner-picker')).not.toBeNull();
      component.form.patchValue({ ...valid, hasKey: false });
      submit();
      expect(submitted).toEqual([]);
      expect(element.textContent).toContain('Elige al cliente dueño del vehículo');
    });

    it('submits once the customer is chosen', () => {
      const { fixture, component, element, submitted, submit } = setup({ ownerEditable: true });
      component.form.patchValue({ ...valid, hasKey: false });
      submit();
      fixture.componentRef.setInput('owner', owner);
      fixture.detectChanges();
      expect(element.textContent).not.toContain('Elige al cliente dueño del vehículo');
      submit();
      expect(submitted).toHaveLength(1);
    });

    it('passes up what the picker does', () => {
      const { fixture, component } = setup({ ownerEditable: true });
      const searched: string[] = [];
      const picked: OwnerOption[] = [];
      component.ownerSearched.subscribe((t) => searched.push(t));
      component.ownerPicked.subscribe((o) => picked.push(o));
      fixture.componentRef.setInput('ownerResults', [owner]);
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      element.querySelector<HTMLButtonElement>('app-owner-picker button[role="combobox"]')!.click();
      fixture.detectChanges();
      expect(searched).toEqual(['']);
      element.querySelector<HTMLElement>('app-owner-picker [role="option"]')!.click();
      expect(picked).toEqual([owner]);
    });

    it('only shows the owner, without a picker, when editing', () => {
      const { element } = setup({
        ownerEditable: false,
        owner: { id: 'c1', firstName: 'Carlos', lastName: 'Cliente' },
      });
      expect(element.querySelector('app-owner-picker')).toBeNull();
      expect(element.textContent).toContain('Propietario');
      expect(element.textContent).toContain('Carlos Cliente');
      expect(element.textContent).toContain('transferencia');
    });

    it('edits without needing an owner at all', () => {
      const { component, submitted, submit } = setup({ ownerEditable: false });
      component.form.patchValue({ ...valid, hasKey: false });
      submit();
      expect(submitted).toHaveLength(1);
    });
  });

  describe('plate conflict', () => {
    const existing = { id: 'v9', licensePlate: 'PBA-1234', make: 'Kia', model: 'Rio', year: 2020 };

    it('names the vehicle that already has the plate and offers to see it', () => {
      const { fixture, component, element } = setup();
      component.form.patchValue({ licensePlate: 'pba1234' });
      fixture.componentRef.setInput('plateConflict', { licensePlate: 'PBA-1234', existing });
      fixture.detectChanges();

      expect(component.plateError()).toBe('Ya existe un vehículo con esta placa');
      const alert = [...element.querySelectorAll('[role="alert"]')].find((e) =>
        e.textContent?.includes('Kia Rio 2020'),
      )!;
      expect(alert.textContent).toContain('PBA-1234');

      const opened: string[] = [];
      component.existingOpened.subscribe((p) => opened.push(p));
      alert.querySelector('button')!.click();
      expect(opened).toEqual(['PBA-1234']);
    });

    it('still warns when the existing vehicle is unknown', () => {
      const { fixture, component, element } = setup();
      component.form.patchValue({ licensePlate: 'PBA-1234' });
      fixture.componentRef.setInput('plateConflict', { licensePlate: 'PBA-1234', existing: null });
      fixture.detectChanges();
      expect(element.textContent).toContain('ya pertenece a otro vehículo del taller');
    });

    it('disappears once the plate is changed', () => {
      const { fixture, component, element } = setup();
      component.form.patchValue({ licensePlate: 'PBA-1234' });
      fixture.componentRef.setInput('plateConflict', { licensePlate: 'PBA-1234', existing });
      fixture.detectChanges();

      component.form.patchValue({ licensePlate: 'PBA-9999' });
      fixture.detectChanges();

      expect(component.plateError()).toBe('');
      expect(element.textContent).not.toContain('Kia Rio 2020');
    });
  });
});
