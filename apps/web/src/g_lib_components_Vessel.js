import { VESSELS, outlinePath, servingLevels, widestRadius } from '$lib/vessels';
let { kind, drink, totalMl, servingMl, marks = false, space = null, label = null, } = $props();
const id = $props.id();
const shape = $derived(VESSELS[kind]);
const half = $derived(widestRadius(shape));
const outside = $derived(outlinePath(shape));
const inside = $derived(outlinePath(shape, shape.wall));
const bands = $derived.by(() => {
    const levels = servingLevels(shape, totalMl, servingMl);
    return levels.slice(1).map((top, i) => ({ top, height: top - levels[i] }));
});
const textSize = $derived(shape.height / 27);
const numbers = $derived.by(() => {
    if (!marks || !totalMl || !servingMl)
        return [];
    const last = bands.length - 1;
    const roomy = bands.every((band, i) => i === last || band.height > textSize);
    if (!roomy)
        return [];
    return bands
        .map((band, i) => ({
        y: textSize * 0.34 - (band.top - band.height / 2),
        text: String(Math.round(Math.min(i + 1, totalMl / servingMl) * 10) / 10),
        colour: i % 2 === 0 ? drink.onBand : '#15161a',
        room: band.height > textSize,
    }))
        .filter((mark) => mark.room);
});
// The drawing stands for one volume; another volume of the same shape is wider or narrower.
const scale = $derived(Math.cbrt((totalMl ?? shape.ml) / shape.ml));
const art = $derived.by(() => {
    if (!label)
        return null;
    const width = label.widthMm / scale;
    const height = label.heightMm / scale;
    const [low, high] = shape.label;
    const middle = (low + high) / 2;
    const paperWidth = Math.max(half * 1.56, width + half * 0.16);
    const wraps = paperWidth > 2 * half - 1;
    const paperHeight = Math.max(high - low, height + half * 0.3);
    return {
        x: -width / 2,
        y: -middle - height / 2,
        width,
        height,
        paperX: wraps ? -half - 2 : -paperWidth / 2,
        paperY: -middle - paperHeight / 2,
        paperWidth: wraps ? 2 * half + 4 : paperWidth,
        paperHeight,
    };
});
const box = $derived.by(() => {
    const halfWidth = (space?.halfWidth ?? half) + 3;
    const height = space?.height ?? shape.height;
    return `${-halfWidth} ${-height - 2} ${halfWidth * 2} ${height + 3}`;
});
