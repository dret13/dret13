// Logos come from simple-icons, looked up by name. Anything it doesn't have gets a simple line icon.
import * as simpleIcons from 'simple-icons';

const NAMES = { 'React Native': 'React' };
const LINE_ICONS = {
  macOS: 'M3 4H21V16H3ZM9 20.5H15M12 16V20.5M3 13H21',
  Windows: 'M3 3H21V21H3ZM12 3V21M3 12H21',
  'Active Directory': 'M9 3H15V8H9ZM3 16H9V21H3ZM15 16H21V21H15ZM12 8V12M6 16V12H18V16',
  Networking: 'M3.5 9.5A12 12 0 0 1 20.5 9.5M6.8 13A7.5 7.5 0 0 1 17.2 13M9.8 16.4A3.2 3.2 0 0 1 14.2 16.4M12 20V20.2',
  'Device Imaging': 'M4 4.5H20V16H4ZM2 20H22M12 7.2V13M9.5 10.5L12 13L14.5 10.5',
  Excel: 'M3 4H21V20H3ZM3 9.3H21M3 14.6H21M9 4V20M15 4V20',
  E2open: 'M4.5 17H2V6H14V17H8.5M14 10H18.5L22 13.5V17H19.5M15.5 17H14M4.5 17.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15.5 17.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  'Adobe Suite': 'M12 3L18 12L14.5 18.5H9.5L6 12ZM12 3V11M9.5 21.5H14.5M10.8 12.3a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0',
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
