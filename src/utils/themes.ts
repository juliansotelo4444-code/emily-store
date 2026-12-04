export type StoreThemeId =
  | 'rose-y2k'
  | 'violet-pop'
  | 'cyber-cherry'
  | 'midnight-gold'
  | 'electric-cyan'
  | 'emerald-stage'
  | 'sunset-tour'
  | 'chrome-street'
  | 'crimson-rock'
  | 'velvet-blush';

export interface StoreThemeDefinition {
  id: StoreThemeId;
  name: string;
  description: string;
  swatches: [string, string, string, string];
}

export const STORE_THEMES: StoreThemeDefinition[] = [
  {
    id: 'rose-y2k',
    name: 'Rose Noir Y2K',
    description: 'Clásico oscuro con acento rosa',
    swatches: ['#140e12', '#1f161c', '#e0919c', '#f4c6cd'],
  },
  {
    id: 'violet-pop',
    name: 'Violet Pop Tour',
    description: 'Estética pop violeta y lavanda',
    swatches: ['#120d18', '#1b1424', '#b589f5', '#e9d8fd'],
  },
  {
    id: 'cyber-cherry',
    name: 'Cyber Cherry',
    description: 'Neón fucsia sobre negro profundo',
    swatches: ['#0d0a0f', '#18111b', '#ff3d8b', '#ffb8d6'],
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    description: 'Lujo nocturno negro y dorado',
    swatches: ['#0c0b0e', '#17151a', '#e6b85c', '#fae3a7'],
  },
  {
    id: 'electric-cyan',
    name: 'Electric Cyber',
    description: 'Azul eléctrico y cian futurista',
    swatches: ['#090e17', '#101928', '#38bdf8', '#bae6fd'],
  },
  {
    id: 'emerald-stage',
    name: 'Backstage Emerald',
    description: 'Verde escenario y menta luminoso',
    swatches: ['#0a1210', '#111f1b', '#34d399', '#a7f3d0'],
  },
  {
    id: 'sunset-tour',
    name: 'Sunset Tour',
    description: 'Atardecer coral y durazno suave',
    swatches: ['#150e0e', '#221716', '#fb7185', '#fecdd3'],
  },
  {
    id: 'chrome-street',
    name: 'Chrome Streetwear',
    description: 'Urbano monocromo acero y plata',
    swatches: ['#0d0e11', '#17191e', '#d4d4d8', '#ffffff'],
  },
  {
    id: 'crimson-rock',
    name: 'Crimson Rock',
    description: 'Rojo recital intenso sobre carbón',
    swatches: ['#120a0c', '#1e1114', '#f43f5e', '#fecdd3'],
  },
  {
    id: 'velvet-blush',
    name: 'Velvet Champagne',
    description: 'Borgoña cálido y champagne dorado',
    swatches: ['#170d14', '#24141f', '#e8a87c', '#fbe0c3'],
  },
];
