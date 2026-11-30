import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Input } from './input';

describe('Input', () => {
  let component: Input;
  let fixture: ComponentFixture<Input>;
  const field = () => fixture.nativeElement.querySelector('input') as HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Input],
    }).compileComponents();

    fixture = TestBed.createComponent(Input);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('leading icon', () => {
    it('has no icon and the normal padding by default', () => {
      expect(fixture.nativeElement.querySelector('app-icon')).toBeNull();
      expect(field().className).toContain('px-3');
      expect(field().className).not.toContain('pl-10');
    });

    it('shows a decorative icon inside the field, leaving room for it', async () => {
      fixture.componentRef.setInput('icon', 'search');
      await fixture.whenStable();
      const icon = fixture.nativeElement.querySelector('app-icon') as HTMLElement;
      expect(icon).not.toBeNull();
      expect(icon.className).toContain('pointer-events-none');
      expect(field().className).toContain('pl-10');
    });
  });

  describe('maxChars and inputmode', () => {
    it('sets no limit and no keyboard hint by default', () => {
      expect(field().hasAttribute('maxlength')).toBe(false);
      expect(field().hasAttribute('inputmode')).toBe(false);
    });

    it('limits what can be typed when maxChars is set', async () => {
      fixture.componentRef.setInput('maxChars', 10);
      await fixture.whenStable();
      expect(field().getAttribute('maxlength')).toBe('10');
    });

    it('asks the phone for a numeric keyboard when inputmode is set', async () => {
      fixture.componentRef.setInput('inputmode', 'numeric');
      await fixture.whenStable();
      expect(field().getAttribute('inputmode')).toBe('numeric');
    });
  });
});
