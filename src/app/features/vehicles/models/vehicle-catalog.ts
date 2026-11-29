import { SelectOption } from '@shared/components/select/select';

/**
 * Marcas y modelos de uso común en Ecuador, para sugerir al registrar un vehículo. Es una lista
 * curada a mano (no copiada de ninguna fuente): incluye modelos actuales y los de autos más viejos
 * que todavía llegan a los talleres. No es una lista cerrada: la base guarda texto libre y el
 * formulario deja escribir una marca o un modelo que no está aquí.
 */
export const VEHICLE_CATALOG: Readonly<Record<string, readonly string[]>> = {
  Audi: ['A1', 'A3', 'A4', 'A6', 'Q2', 'Q3', 'Q5', 'Q7'],
  BMW: ['Serie 1', 'Serie 3', 'Serie 5', 'X1', 'X3', 'X5'],
  BYD: ['Dolphin', 'F3', 'Han', 'Seal', 'Song Plus', 'Tang', 'Yuan Plus'],
  Changan: ['Alsvin', 'CS15', 'CS35', 'CS55', 'Hunter', 'Uni-T'],
  Chery: ['Arrizo 5', 'QQ', 'Tiggo 2', 'Tiggo 4', 'Tiggo 7', 'Tiggo 8', 'X1'],
  Chevrolet: [
    'Aveo',
    'Captiva',
    'Chevy',
    'Colorado',
    'Corsa',
    'Cruze',
    'D-Max',
    'Equinox',
    'Forza',
    'Grand Vitara',
    'Joy',
    'Lacetti',
    'LUV',
    'Matiz',
    'N300',
    'N400',
    'Onix',
    'Optra',
    'Orlando',
    'S10',
    'Sail',
    'Silverado',
    'Sonic',
    'Spark',
    'Tracker',
    'Trailblazer',
    'Traverse',
    'Trax',
    'Vitara',
  ],
  Citroën: ['Berlingo', 'C-Elysée', 'C3', 'C4'],
  Daewoo: ['Espero', 'Lanos', 'Tico'],
  Dongfeng: ['Glory 500', 'Glory 580', 'Rich'],
  Fiat: ['500', 'Palio', 'Uno'],
  Ford: [
    'Edge',
    'EcoSport',
    'Escape',
    'Escort',
    'Explorer',
    'F-150',
    'Fiesta',
    'Focus',
    'Mustang',
    'Ranger',
    'Territory',
    'Transit',
  ],
  'Great Wall': ['Haval H6', 'Poer', 'Wingle 5', 'Wingle 7'],
  Honda: ['Accord', 'City', 'Civic', 'CR-V', 'Fit', 'HR-V'],
  Hyundai: [
    'Accent',
    'Atos',
    'Creta',
    'Elantra',
    'Excel',
    'Getz',
    'Grand i10',
    'H-1',
    'i10',
    'Kona',
    'Santa Fe',
    'Sonata',
    'Tucson',
  ],
  Isuzu: ['D-Max', 'MU-X'],
  JAC: ['J4', 'J7', 'JS2', 'JS4', 'T8'],
  Jeep: ['Cherokee', 'Compass', 'Renegade', 'Wrangler'],
  Kia: [
    'Besta',
    'Carens',
    'Carnival',
    'Cerato',
    'Picanto',
    'Pride',
    'Rio',
    'Seltos',
    'Sorento',
    'Soul',
    'Sportage',
  ],
  'Land Rover': ['Defender', 'Discovery', 'Range Rover Evoque'],
  Mazda: ['2', '3', '6', '323', '626', 'BT-50', 'CX-3', 'CX-30', 'CX-5', 'CX-9', 'Protege'],
  'Mercedes-Benz': ['Clase A', 'Clase C', 'Clase E', 'GLA', 'GLC', 'Sprinter'],
  MG: ['3', '5', 'HS', 'ZS'],
  Mitsubishi: ['ASX', 'L200', 'Lancer', 'Montero', 'Montero Sport', 'Outlander', 'Pajero'],
  Nissan: [
    'Almera',
    'D-21',
    'Frontier',
    'Kicks',
    'March',
    'Patrol',
    'Qashqai',
    'Sentra',
    'Terrano',
    'Tiida',
    'Versa',
    'X-Trail',
  ],
  Peugeot: ['208', '2008', '301', '3008'],
  Renault: ['Clio', 'Duster', 'Koleos', 'Kwid', 'Logan', 'Megane', 'Sandero', 'Stepway'],
  Subaru: ['Forester', 'Impreza', 'Outback', 'XV'],
  Suzuki: [
    'Alto',
    'Baleno',
    'Celerio',
    'Ertiga',
    'Forenza',
    'Grand Vitara',
    'Jimny',
    'Samurai',
    'Swift',
    'Vitara',
  ],
  Toyota: [
    'Avanza',
    'Camry',
    'Corolla',
    'Fortuner',
    'Hiace',
    'Hilux',
    'Land Cruiser',
    'Prado',
    'Raize',
    'RAV4',
    'Rush',
    'Starlet',
    'Tercel',
    'Yaris',
  ],
  Volkswagen: ['Amarok', 'Golf', 'Gol', 'Jetta', 'Passat', 'Polo', 'T-Cross', 'Tiguan', 'Virtus'],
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
