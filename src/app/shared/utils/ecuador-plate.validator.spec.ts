import { FormControl } from '@angular/forms';
import {
  checkEcuadorPlate,
  ecuadorPlateValidator,
  isValidEcuadorPlate,
  normalizeEcuadorPlate,
} from './ecuador-plate.validator';

describe('normalizeEcuadorPlate', () => {
  it.each([
    ['pba1234', 'PBA-1234'],
    ['PBA-1234', 'PBA-1234'],
    ['  pba 1234  ', 'PBA-1234'],
    ['pba-123', 'PBA-123'],
    ['pba123', 'PBA-123'],
    ['ab123c', 'AB-123C'],
    ['AB 123 C', 'AB-123C'],
    ['ab-123c', 'AB-123C'],
  ])('"%s" → "%s"', (written, stored) => {
    expect(normalizeEcuadorPlate(written)).toBe(stored);
  });

  it.each([
    ['abc', 'ABC'],
    ['  ab-12  ', 'AB-12'],
    ['pba12345', 'PBA12345'],
    ['', ''],
  ])('leaves what it does not recognize in uppercase: "%s" → "%s"', (written, stored) => {
    expect(normalizeEcuadorPlate(written)).toBe(stored);
  });
});

describe('checkEcuadorPlate', () => {
  it.each([
    'PBA-1234',
    'pba1234',
    'PBA 123',
    'ABC-0001',
    'AB-123C',
    'ab123c',
    'GAA-9999',
    'XYZ-000',
  ])('accepts "%s"', (value) => {
    expect(checkEcuadorPlate(value)).toBeNull();
    expect(isValidEcuadorPlate(value)).toBe(true);
  });

  it.each(['PBA#1234', 'PBA.1234', 'PBÁ-1234', 'PBA/123', '*'])(
    'rejects "%s" for its characters',
    (value) => {
      expect(checkEcuadorPlate(value)).toBe('characters');
    },
  );

  it.each([
    'ABC',
    'ABC1',
    'AB-12',
    'AB-1234',
    'ABCD-123',
    'ABC-12345',
    'A1C-123',
    '123-ABC',
    'PB-123',
    'AB-1C3',
    '',
  ])('rejects "%s" for its format', (value) => {
    expect(checkEcuadorPlate(value)).toBe('format');
    expect(isValidEcuadorPlate(value)).toBe(false);
  });
});

describe('ecuadorPlateValidator', () => {
  it('accepts a valid plate', () => {
    expect(ecuadorPlateValidator(new FormControl('pba1234'))).toBeNull();
  });

  it('lets empty values through, for Validators.required to handle', () => {
    expect(ecuadorPlateValidator(new FormControl(''))).toBeNull();
    expect(ecuadorPlateValidator(new FormControl('   '))).toBeNull();
    expect(ecuadorPlateValidator(new FormControl(null))).toBeNull();
  });

  it('reports the problem under the ecuadorPlate key', () => {
    expect(ecuadorPlateValidator(new FormControl('ABC'))).toEqual({ ecuadorPlate: 'format' });
    expect(ecuadorPlateValidator(new FormControl('AB#1'))).toEqual({ ecuadorPlate: 'characters' });
  });
});
