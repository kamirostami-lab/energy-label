// How each beverage type looks on screen: its colours, its container and the values of its example.
import type { BeverageTypeId } from '@energy-panel/panel';
import type { VesselKind } from './vessels';

export interface Drink {
  /** Text, chosen options and outlines. White text on it, and it on `ground`, meet WCAG AA. */
  ink: string;
  /** The first, third, fifth … serving. */
  band: string;
  /** The second, fourth, sixth … serving. */
  bandAlt: string;
  ground: string;
  /** Text on the first band: white, or the ink of the page where the band is light. */
  onBand: string;
  bottle: VesselKind;
  /** Volume and serving drawn on the first screen, in mL, with the line under the name. */
  usual: { ml: number; serving: number; line: string };
  example: { abv: string; ml: string; kj: string; serving: string; name: string };
}

const DARK = '#15161a';

export const DRINKS: Readonly<Record<BeverageTypeId, Drink>> = {
  wine: {
    ink: '#7d1230',
    band: '#c6284d',
    bandAlt: '#e8839b',
    ground: '#faeaed',
    onBand: '#ffffff',
    bottle: 'wine',
    usual: { ml: 750, serving: 100, line: '7.5 servings of 100\u00a0mL' },
    example: { abv: '13.5', ml: '750', kj: '330', serving: '100', name: 'Shiraz' },
  },
  fortified_wine: {
    ink: '#4b1d52',
    band: '#8c3e8f',
    bandAlt: '#c08bc4',
    ground: '#f3eaf5',
    onBand: '#ffffff',
    bottle: 'fortified',
    usual: { ml: 750, serving: 60, line: '12.5 servings of 60\u00a0mL' },
    example: { abv: '18.5', ml: '750', kj: '610', serving: '60', name: 'Tawny' },
  },
  beer: {
    ink: '#9a4a00',
    band: '#f5a800',
    bandAlt: '#ffcf66',
    ground: '#fff4da',
    onBand: DARK,
    bottle: 'longneck',
    usual: { ml: 375, serving: 375, line: '1 serving of 375\u00a0mL' },
    example: { abv: '4.6', ml: '375', kj: '151', serving: '375', name: 'Pale ale' },
  },
  cider: {
    ink: '#37691b',
    band: '#8dbb2c',
    bandAlt: '#bfdc7c',
    ground: '#f0f6e1',
    onBand: DARK,
    bottle: 'longneck',
    usual: { ml: 330, serving: 330, line: '1 serving of 330\u00a0mL' },
    example: { abv: '4.5', ml: '330', kj: '196', serving: '330', name: 'Dry cider' },
  },
  spirits: {
    ink: '#0b4a82',
    band: '#2f8fd0',
    bandAlt: '#8cc4ea',
    ground: '#e4f1fa',
    onBand: DARK,
    bottle: 'spirit',
    usual: { ml: 700, serving: 30, line: '23.3 servings of 30\u00a0mL' },
    example: { abv: '40', ml: '700', kj: '920', serving: '30', name: 'Dry gin' },
  },
  other: {
    ink: '#0b625b',
    band: '#1fa79a',
    bandAlt: '#86d3cb',
    ground: '#e0f4f1',
    onBand: DARK,
    bottle: 'sleek',
    usual: { ml: 330, serving: 110, line: 'Premixed drinks, mead, sake' },
    example: { abv: '5', ml: '330', kj: '210', serving: '330', name: 'Vodka soda' },
  },
};

/** The container drawn for a drink sold in "a bottle", "a can" and so on. */
export function vesselFor(beverage: BeverageTypeId, packageWord: string): VesselKind {
  switch (packageWord) {
    case 'can':
    case 'cask':
    case 'keg':
      return packageWord;
    case 'bottle':
      return beverage === 'other' ? 'longneck' : DRINKS[beverage].bottle;
    default:
      return beverage === 'beer' ? 'can' : DRINKS[beverage].bottle;
  }
}

/** The drink's colours as custom properties, for a style attribute. */
export function drinkStyle(beverage: BeverageTypeId): string {
  const { ink, band, bandAlt, ground } = DRINKS[beverage];
  return `--drink: ${ink}; --band: ${band}; --band-alt: ${bandAlt}; --ground: ${ground}`;
}
