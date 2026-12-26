export {};
  let {
    lengthMm,
    zoom,
    orientation = 'horizontal',
  }: { lengthMm: number; zoom: number; orientation?: 'horizontal' | 'vertical' } = $props();

  const DEPTH = 6;
  const span = $derived(Math.ceil(lengthMm));
  const ticks = $derived(
    Array.from({ length: span + 1 }, (_, mm) => ({
      at: mm * zoom,
      size: mm % 10 === 0 ? 3.2 : mm % 5 === 0 ? 2.2 : 1.2,
      label: mm % 10 === 0 ? String(mm) : null,
    })),
  );
  const extent = $derived(span * zoom);
