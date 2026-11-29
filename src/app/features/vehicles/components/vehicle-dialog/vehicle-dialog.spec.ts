import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VehicleDialogView } from '../../services/vehicle-dialog.state';
import { VehicleDialog } from './vehicle-dialog';

function setup(view: VehicleDialogView = 'ready', inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(VehicleDialog);
  fixture.componentRef.setInput('title', 'Editar vehículo');
  fixture.componentRef.setInput('view', view);
  fixture.componentRef.setInput('submitLabel', 'Guardar cambios');
  fixture.componentRef.setInput('open', true);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  const dialog = () => (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
  const button = (text: string) =>
    [...dialog().querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
  return { fixture, component: fixture.componentInstance, dialog, button };
}

describe('VehicleDialog', () => {
  it('shows the title and the form with the submit label', () => {
    const { dialog } = setup();
    expect(dialog().textContent).toContain('Editar vehículo');
    expect(dialog().textContent).toContain('Los campos con * son obligatorios');
    expect(dialog().querySelector('app-vehicle-form')).not.toBeNull();
    expect(dialog().textContent).toContain('Guardar cambios');
  });

  it('shows a skeleton while the vehicle loads', () => {
    const { dialog } = setup('loading');
    expect(dialog().querySelector('[role="status"]')?.textContent).toContain('Cargando vehículo');
    expect(dialog().querySelectorAll('app-skeleton').length).toBeGreaterThan(0);
    expect(dialog().querySelector('app-vehicle-form')).toBeNull();
  });

  it('says when the vehicle is gone and closes with Cerrar', () => {
    const { fixture, component, dialog, button } = setup('not-found');
    expect(dialog().textContent).toContain('Vehículo no encontrado');
    button('Cerrar').click();
    fixture.detectChanges();
    expect(component.open()).toBe(false);
  });

  it('offers to retry when the vehicle could not be loaded', () => {
    const { component, dialog, button } = setup('error');
    const retry = vi.fn();
    component.retry.subscribe(retry);
    expect(dialog().textContent).toContain('No se pudo cargar el vehículo');
    button('Reintentar').click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('closes when the form is cancelled', () => {
    const { fixture, component, button } = setup();
    button('Cancelar').click();
    fixture.detectChanges();
    expect(component.open()).toBe(false);
  });

  it('closes and tells which plate to show when the user follows the plate conflict', () => {
    const { fixture, component, dialog } = setup('ready', {
      initial: {
        licensePlate: 'PBA-1234',
        make: 'Kia',
        model: 'Rio',
        year: 2020,
        color: '',
        vin: '',
        transmission: '',
        hasKey: false,
        keyCode: '',
        notes: '',
      },
      plateConflict: {
        licensePlate: 'PBA-1234',
        existing: { id: 'v9', licensePlate: 'PBA-1234', make: 'Kia', model: 'Rio', year: 2020 },
      },
    });
    const opened: string[] = [];
    component.existingOpened.subscribe((p) => opened.push(p));

    [...dialog().querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Ver vehículo'))!
      .click();
    fixture.detectChanges();

    expect(opened).toEqual(['PBA-1234']);
    expect(component.open()).toBe(false);
  });
});
