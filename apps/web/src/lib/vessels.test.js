import { describe, expect, it } from 'vitest';
import { DRINKS, vesselFor } from './drinks';
import { MAX_BANDS, VESSELS, outlinePath, radiusAt, servingLevels, } from './vessels';
const kinds = Object.keys(VESSELS);
/** The volume of a band, in the drawing's own units. */
function held(kind, from, to) {
    const shape = VESSELS[kind];
    let sum = 0;
    for (let y = from; y < to; y += 0.05)
        sum += (radiusAt(shape, y) - shape.wall) ** 2 * 0.05;
    return sum;
}
describe('servingLevels', () => {
    it('gives one band to each serving, and the rest to a last smaller one', () => {
        expect(servingLevels(VESSELS.wine, 750, 100)).toHaveLength(9); // 7.5 servings: 8 bands
        expect(servingLevels(VESSELS.fortified, 720, 60)).toHaveLength(13);
        expect(servingLevels(VESSELS.can, 375, 375)).toHaveLength(2);
    });
    it('makes bands of equal volume, whatever the outline does', () => {
        for (const kind of kinds) {
            const levels = servingLevels(VESSELS[kind], 800, 200);
            const volumes = [0, 1, 2, 3].map((i) => held(kind, levels[i], levels[i + 1]));
            const mean = volumes.reduce((a, b) => a + b) / 4;
            for (const volume of volumes)
                expect(Math.abs(volume / mean - 1)).toBeLessThan(0.05);
        }
    });
    it('draws a container full when the serving is missing, too large or too small to show', () => {
        expect(servingLevels(VESSELS.wine, 750, null)).toHaveLength(2);
        expect(servingLevels(VESSELS.wine, 750, Number.NaN)).toHaveLength(2);
        expect(servingLevels(VESSELS.wine, 750, 900)).toHaveLength(2);
        expect(servingLevels(VESSELS.keg, 30_000, 30_000 / (MAX_BANDS + 1))).toHaveLength(2);
    });
    it('draws a container empty until its volume is known', () => {
        expect(servingLevels(VESSELS.wine, null, 100)).toEqual([]);
        expect(servingLevels(VESSELS.wine, Number.NaN, 100)).toEqual([]);
        expect(servingLevels(VESSELS.wine, 0, 100)).toEqual([]);
    });
});
describe('outlinePath', () => {
    it('is one closed, symmetrical path without broken numbers', () => {
        for (const kind of kinds) {
            const path = outlinePath(VESSELS[kind], VESSELS[kind].wall);
            expect(path).toMatch(/^M-?[\d.]+ -?[\d.]+(L-?[\d.]+ -?[\d.]+)+Z$/);
            const xs = path.match(/[ML]-?[\d.]+/g).map((x) => Number(x.slice(1)));
            expect(Math.max(...xs)).toBe(-Math.min(...xs));
        }
    });
});
describe('drinks', () => {
    it('draws the container the package word names', () => {
        expect(vesselFor('wine', 'bottle')).toBe('wine');
        expect(vesselFor('wine', 'can')).toBe('can');
        expect(vesselFor('beer', 'keg')).toBe('keg');
        expect(vesselFor('spirits', 'flask')).toBe('spirit');
        expect(vesselFor('other', 'package')).toBe('sleek');
    });
    it('keeps text readable in every colour family (WCAG AA)', () => {
        const luminance = (hex) => {
            const [r, g, b] = [1, 3, 5]
                .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
                .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const contrast = (a, b) => {
            const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
            return (high + 0.05) / (low + 0.05);
        };
        for (const drink of Object.values(DRINKS)) {
            expect(contrast(drink.ink, '#ffffff')).toBeGreaterThan(4.5);
            expect(contrast(drink.ink, drink.ground)).toBeGreaterThan(4.5);
            expect(contrast(drink.onBand, drink.band)).toBeGreaterThan(4.5);
            expect(contrast('#4c515b', drink.ground)).toBeGreaterThan(4.5);
        }
    });
});
