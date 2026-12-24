import { Product } from './data.service';

/**
 * Imágenes de producto generadas como SVG inline (sin assets externos):
 * cada categoría tiene un color degradado y un glifo vectorial simple.
 * El mismo truco visual que usan Square/Lightspeed en su catálogo,
 * pero sin depender de descargas de imágenes.
 */
const CATS: Record<string, { c1: string; c2: string; glyph: string }> = {
  MATERIALES: {
    c1: '#8d6e63',
    c2: '#4e342e',
    // cubo 3D
    glyph:
      "<g fill='none' stroke='white' stroke-width='4' stroke-linejoin='round'><path d='M48 24 L72 37 L72 61 L48 74 L24 61 L24 37 Z'/><path d='M24 37 L48 50 L72 37'/><path d='M48 50 L48 74'/></g>",
  },
  ELÉCTRICO: {
    c1: '#f9a825',
    c2: '#ef6c00',
    // rayo
    glyph: "<polygon points='54,16 30,50 45,50 41,80 68,42 52,42' fill='white'/>",
  },
  HERRAMIENTAS: {
    c1: '#546e7a',
    c2: '#263238',
    // llave inglesa estilizada
    glyph:
      "<g><circle cx='48' cy='26' r='13' fill='none' stroke='white' stroke-width='7'/><rect x='41' y='36' width='14' height='44' rx='5' fill='white'/></g>",
  },
  FERRETERÍA: {
    c1: '#00897b',
    c2: '#004d40',
    // tuerca hexagonal
    glyph:
      "<g><polygon points='48,20 71,34 71,62 48,76 25,62 25,34' fill='none' stroke='white' stroke-width='5' stroke-linejoin='round'/><circle cx='48' cy='48' r='11' fill='white'/></g>",
  },
  ILUMINACIÓN: {
    c1: '#fb8c00',
    c2: '#d84315',
    // bombilla con rayos
    glyph:
      "<g><circle cx='48' cy='42' r='17' fill='white'/><rect x='40' y='60' width='16' height='11' rx='4' fill='white'/><g stroke='white' stroke-width='4' stroke-linecap='round'><path d='M48 12 L48 20'/><path d='M20 42 L28 42'/><path d='M68 42 L76 42'/><path d='M27 21 L33 27'/><path d='M69 21 L63 27'/></g></g>",
  },
};

const DEFAULT: { c1: string; c2: string; glyph: string } = {
  c1: '#3949ab',
  c2: '#1a237e',
  glyph: "<circle cx='48' cy='48' r='20' fill='none' stroke='white' stroke-width='6'/>",
};

export function productImage(category: string): string {
  const cfg = CATS[category] ?? DEFAULT;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
    `<stop offset='0' stop-color='${cfg.c1}'/><stop offset='1' stop-color='${cfg.c2}'/>` +
    `</linearGradient></defs>` +
    `<rect width='96' height='96' rx='16' fill='url(#g)'/>${cfg.glyph}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Igual que productImage pero reutilizable con objetos parcialmente formados. */
export function productImageFor(product: Pick<Product, 'category'>): string {
  return productImage(product.category);
}
