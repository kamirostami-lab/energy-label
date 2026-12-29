// How many CSS pixels make a millimetre on this screen. Browsers do not know, so it starts from
// what is usual (160 px an inch on a phone, 96 on a computer) and is set by holding a bank card
// against the screen. Remembered in this browser.
const KEY = 'energy-panel:px-per-mm';

/** The short side of a bank card (ISO/IEC 7810, ID-1). */
export const CARD_MM = 53.98;
export const SCALE = { min: 2.6, max: 7.6, step: 0.02 } as const;

export const screen = $state({ pxPerMm: 96 / 25.4 });

export function readScreen(): void {
  const phone = matchMedia('(pointer: coarse)').matches && window.innerWidth < 900;
  screen.pxPerMm = phone ? 6.1 : 96 / 25.4;
  try {
    const stored = Number(localStorage.getItem(KEY));
    if (stored >= SCALE.min && stored <= SCALE.max) screen.pxPerMm = stored;
  } catch {
    // Storage can be unavailable (private browsing): the usual scale stands.
  }
}

export function setScreen(pxPerMm: number): void {
  screen.pxPerMm = pxPerMm;
  try {
    localStorage.setItem(KEY, String(pxPerMm));
  } catch {
    // It holds until the page is closed.
  }
}
