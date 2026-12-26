<!--
  The statement beside every step, as the API draws it (an image, never artwork). While the numbers
  are entered it stands large on white, with the place each number prints at; then it stands on the
  red as the sheet it will be printed on.
-->
<script lang="ts">
  import type { GeneratorConfig } from '@energy-panel/api/config';
  import { parseNumber, type FormState } from '$lib/request';
  import { readScreen, screen } from '$lib/screen.svelte';
  import { packageWordOf, servingOf, widthOf, type StepId } from '$lib/steps';
  import { onMount } from 'svelte';
  import Blank from './Blank.svelte';
  import Sheet from './Sheet.svelte';
  import TrueSize from './TrueSize.svelte';

  interface Spot {
    left: number;
    right: number;
    bottom: number;
  }
  interface Props {
    form: FormState;
    step: StepId;
    statement: {
      description: string | null;
      partial: { servings: string | null; standardDrinks: string | null };
    } | null;
    preview: {
      png: string;
      widthMm: number;
      heightMm: number;
      spots: Partial<Record<string, Spot>>;
    } | null;
    /** The words of an empty statement, from the rules file. */
    wording: GeneratorConfig['wording'];
    loading: boolean;
    /** CSS pixels a millimetre of the statement takes on this screen. */
    pxPerMm: number;
  }
  let { form, step, statement, preview, wording, loading, pxPerMm = $bindable() }: Props = $props();

  let trueSize = $state<TrueSize | null>(null);
  let proofWidth = $state(0);
  let fieldWidth = $state(0);
  let fieldHeight = $state(0);
  /** Chosen with the button under the sheet; until then a phone shows the printed size. */
  let chosen = $state<boolean | null>(null);

  onMount(readScreen);

  const src = $derived(preview ? `data:image/png;base64,${preview.png}` : '');
  const alt = $derived(`Preview of the energy statement. ${statement?.description ?? ''}`);
  const dark = $derived(form.colour === 'white');
  const entered = (value: number | null) => (value !== null && value > 0 ? String(value) : null);

  const width = $derived(preview?.widthMm ?? (widthOf(form) || 50));
  const height = $derived(preview?.heightMm ?? width * 0.43);
  const narrow = $derived(fieldWidth < 600);
  /** The largest the sheet can be, with its margins and crop marks. */
  const fit = $derived(
    Math.min(
      (fieldWidth - 48) / (width + 4.8),
      narrow ? Number.POSITIVE_INFINITY : (fieldHeight - 190) / (height + 4.8),
    ),
  );
  const actual = $derived(chosen ?? narrow);
  const shown = $derived(
    fieldWidth === 0 ? screen.pxPerMm : Math.max(1, actual ? Math.min(screen.pxPerMm, fit) : fit),
  );
  const mm = (value: number) => String(Math.round(value * 10) / 10);
  const caption = $derived.by(() => {
    const size = `${mm(width)} × ${mm(height)} mm`;
    if (!preview) return `It prints ${mm(width)} mm wide.`;
    if (Math.abs(shown - screen.pxPerMm) < 0.01) return `Shown at its printed size, ${size}.`;
    return `${shown > screen.pxPerMm ? 'Enlarged here' : 'Reduced here'}. It prints at ${size}.`;
  });

  // The image is asked for at the size it is shown, so it stays sharp when it is enlarged.
  $effect(() => {
    if (step === 'numbers') {
      const wide = widthOf(form);
      if (proofWidth > 0 && wide) pxPerMm = Math.ceil((proofWidth / wide) * 2) / 2;
    } else if (fieldWidth > 0) {
      pxPerMm = Math.ceil(shown * 2) / 2;
    }
  });
</script>

{#snippet blank()}
  <Blank
    {wording}
    word={packageWordOf(form) || '…'}
    servings={statement?.partial.servings ?? null}
    serving={entered(servingOf(form))}
    drinks={statement?.partial.standardDrinks ?? null}
    energy={entered(parseNumber(form.kj))}
  />
{/snippet}

{#if step === 'numbers'}
  <figure class="proof" class:dark={dark && preview} aria-busy={loading}>
    <div bind:clientWidth={proofWidth}>
      {#if preview}
        <img {src} {alt} />
        {#each Object.entries(preview.spots) as [field, spot] (field)}
          {#if spot}
            <span
              data-spot={field}
              style:left="{spot.left}%"
              style:width="{spot.right - spot.left}%"
              style:height="{spot.bottom}%"
            ></span>
          {/if}
        {/each}
      {:else}
        {@render blank()}
      {/if}
    </div>
  </figure>
{:else}
  <figure
    class="field"
    aria-busy={loading}
    bind:clientWidth={fieldWidth}
    bind:clientHeight={fieldHeight}
    style:--mm="{shown}px"
  >
    {#if preview}
      <Sheet {src} {alt} widthMm={width} heightMm={height} {dark} />
    {:else}
      <Sheet widthMm={width} heightMm={height} children={blank} />
    {/if}
    <figcaption>
      <span>{caption}</span>
      {#if preview}
        <span class="tools">
          {#if !narrow}
            <button type="button" class="link" onclick={() => (chosen = !actual)}>
              {actual ? 'Enlarge' : 'Show actual size'}
            </button>
          {/if}
          <button type="button" class="link" onclick={() => trueSize?.open()}>
            Check it on your bottle
          </button>
        </span>
      {/if}
    </figcaption>
  </figure>
  {#if preview}
    <TrueSize bind:this={trueSize} {src} {alt} widthMm={width} heightMm={height} {dark} />
  {/if}
{/if}

<style>
  .proof > div {
    position: relative;
  }
  .proof.dark {
    background: #262322;
  }
  .proof img {
    display: block;
    width: 100%;
    height: auto;
  }
  .proof div > span {
    position: absolute;
    top: 0;
    pointer-events: none;
  }
  .field {
    position: relative;
    display: grid;
    place-items: center;
    height: 100%;
    background: var(--red);
    color: #fff;
    overflow: hidden;
  }
  figcaption {
    position: absolute;
    right: 32px;
    bottom: 16px;
    left: 32px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 24px;
    font-size: 15px;
  }
  .tools {
    display: flex;
    gap: 24px;
  }
  .tools .link {
    min-height: 44px;
  }
  @media (max-width: 899px) {
    .field {
      height: auto;
      padding: 18px 0 14px;
    }
    figcaption {
      position: static;
      width: 100%;
      padding: 0 20px;
      font-size: 14px;
    }
  }
</style>
