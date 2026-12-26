export {};
  import type { PanelMetrics, StatementValues } from '@energy-panel/panel';
  import { DRINKS, vesselFor } from '$lib/drinks';
  import { parseNumber, type FormState } from '$lib/request';
  import { packageWordOf, servingOf, widthOf, type Check, type StepId } from '$lib/steps';
  import Ruler from '$lib/components/Ruler.svelte';
  import Vessel from '$lib/components/Vessel.svelte';

  interface Props {
    form: FormState;
    step: StepId;
    name: string;
    statement: {
      values: StatementValues | null;
      metrics: PanelMetrics | null;
      description: string | null;
    } | null;
    preview: { png: string; widthMm: number; heightMm: number } | null;
    /** The words of an empty statement, from the rules file. */
    wording: { title: string; servingsPer: string; servingSize: string; headings: string[] };
    checks: Check[];
    error: string | null;
    loading: boolean;
    /** CSS pixels a millimetre of the panel takes on this screen. */
    pxPerMm: number;
  }
  let {
    form,
    step,
    name,
    statement,
    preview,
    wording,
    checks,
    error,
    loading,
    pxPerMm = $bindable(),
  }: Props = $props();

  const PX_PER_MM = 96 / 25.4;
  let sheetWidth = $state(0);
  let actualSize = $state(false);

  const drink = $derived(DRINKS[form.beverage]);
  const kind = $derived(vesselFor(form.beverage, form.packageWord));
  const totalMl = $derived(parseNumber(form.packageMl));
  const servingMl = $derived(servingOf(form));
  const onLabel = $derived(step === 'panel' || step === 'files');
  const src = $derived(preview ? `data:image/png;base64,${preview.png}` : '');
  const label = $derived(
    onLabel && preview
      ? {
          src,
          widthMm: preview.widthMm,
          heightMm: preview.heightMm,
          dark: form.colour === 'white',
        }
      : null,
  );
  const figures = $derived.by(() => {
    const shown = statement?.values?.display;
    return [
      { name: 'Servings', value: shown?.servingsPerPackage, unit: '' },
      { name: 'Energy per serving', value: shown?.energyPerServingKj, unit: 'kJ' },
      { name: 'Standard drinks', value: shown?.totalStandardDrinks, unit: '' },
    ];
  });
  const oneDecimal = (value: number) => String(Math.round(value * 10) / 10);
  const size = $derived(
    preview && `${oneDecimal(preview.widthMm)} × ${oneDecimal(preview.heightMm)} mm`,
  );
  const word = $derived(packageWordOf(form) || '…');
  const serving = $derived(servingMl ? `${servingMl} mL` : '…');

  // The image is asked for at the size it is shown, so it stays sharp when it is enlarged.
  $effect(() => {
    const width = widthOf(form);
    if (actualSize) pxPerMm = PX_PER_MM;
    else if (sheetWidth > 0 && width) pxPerMm = Math.ceil((sheetWidth / width) * 2) / 2;
  });
