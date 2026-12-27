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
    grid-template-columns: minmax(0, 36fr) minmax(0, 64fr);
    grid-template-rows: 1fr auto;
    gap: 36px 24px;
    min-height: min(720px, max(620px, calc(100vh - 120px)));
    padding: 44px;
    border-radius: var(--round);
    background: var(--ground);
  }
  .glass {
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .glass :global(svg) {
    width: 100%;
    height: 100%;
    max-height: 560px;
  }
  .sheet {
    display: flex;
    flex-direction: column;
  }
  h2 {
    font-size: var(--text);
    letter-spacing: 0;
    color: var(--drink);
  }
  .art {
    margin-top: 16px;
    padding: 20px;
    border-radius: 6px;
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
      4.5cqw/1.22 'IBM Plex Sans',
      Arial,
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
    gap: 0 16px;
    margin-top: 8px;
    font-size: var(--note);
  }
  .size .link {
    min-height: 36px;
  }
  /* The three figures, a line each, down to the ground the container stands on. */
  dl {
    margin-top: auto;
    padding-top: 24px;
  }
  dl div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 0;
    border-top: 1px solid color-mix(in srgb, var(--ground), var(--drink) 28%);
  }
  dl div:last-child {
    padding-bottom: 0;
  }
  dd {
    font-size: 34px;
    line-height: 1.15;
    letter-spacing: -0.03em;
    white-space: nowrap;
  }
  dd small {
    font-size: var(--text);
    letter-spacing: 0;
  }
  .checks {
    grid-column: 1 / 3;
    font-size: 16px;
  }
  li {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr);
    gap: 12px;
    padding: 5px 0;
  }
  li:not([class]) {
    display: block;
  }
  li svg {
    width: 20px;
    height: 20px;
    margin-top: 2px;
    fill: none;
    stroke: var(--drink);
    stroke-width: 1.4;
  }
  .done circle {
    fill: var(--drink);
  }
  .done path {
    stroke: #fff;
    stroke-width: 1.8;
  }
  .look circle {
    fill: #ffd21f;
    stroke: #ffd21f;
  }
  .look path {
    stroke: #15161a;
    stroke-width: 1.8;
  }
  .stop circle {
    fill: var(--block);
    stroke: var(--block);
  }
  .stop path {
    stroke: #fff;
    stroke-width: 1.8;
  }
  .failed {
    grid-column: 1 / 3;
    margin: 0;
    background: #fff;
  }

  @media (max-width: 1080px) {
    aside {
      grid-template-columns: minmax(0, 1fr);
      gap: 28px;
      min-height: 0;
      padding: 28px;
    }
    .glass :global(svg) {
      height: 280px;
    }
    .checks,
    .failed {
      grid-column: 1 / 2;
    }
  }

  /* On a phone the label stands above the questions: the container, the statement and one line. */
  @media (max-width: 760px) {
    /* Too small to read here; the servings stand on the statement. */
    .glass :global(text) {
      display: none;
    }
    aside {
      grid-template-columns: 64px minmax(0, 1fr);
      gap: 18px 16px;
      padding: 20px;
    }
    .glass :global(svg) {
      height: 156px;
    }
    .sheet {
      justify-content: center;
    }
    h2,
    dl {
      display: none;
    }
    .art {
      margin-top: 0;
      padding: 10px;
    }
    .size {
      margin-top: 4px;
      font-size: 14px;
    }
    .checks {
      grid-column: 1 / 3;
      font-size: var(--note);
    }
    li {
      padding: 2px 0;
    }
    .failed {
      grid-column: 1 / 3;
    }
  }
</style>
