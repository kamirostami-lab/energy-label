<!--
  The label so far, beside every step: the container divided into its servings, the statement as
  the API draws it (an image, never artwork), three figures, and what is missing or finished.
-->
<script lang="ts">
  import type { PanelMetrics, StatementValues } from '@energy-panel/panel';
  import { DRINKS, vesselFor } from '$lib/drinks';
  import { parseNumber, type FormState } from '$lib/request';
  import { packageWordOf, servingOf, widthOf, type Check, type StepId } from '$lib/steps';
  import Ruler from './Ruler.svelte';
  import Vessel from './Vessel.svelte';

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
</script>

<aside aria-label="Your label so far">
  <div class="glass">
    <Vessel {kind} {drink} {totalMl} {servingMl} marks={!onLabel} {label} />
  </div>

  <div class="sheet">
    <h2>{name.trim() ? `Statement for ${name.trim()}` : 'Your statement'}</h2>
    <figure
      class="art"
      class:dark={form.colour === 'white' && preview && !actualSize}
      aria-busy={loading}
    >
      <div bind:clientWidth={sheetWidth}>
        {#if preview && actualSize}
          <div class="scroll">
            <div class="measured">
              <span></span>
              <Ruler lengthMm={preview.widthMm} zoom={1} />
              <Ruler lengthMm={preview.heightMm} zoom={1} orientation="vertical" />
              <img
                {src}
                alt="Preview of the energy statement. {statement?.description ?? ''}"
                style:width="{preview.widthMm}mm"
                style:height="{preview.heightMm}mm"
              />
            </div>
          </div>
        {:else if preview}
          <img
            class="enlarged"
            {src}
            alt="Preview of the energy statement. {statement?.description ?? ''}"
          />
        {:else}
          <div class="blank" aria-hidden="true">
            <p class="title">{wording.title}</p>
            <p>{wording.servingsPer.replace('{package}', word)}: …</p>
            <p>{wording.servingSize}: {serving}</p>
            <div class="columns">
              <span></span>
              {#each wording.headings as heading (heading)}
                <span>{heading}</span>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </figure>
    {#if size}
      <p class="size">
        <span>Prints at {size}</span>
        <button type="button" class="link" onclick={() => (actualSize = !actualSize)}>
          {actualSize ? 'Enlarge' : 'Show actual size'}
        </button>
      </p>
    {/if}
    {#if actualSize && preview}
      <p class="size">Screens differ. Print the proof at 100% to measure it.</p>
    {/if}
    <dl>
      {#each figures as figure (figure.name)}
        <div>
          <dt>{figure.name}</dt>
          <dd>
            {figure.value ?? '–'}
            {#if figure.value && figure.unit}
              <small>{figure.unit}</small>
            {/if}
          </dd>
        </div>
      {/each}
    </dl>
  </div>

  <div class="checks" role="status">
    <ul>
      {#each checks as check (check.text)}
        <li class={check.kind}>
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="8.2" />
            {#if check.kind === 'done'}
              <path d="M5 9.3l2.8 2.8L13 6.4" />
            {:else if check.kind !== 'missing'}
              <path d="M9 4.8v5M9 12.2v1" />
            {/if}
          </svg>
          <span>{check.text}</span>
        </li>
      {:else}
        <li>Checking…</li>
      {/each}
    </ul>
  </div>
  {#if error}
    <p class="msg block failed" role="alert">{error}</p>
  {/if}
</aside>

<style>
  aside {
    display: grid;
    grid-template-columns: minmax(0, 38fr) minmax(0, 62fr);
    grid-template-rows: 1fr auto;
    min-height: 612px;
    border-radius: 22px;
    background: var(--ground);
    overflow: hidden;
  }
  .glass {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 34px 0 26px 26px;
  }
  .glass :global(svg) {
    width: 100%;
    height: 520px;
  }
  .sheet {
    display: flex;
    flex-direction: column;
    padding: 34px 34px 26px 14px;
  }
  h2 {
    font-size: 14px;
    letter-spacing: 0;
    color: var(--drink);
  }
  .art {
    margin-top: 14px;
    padding: 18px;
    border-radius: 4px;
    background: #fff;
  }
  .art.dark {
    background: #333;
  }
  .enlarged {
    display: block;
    width: 100%;
    height: auto;
  }
  .scroll {
    overflow: auto;
  }
  .measured {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: start;
    gap: 1mm;
    padding: 0 3mm 1.5mm 0;
  }
  .measured img {
    display: block;
  }
  .blank {
    container-type: inline-size;
    border: 1px solid #15161a;
    color: #15161a;
  }
  .blank p,
  .columns {
    padding: 0 1.8cqw;
    font:
      4.5cqw/1.22 Arial,
      Helvetica,
      sans-serif;
  }
  .blank .title {
    padding-top: 1.6cqw;
    text-align: center;
  }
  .columns {
    display: grid;
    grid-template-columns: 19% 1fr 1fr;
    margin-top: 1.6cqw;
    padding-top: 1.6cqw;
    padding-bottom: 9cqw;
    border-top: 1px solid #15161a;
  }
  .size {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 12px;
    margin-top: 6px;
    font-size: 13px;
    color: var(--muted);
  }
  .size .link {
    min-height: 32px;
    font-size: 13px;
    color: var(--ink);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0 18px;
    margin-top: auto;
    padding-top: 26px;
  }
  dl div {
    padding-top: 9px;
    border-top: 2px solid var(--drink);
  }
  dt {
    min-height: 34px;
    font-size: 13px;
    line-height: 1.3;
    color: var(--muted);
  }
  dd {
    font-size: 25px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  dd small {
    font-size: 13.5px;
    font-weight: 500;
    letter-spacing: 0;
  }
  .checks {
    grid-column: 1 / 3;
    padding: 0 34px 24px;
    font-size: 13.5px;
    line-height: 1.45;
  }
  li {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr);
    gap: 10px;
    padding: 5px 0;
  }
  li:not([class]) {
    display: block;
  }
  li svg {
    width: 18px;
    height: 18px;
    margin-top: 1px;
    fill: none;
    stroke: var(--drink);
    stroke-width: 1.6;
  }
  .done circle {
    fill: var(--drink);
  }
  .done path {
    stroke: #fff;
    stroke-width: 2;
  }
  .look circle {
    fill: #ffd21f;
    stroke: #ffd21f;
  }
  .look path {
    stroke: #15161a;
    stroke-width: 2;
  }
  .stop circle {
    fill: var(--block);
    stroke: var(--block);
  }
  .stop path {
    stroke: #fff;
    stroke-width: 2;
  }
  .failed {
    grid-column: 1 / 3;
    margin: 0 34px 24px;
  }

  @media (max-width: 1080px) {
    aside {
      grid-template-columns: minmax(0, 1fr);
      min-height: 0;
    }
    .glass {
      padding: 26px 26px 0;
    }
    .glass :global(svg) {
      height: 280px;
    }
    .sheet {
      padding: 22px 24px;
    }
    .checks {
      grid-column: 1 / 2;
      padding: 0 24px 20px;
    }
    .failed {
      grid-column: 1 / 2;
      margin: 0 24px 20px;
    }
  }

  /* On a phone the label stands above the step, so it is kept to a third of the screen. */
  @media (max-width: 760px) {
    /* Too small to read here; the servings stand beside the drawing. */
    .glass :global(text) {
      display: none;
    }
    aside {
      grid-template-columns: 86px minmax(0, 1fr);
      border-radius: 16px;
    }
    .glass {
      padding: 14px 0 14px 12px;
    }
    .glass :global(svg) {
      height: 164px;
    }
    .sheet {
      padding: 14px 14px 14px 10px;
    }
    h2 {
      display: none;
    }
    .art {
      margin-top: 0;
      padding: 9px;
    }
    .size {
      margin-top: 2px;
      font-size: 12px;
    }
    .size .link {
      min-height: 28px;
      font-size: 12px;
    }
    dl {
      gap: 0 10px;
      padding-top: 8px;
    }
    dl div {
      padding-top: 5px;
      border-top-width: 1.5px;
    }
    dt {
      min-height: 0;
      font-size: 11.5px;
    }
    dd {
      font-size: 17px;
    }
    dd small {
      font-size: 11.5px;
    }
    .checks {
      grid-column: 1 / 3;
      padding: 8px 14px;
      border: 1px solid var(--line);
      border-top: 0;
      border-radius: 0 0 16px 16px;
      background: #fff;
      font-size: 13px;
    }
    .failed {
      grid-column: 1 / 3;
      margin: 12px;
    }
  }
</style>
