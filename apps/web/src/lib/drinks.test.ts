import { describe, expect, it } from 'vitest';
import { widthAcross } from './drinks';

describe('widthAcross', () => {
  it('knows the common containers', () => {
    expect(widthAcross('wine', 'bottle', 750)).toBe(74);
    expect(widthAcross('beer', 'can', 375)).toBe(66);
  });

  it('follows the volume, and is silent about a container it does not know', () => {
    expect(widthAcross('wine', 'bottle', 1500)).toBeCloseTo(93.2, 1);
    expect(widthAcross('beer', 'keg', 30_000)).toBeNull();
    expect(widthAcross('other', 'flask', 200)).toBeNull();
  });
});
