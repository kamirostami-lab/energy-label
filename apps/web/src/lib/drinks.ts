// What is usual for each beverage type: the values of its example, and how wide its containers are.
import type { BeverageTypeId } from '@energy-panel/panel';

export interface Example {
  abv: string;
  ml: string;
  kj: string;
  serving: string;
  name: string;
}

export const EXAMPLES: Readonly<Record<BeverageTypeId, Example>> = {
  wine: { abv: '13.5', ml: '750', kj: '330', serving: '100', name: 'Shiraz' },
  fortified_wine: { abv: '18.5', ml: '750', kj: '610', serving: '60', name: 'Tawny' },
  beer: { abv: '4.6', ml: '375', kj: '151', serving: '375', name: 'Pale ale' },
  cider: { abv: '4.5', ml: '330', kj: '196', serving: '330', name: 'Dry cider' },
  spirits: { abv: '40', ml: '700', kj: '920', serving: '30', name: 'Dry gin' },
  other: { abv: '5', ml: '330', kj: '210', serving: '330', name: 'Vodka soda' },
};

/** A common container: its volume in mL and its width in mm. */
const BOTTLES: Readonly<Record<BeverageTypeId, { ml: number; across: number }>> = {
  wine: { ml: 750, across: 74 },
  fortified_wine: { ml: 750, across: 79 },
  beer: { ml: 330, across: 61 },
  cider: { ml: 330, across: 61 },
  spirits: { ml: 700, across: 85 },
  other: { ml: 330, across: 61 },
};
const CAN = { ml: 375, across: 66 };

/**
 * About how wide a container of this volume is, in mm, or null for a cask, a keg or a word of the
 * customer's own. The shape is taken to stay the same as the volume changes.
 */
export function widthAcross(beverage: BeverageTypeId, word: string, ml: number): number | null {
  const common = word === 'can' ? CAN : word === 'bottle' ? BOTTLES[beverage] : null;
  return common && common.across * Math.cbrt(ml / common.ml);
}
