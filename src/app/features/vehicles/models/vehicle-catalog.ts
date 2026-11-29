import { SelectOption } from '@shared/components/select/select';

/**
 * Marcas y modelos de uso común en Ecuador, para sugerir al registrar un vehículo. No es una lista
 * cerrada: la base guarda texto libre y el formulario deja escribir una marca o un modelo que no
 * está aquí (se completa a mano cuando haga falta).
 */
export const VEHICLE_CATALOG: Readonly<Record<string, readonly string[]>> = {
  Audi: ['A3', 'A4', 'Q3', 'Q5'],
  BMW: ['Serie 1', 'Serie 3', 'X1', 'X3', 'X5'],
  BYD: ['Dolphin', 'Song Plus', 'Tang', 'Yuan Plus'],
  Changan: ['CS15', 'CS35', 'Hunter', 'Alsvin'],
  Chery: ['Arrizo 5', 'Tiggo 2', 'Tiggo 4', 'Tiggo 7', 'Tiggo 8'],
  Chevrolet: [
    'Aveo',
    'Captiva',
    'D-Max',
    'Grand Vitara',
    'Joy',
    'N300',
    'Onix',
    'Sail',
    'Spark',
    'Tracker',
    'Traverse',
    'Trailblazer',
    'Vitara',
  ],
  Citroën: ['C3', 'C4', 'Berlingo'],
  Dongfeng: ['Rich', 'Glory 500', 'Glory 580'],
  Ford: ['Escape', 'EcoSport', 'Explorer', 'F-150', 'Fiesta', 'Ranger', 'Territory'],
  'Great Wall': ['Haval H6', 'Poer', 'Wingle 5', 'Wingle 7'],
  Honda: ['Accord', 'City', 'Civic', 'CR-V', 'Fit', 'HR-V'],
  Hyundai: ['Accent', 'Creta', 'Elantra', 'Grand i10', 'Santa Fe', 'Tucson', 'H1'],
  JAC: ['J4', 'JS2', 'JS4', 'T8'],
  Jeep: ['Cherokee', 'Compass', 'Renegade', 'Wrangler'],
  Kia: ['Cerato', 'Carens', 'Rio', 'Picanto', 'Seltos', 'Sorento', 'Soul', 'Sportage'],
  'Land Rover': ['Defender', 'Discovery', 'Range Rover Evoque'],
  Mazda: ['2', '3', '6', 'BT-50', 'CX-3', 'CX-30', 'CX-5', 'CX-9'],
  'Mercedes-Benz': ['Clase A', 'Clase C', 'GLA', 'GLC', 'Sprinter'],
  MG: ['3', '5', 'HS', 'ZS'],
  Mitsubishi: ['ASX', 'L200', 'Montero', 'Outlander', 'Lancer'],
  Nissan: ['Frontier', 'Kicks', 'March', 'Qashqai', 'Sentra', 'Versa', 'X-Trail'],
  Peugeot: ['208', '2008', '301', '3008'],
  Renault: ['Duster', 'Kwid', 'Logan', 'Sandero', 'Stepway'],
  Suzuki: ['Alto', 'Celerio', 'Ertiga', 'Grand Vitara', 'Swift', 'Vitara'],
  Toyota: [
    'Corolla',
    'Fortuner',
    'Hilux',
    'Land Cruiser',
    'Prado',
    'RAV4',
    'Rush',
    'Yaris',
    'Raize',
  ],
  Volkswagen: ['Amarok', 'Gol', 'Jetta', 'Polo', 'T-Cross', 'Tiguan', 'Virtus'],
  Volvo: ['XC40', 'XC60', 'XC90'],
};

const toOption = (name: string): SelectOption => ({ value: name, label: name });

/** Las marcas del catálogo, en orden alfabético. */
export const MAKE_OPTIONS: readonly SelectOption[] = Object.keys(VEHICLE_CATALOG)
  .sort((a, b) => a.localeCompare(b, 'es'))
  .map(toOption);

/**
 * Los modelos de una marca. La marca se compara sin mayúsculas ni tildes, y una marca que no está
 * en el catálogo (o vacía) no tiene sugerencias: el modelo se escribe a mano.
 */
export function modelOptionsFor(make: string): readonly SelectOption[] {
  const fold = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .trim()
      .toLowerCase();
  const key = Object.keys(VEHICLE_CATALOG).find((name) => fold(name) === fold(make));
  return key ? VEHICLE_CATALOG[key].map(toOption) : [];
}
