import { TestBed } from '@angular/core/testing';
import { Pagination, TABLE_PAGE_SIZE } from './pagination';

function setup(inputs: { page: number; total: number; disabled?: boolean }) {
  const fixture = TestBed.createComponent(Pagination);
  fixture.componentRef.setInput('page', inputs.page);
  fixture.componentRef.setInput('total', inputs.total);
  if (inputs.disabled) fixture.componentRef.setInput('disabled', true);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const changes: number[] = [];
  fixture.componentInstance.pageChange.subscribe((p) => changes.push(p));
  const button = (label: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  return { fixture, el, changes, button, component: fixture.componentInstance };
}

describe('Pagination', () => {
  it('uses 15 records per page, the standard of every table', () => {
    expect(TABLE_PAGE_SIZE).toBe(15);
    expect(setup({ page: 1, total: 1 }).component.pageSize()).toBe(15);
  });

  it('says which records it shows out of how many', () => {
    expect(setup({ page: 1, total: 42 }).el.textContent).toContain('Mostrando 1–15 de 42');
    TestBed.resetTestingModule();
    expect(setup({ page: 3, total: 42 }).el.textContent).toContain('Mostrando 31–42 de 42');
  });

  it('shows nothing when there are no records', () => {
    expect(setup({ page: 1, total: 0 }).el.querySelector('nav')).toBeNull();
  });

  it('shows only the count when everything fits in one page', () => {
    const { el } = setup({ page: 1, total: 9 });
    expect(el.textContent).toContain('Mostrando 1–9 de 9');
    expect(el.querySelector('button')).toBeNull();
  });

  it('asks for the page that was clicked', () => {
    const { button, changes } = setup({ page: 2, total: 60 });
    button('Página 3').click();
    button('Página siguiente').click();
    button('Página anterior').click();
    expect(changes).toEqual([3, 3, 1]);
  });

  it('marks the current page and does not ask for it again', () => {
    const { button, changes } = setup({ page: 2, total: 60 });
    expect(button('Página 2').getAttribute('aria-current')).toBe('page');
    expect(button('Página 1').getAttribute('aria-current')).toBeNull();
    button('Página 2').click();
    expect(changes).toEqual([]);
  });

  it('cannot go before the first page or after the last', () => {
    const first = setup({ page: 1, total: 60 });
    expect(first.button('Página anterior').disabled).toBe(true);
    expect(first.button('Página siguiente').disabled).toBe(false);
    TestBed.resetTestingModule();
    const last = setup({ page: 4, total: 60 });
    expect(last.button('Página siguiente').disabled).toBe(true);
    last.button('Página siguiente').click();
    expect(last.changes).toEqual([]);
  });

  it('shows the first, the last and the neighbours of the current page, with gaps', () => {
    const { component } = setup({ page: 6, total: 15 * 12 });
    expect(component.items()).toEqual([1, 'gap', 5, 6, 7, 'gap', 12]);
  });

  it('does not put a gap where it would hide a single page', () => {
    expect(setup({ page: 2, total: 15 * 5 }).component.items()).toEqual([1, 2, 3, 4, 5]);
    TestBed.resetTestingModule();
    expect(setup({ page: 1, total: 15 * 20 }).component.items()).toEqual([1, 2, 'gap', 20]);
  });

  it('does not respond while a page is loading', () => {
    const { button, changes } = setup({ page: 2, total: 60, disabled: true });
    expect(button('Página 3').disabled).toBe(true);
    button('Página 3').click();
    expect(changes).toEqual([]);
  });

  it('names the navigation', () => {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('total', 30);
    fixture.componentRef.setInput('label', 'Paginación de vehículos');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav').getAttribute('aria-label')).toBe(
      'Paginación de vehículos',
    );
  });

  it('has its own border and padding, unless it goes in the footer of a modal', () => {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('total', 30);
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;
    expect(nav.className).toContain('border-t');

    fixture.componentRef.setInput('bordered', false);
    fixture.detectChanges();
    expect(nav.className).not.toContain('border-t');
  });
});
