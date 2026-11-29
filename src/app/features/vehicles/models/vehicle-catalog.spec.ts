import { MAKE_OPTIONS, VEHICLE_CATALOG, modelOptionsFor } from './vehicle-catalog';

describe('vehicle catalog', () => {
  it('lists the makes in alphabetical order, each with at least one model', () => {
    const names = MAKE_OPTIONS.map((o) => o.label);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')));
    for (const name of names) expect(VEHICLE_CATALOG[name].length).toBeGreaterThan(0);
  });

  it('suggests the models of a make, ignoring case and accents', () => {
    expect(modelOptionsFor('Chevrolet').map((o) => o.value)).toContain('Grand Vitara');
    expect(modelOptionsFor(' chevrolet ').length).toBe(modelOptionsFor('Chevrolet').length);
    expect(modelOptionsFor('citroen').map((o) => o.value)).toContain('C3');
  });

  it('has no suggestions for an unknown or empty make', () => {
    expect(modelOptionsFor('Marca rara')).toEqual([]);
    expect(modelOptionsFor('')).toEqual([]);
  });

  it('does not repeat a model within a make', () => {
    for (const models of Object.values(VEHICLE_CATALOG)) {
      expect(new Set(models).size).toBe(models.length);
    }
  });
});
