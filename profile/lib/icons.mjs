// Logos come from simple-icons, looked up by name. Anything it doesn't have gets a simple line icon.
import * as simpleIcons from 'simple-icons';

const NAMES = { 'React Native': 'React' };
const LINE_ICONS = {
  AWS: 'M7 15.5H18a3.6 3.6 0 0 0 .6-7.1A6 6 0 0 0 7 7.6 4 4 0 0 0 7 15.5ZM8 19h8M10 22h4',
  LinkedIn: 'M3 3H21V21H3ZM7.5 10.5V17M7.5 7V7.2M11.5 17V10.5M11.5 13.5C11.5 9.8 16.5 9.8 16.5 13.5V17',
  Email: 'M2.5 5H21.5V19H2.5ZM2.5 6L12 13.5L21.5 6',
  Website: 'M12 2.5A9.5 9.5 0 1 0 12 21.5A9.5 9.5 0 1 0 12 2.5ZM2.5 12H21.5M12 2.5C6.5 8 6.5 16 12 21.5M12 2.5C17.5 8 17.5 16 12 21.5'
};
const FALLBACK = 'M3 3H21V21H3ZM10 8.5L6.5 12L10 15.5M14 8.5L17.5 12L14 15.5';
const byTitle = new Map(Object.values(simpleIcons).filter(i => i?.title).map(i => [i.title.toLowerCase(), i]));

export function icon(name, x, y, size, color) {
  const place = `transform="translate(${+x.toFixed(1)} ${+y.toFixed(1)}) scale(${+(size / 24).toFixed(3)})"`;
  const logo = !LINE_ICONS[name] && byTitle.get((NAMES[name] ?? name).toLowerCase());
  if (logo) return `<path ${place} d="${logo.path}" fill="${color}"/>`;
  return `<path ${place} d="${LINE_ICONS[name] ?? FALLBACK}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}
