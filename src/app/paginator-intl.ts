import { MatPaginatorIntl } from '@angular/material/paginator';

/** Etiquetas del paginador en español (se provee en appConfig). */
export function spanishPaginatorIntl(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();
  intl.itemsPerPageLabel = 'Filas por página';
  intl.nextPageLabel = 'Página siguiente';
  intl.previousPageLabel = 'Página anterior';
  intl.firstPageLabel = 'Primera página';
  intl.lastPageLabel = 'Última página';
  intl.getRangeLabel = (page, pageSize, length) => {
    if (length === 0) return '0 de 0';
    const start = page * pageSize + 1;
    const end = Math.min(page * pageSize + pageSize, length);
    return `${start}–${end} de ${length}`;
  };
  return intl;
}
