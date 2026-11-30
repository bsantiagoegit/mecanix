import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Table } from './table';

@Component({
  imports: [Table],
  template: `
    <app-table caption="Vehículos del taller">
      <thead>
        <tr>
          <th scope="col">Placa</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>PBA-1234</td>
        </tr>
      </tbody>
    </app-table>
  `,
})
class Host {}

describe('Table', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('wraps the head and the body it receives in a real table', () => {
    const el = setup();
    expect(el.querySelector('table thead th')?.textContent).toBe('Placa');
    expect(el.querySelector('table tbody td')?.textContent).toBe('PBA-1234');
  });

  it('names the table for screen readers, without showing the name', () => {
    const caption = setup().querySelector('table caption')!;
    expect(caption.textContent?.trim()).toBe('Vehículos del taller');
    expect(caption.className).toContain('sr-only');
  });

  it('scrolls horizontally instead of squeezing the columns', () => {
    const wrapper = setup().querySelector('table')!.parentElement!;
    expect(wrapper.className).toContain('overflow-x-auto');
    // Para que un `sr-only` dentro de la tabla no ensanche la página.
    expect(wrapper.className).toContain('relative');
  });
});
