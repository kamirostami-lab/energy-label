<!-- The first screen: what the statement is, at the size it prints, and the way in. -->
<script lang="ts">
  import type { GeneratorConfig, GeneratorExample } from '@energy-panel/api/config';
  import { longDate } from '$lib/account';
  import { readScreen, screen } from '$lib/screen.svelte';
  import { onMount, type Snippet } from 'svelte';
  import Arrow from './Arrow.svelte';
  import Sheet from './Sheet.svelte';
  import TrueSize from './TrueSize.svelte';

  interface Props {
    config: GeneratorConfig;
    example: GeneratorExample;
    /** The price of one label's files, such as "A$12". */
    price: string;
    /** Payments are switched on. Null until the server has answered. */
    selling: boolean | null;
    /** A label has been started and is still here. */
    started: boolean;
    onopen: () => void;
    onnew: () => void;
    /** A message above everything else. */
    children?: Snippet;
  }
  let { config, example, price, selling, started, onopen, onnew, children }: Props = $props();

  let trueSize = $state<TrueSize | null>(null);
  onMount(readScreen);

  const src = $derived(`data:image/png;base64,${example.png}`);
  const from = $derived(longDate(config.complianceDate));

  function open(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // a new tab
    event.preventDefault();
    onopen();
  }
</script>

<div class="first">
  <div class="title">
    {@render children?.()}
    <h1>Your energy statement, at the size it prints</h1>
  </div>
  <figure style:--screen="{screen.pxPerMm}px">
    <Sheet {src} alt={example.description} widthMm={example.widthMm} heightMm={example.heightMm} />
    <figcaption>
      <span class="narrow">Example, a 750 mL wine</span>
      <span class="wide">Example, enlarged here. It prints {example.widthMm} mm wide.</span>
      <button type="button" class="link" onclick={() => trueSize?.open()}>
        Check it on your bottle
      </button>
    </figcaption>
  </figure>
  <div class="words">
    <p>
      Alcoholic drinks packaged from {from} must carry this statement in Australia and New Zealand.
    </p>
    <a class="primary" href="/#numbers" onclick={open}>
      {started ? 'Continue your label' : 'Enter your numbers'}
      <Arrow />
    </a>
    {#if started}
      <button type="button" class="link" onclick={onnew}>Start a new label</button>
    {/if}
  </div>
</div>
<TrueSize
  bind:this={trueSize}
  {src}
  alt={example.description}
  widthMm={example.widthMm}
  heightMm={example.heightMm}
/>

<div class="three">
  <section>
    <h2>You enter four numbers</h2>
    <p>
      Alcohol, volume, serving size and energy. The energy comes from your laboratory report or from
      the free FSANZ calculator.
    </p>
  </section>
  <section>
    <h2>You get files for your printer</h2>
    <p>
      SVG and PDF files to place on the label, and an A4 proof that shows the statement at its
      printed size.
    </p>
  </section>
  <section>
    <h2>You pay when it is ready to print</h2>
    <p>
      Making a statement, checking it and downloading a preview is free. The files for one label
      cost {price}, including GST.
      {#if selling === false}
        Payments are not open yet.
      {/if}
      <a href="/billing">See all prices</a>
    </p>
  </section>
  <section>
    <h2>Keep it on your phone</h2>
    <p>
      In the menu of your browser, choose “Install app” or “Add to Home Screen”. Energy Panel then
      opens like any other app.
    </p>
  </section>
</div>

<style>
  .first {
    display: grid;
    grid-template: 1fr auto / minmax(0, 5fr) minmax(0, 7fr);
    height: 100svh;
    min-height: 640px;
    max-height: 1100px;
    margin-top: calc(-1 * var(--bar));
  }
  .title {
    padding: calc(var(--bar) + 32px) var(--gutter) 24px;
  }
  h1 {
    max-width: 8.4em;
    font-size: clamp(52px, 5.7vw, 92px);
    line-height: 0.98;
    letter-spacing: -0.022em;
  }
  figure {
    --mm: min(0.92vw, 15px);
    position: relative;
    grid-area: 1 / 2 / 3 / 3;
    display: grid;
    place-items: center;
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
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: 15px;
  }
  figcaption .link {
    min-height: 44px;
  }
  .narrow {
    display: none;
  }
  .words {
    display: grid;
    gap: 26px;
    justify-items: start;
    padding: 0 var(--gutter) 40px;
    font-size: 17px;
  }
  .words p {
    max-width: 26em;
  }
  .words .primary {
    width: 100%;
    max-width: 380px;
  }
  .three {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 40px;
    padding: 88px var(--gutter) 0;
  }
  .three section {
    padding-top: 16px;
    border-top: 1px solid var(--ink);
  }
  .three h2 {
    max-width: 10em;
  }
  .three p {
    max-width: 34ch;
    margin-top: 14px;
    color: var(--mid);
  }
  .three a {
    color: var(--ink);
    white-space: nowrap;
  }

  @media (max-width: 1199px) {
    .three {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  /* A phone: the title, the statement at its printed size, and the way in at the bottom. */
  @media (max-width: 899px) {
    .first {
      display: flex;
      flex-direction: column;
      height: auto;
      min-height: calc(100svh - var(--bar));
      max-height: none;
      margin-top: 0;
    }
    .title {
      padding: 18px var(--gutter) 26px;
    }
    h1 {
      max-width: none;
      font-size: clamp(36px, 10.8vw, 56px);
      line-height: 1.03;
    }
    figure {
      --mm: min(var(--screen), calc((100vw - 48px) / 54.8));
      flex: 1;
      min-height: 320px;
      padding-bottom: 34px;
    }
    figcaption {
      right: var(--gutter);
      bottom: 6px;
      left: var(--gutter);
      font-size: 14px;
    }
    .narrow {
      display: inline;
    }
    .wide {
      display: none;
    }
    .words {
      gap: 18px;
      padding: 20px var(--gutter);
      font-size: 16px;
    }
    .words .primary {
      max-width: none;
    }
    .three {
      grid-template-columns: minmax(0, 1fr);
      gap: 34px;
      padding-top: 52px;
    }
    .three p {
      max-width: 44ch;
      margin-top: 10px;
    }
  }
  @media (max-width: 899px) and (max-height: 760px) {
    .title {
      padding: 6px var(--gutter) 16px;
    }
    figure {
      min-height: 256px;
    }
    .words {
      gap: 12px;
      padding: 14px var(--gutter);
    }
  }
</style>
