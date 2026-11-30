/** Una fecha en español, p. ej. «12 nov 2026», para los periodos y los historiales. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(iso))
    .replace(/\./g, '');
}
