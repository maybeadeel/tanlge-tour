import type { TableTheme } from '../scene/table';

export type Theme = 'coast' | 'alpine' | 'desert' | 'garden' | 'city';

function country<Id extends string>(
  id: Id, name: string, greeting: string, code: string, lat: number, lon: number, theme: Theme,
  pattern: TableTheme['pattern'], base: string, print: string, deep: string, ink: string,
) {
  return { id, name, greeting, code, lat, lon, theme, table: { pattern, base, print, deep }, ink };
}

/** Coordinates are map pins, not borders. Insertion order is the route through the passport. */
const stops = [
  country('welcome', 'Welcome', 'Hello!', 'TT', 0, 0, 'city', 'flights', '#12a5a0', '#25b5ae', '#06605f', '#0d7f7c'),
  country('france', 'France', 'Bonjour!', 'FR', 47, 2, 'city', 'harlequin', '#2f66e0', '#4379ee', '#17348f', '#2450b4'),
  country('egypt', 'Egypt', 'Ahlan!', 'EG', 27, 30, 'desert', 'zigzag', '#f39a28', '#fbb14a', '#b04e12', '#ac500f'),
  country('japan', 'Japan', 'Konnichiwa!', 'JP', 36, 139, 'garden', 'waves', '#e2453f', '#f0665d', '#8d1430', '#c22f35'),
  country('pakistan', 'Pakistan', 'Salaam!', 'PK', 31, 71, 'alpine', 'harlequin', '#08836c', '#1e9a7a', '#053e55', '#05684c'),
  country('india', 'India', 'Namaste!', 'IN', 22, 79, 'garden', 'waves', '#cf4d65', '#e16279', '#801656', '#981c46'),
  country('nepal', 'Nepal', 'Namaste!', 'NP', 28, 84, 'alpine', 'zigzag', '#4565bd', '#5579d4', '#253477', '#334898'),
  country('thailand', 'Thailand', 'Sawasdee!', 'TH', 15, 101, 'garden', 'harlequin', '#9e56c6', '#b46cdb', '#542186', '#6931a2'),
  country('china', 'China', 'Ni hao!', 'CN', 35, 105, 'city', 'waves', '#cc3545', '#df4b4e', '#7c173c', '#aa2235'),
  country('indonesia', 'Indonesia', 'Halo!', 'ID', -5, 117, 'coast', 'waves', '#008f9b', '#1ca5af', '#034962', '#005974'),
  country('australia', 'Australia', 'G’day!', 'AU', -25, 134, 'desert', 'zigzag', '#cf6336', '#e67d45', '#883048', '#9e3a2a'),
  country('newzealand', 'New Zealand', 'Kia ora!', 'NZ', -42, 173, 'alpine', 'waves', '#147d78', '#288f91', '#183e5c', '#126359'),
  country('chile', 'Chile', 'Hola!', 'CL', -33, -71, 'alpine', 'zigzag', '#1866b2', '#307eca', '#143478', '#174fa1'),
  country('peru', 'Peru', 'Hola!', 'PE', -10, -75, 'alpine', 'harlequin', '#c14755', '#d76364', '#741e48', '#992e43'),
  country('brazil', 'Brazil', 'Olá!', 'BR', -12, -52, 'garden', 'waves', '#169053', '#2aaa63', '#08534a', '#006340'),
  country('mexico', 'Mexico', 'Hola!', 'MX', 23, -102, 'desert', 'zigzag', '#d13c79', '#e85c94', '#77154c', '#a31859'),
  country('usa', 'United States', 'Hello!', 'US', 39, -99, 'city', 'flights', '#3961b7', '#517acc', '#202a68', '#1b3b85'),
  country('canada', 'Canada', 'Bienvenue!', 'CA', 56, -106, 'alpine', 'zigzag', '#bc3d46', '#d0545b', '#79243d', '#9d263c'),
  country('iceland', 'Iceland', 'Halló!', 'IS', 65, -19, 'coast', 'waves', '#347baf', '#5098be', '#1e3d73', '#235282'),
  country('norway', 'Norway', 'Hei!', 'NO', 62, 10, 'alpine', 'zigzag', '#5662ad', '#6979c3', '#292c68', '#383a82'),
  country('netherlands', 'Netherlands', 'Hoi!', 'NL', 52, 5, 'garden', 'harlequin', '#ea722c', '#f98b3f', '#963619', '#984223'),
  country('uk', 'United Kingdom', 'Hello!', 'GB', 54, -3, 'city', 'flights', '#415892', '#536eaa', '#252550', '#1f3971'),
  country('spain', 'Spain', '¡Hola!', 'ES', 40, -4, 'coast', 'waves', '#dd6752', '#f07c5e', '#91264d', '#a53330'),
  country('italy', 'Italy', 'Ciao!', 'IT', 43, 12, 'city', 'harlequin', '#009381', '#21aa8a', '#045451', '#056453'),
  country('greece', 'Greece', 'Yia sou!', 'GR', 39, 22, 'coast', 'waves', '#1685c4', '#329ed5', '#20498b', '#164d94'),
  country('turkey', 'Türkiye', 'Merhaba!', 'TR', 39, 35, 'city', 'harlequin', '#2177a8', '#338fb5', '#253870', '#214a82'),
  country('morocco', 'Morocco', 'Marhaba!', 'MA', 32, -6, 'desert', 'zigzag', '#bd5341', '#d26a52', '#74273a', '#913226'),
  country('kenya', 'Kenya', 'Jambo!', 'KE', 0, 38, 'garden', 'flights', '#779038', '#8ca545', '#364e33', '#426329'),
  country('southafrica', 'South Africa', 'Sawubona!', 'ZA', -30, 25, 'coast', 'waves', '#255e93', '#3076ac', '#153753', '#154573'),
] as const;

export type Country = (typeof stops)[number];
export const COUNTRIES = Object.fromEntries(stops.map((stop) => [stop.id, stop])) as Record<Country['id'], Country>;
export const DESTINATIONS = stops.slice(4);
