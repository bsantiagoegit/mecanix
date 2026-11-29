import { FormControl } from '@angular/forms';
import { VIN_LENGTH, checkVin, isValidVin, vinValidator } from './vin.validator';

describe('checkVin', () => {
  it.each(['1HGBH41JXMN109186', '1hgbh41jxmn109186', 'JTDKB20U773198412', '  1HGBH41JXMN109186  '])(
    'accepts "%s"',
    (value) => {
      expect(checkVin(value)).toBeNull();
      expect(isValidVin(value)).toBe(true);
    },
  );

  it.each(['1HGBH41JXMN10918-', '1HGBH41 JXMN109186', '1HGBH41JXMN1091€6', 'ÁHGBH41JXMN109186'])(
    'rejects "%s" for its characters',
    (value) => {
      expect(checkVin(value)).toBe('characters');
    },
  );

  it.each(['1HGBH41JXMN10918I', '1HGBH41JXMN10918O', '1HGBH41JXMN10918Q', 'ihgbh41jxmn109186'])(
    'rejects "%s" for I, O or Q',
    (value) => {
      expect(checkVin(value)).toBe('forbidden');
    },
  );

  it.each(['1HGBH41JXMN10918', '1HGBH41JXMN1091866', '1', ''])(
    'rejects "%s" for its length',
    (v) => {
      // El vacío no tiene caracteres que revisar: se reporta como caracteres, no como largo.
      expect(checkVin(v)).toBe(v === '' ? 'characters' : 'length');
    },
  );

  it('knows a VIN has 17 characters', () => {
    expect(VIN_LENGTH).toBe(17);
  });
});

describe('vinValidator', () => {
  it('accepts a valid VIN', () => {
    expect(vinValidator(new FormControl('1HGBH41JXMN109186'))).toBeNull();
  });

  it('treats an empty VIN as valid: it is optional', () => {
    expect(vinValidator(new FormControl(''))).toBeNull();
    expect(vinValidator(new FormControl('  '))).toBeNull();
    expect(vinValidator(new FormControl(null))).toBeNull();
  });

  it('reports the problem under the vin key', () => {
    expect(vinValidator(new FormControl('1HGBH41JXMN10918'))).toEqual({ vin: 'length' });
    expect(vinValidator(new FormControl('1HGBH41JXMN10918I'))).toEqual({ vin: 'forbidden' });
    expect(vinValidator(new FormControl('1HGBH41JXMN10918-'))).toEqual({ vin: 'characters' });
  });
});
