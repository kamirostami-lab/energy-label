<!-- The first screen: what the statement is, who needs it, and six drinks to start from. -->
<script lang="ts">
  import type { GeneratorConfig, GeneratorExample } from '@energy-panel/api/config';
  import type { BeverageTypeId } from '@energy-panel/panel';
  import { DRINKS, vesselFor } from '$lib/drinks';
  import Arrow from './Arrow.svelte';
  import Vessel from './Vessel.svelte';

  interface Props {
    config: GeneratorConfig;
    example: GeneratorExample;
    /** The price of one label's files, such as "A$12". */
    price: string;
    /** Payments are switched on. Null until the server has answered. */
    selling: boolean | null;
    onchoose: (id: BeverageTypeId) => void;
  }
  let { config, example, price, selling, onchoose }: Props = $props();

  // All six are drawn at one scale.
  const SPACE = { halfWidth: 56, height: 300 };
  const intro = $derived.by(() => {
    const from = new Date(`${config.complianceDate}T00:00:00Z`).toLocaleDateString('en-AU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return (
      `Alcoholic drinks packaged from ${from} must carry this statement in Australia and New Zealand. ` +
      'Enter three numbers about your drink. Energy Panel draws the statement in the format the ' +
      'Food Standards Code sets, ready for your printer.'
    );
  });

  function choose(event: MouseEvent, id: BeverageTypeId) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // a new tab
    event.preventDefault();
    onchoose(id);
  }
</script>

<div class="hello">
  <div>
    <h1>The energy statement for your drink label</h1>
    <p>{intro}</p>
  </div>
  <figure>
    <figcaption>An example of the finished statement</figcaption>
    <img src="data:image/png;base64,{example.png}" alt={example.description} />
  </figure>
</div>

<h2 class="ask">What are you labelling?</h2>
<ul class="drinks">
  {#each config.beverageTypes as type (type.id)}
    {@const drink = DRINKS[type.id]}
    <li>
      <a
        href="/?drink={type.id}#drink"
        style:background={drink.ground}
        onclick={(event) => choose(event, type.id)}
      >
        <Vessel
          kind={vesselFor(type.id, type.packageWord)}
          {drink}
          totalMl={drink.usual.ml}
          servingMl={drink.usual.serving}
          space={SPACE}
        />
        <strong style:color={drink.ink}>{type.label}</strong>
        <span class="line">{drink.usual.line}</span>
        <span class="arrow"><Arrow /></span>
      </a>
    </li>
  {/each}
</ul>

<div class="three">
  <section>
    <h2>You enter</h2>
    <ul>
      <li><b>Alcohol</b> as a percentage</li>
      <li><b>Volume</b> of the bottle, can or cask</li>
      <li><b>Energy</b> in kJ per 100 mL, from your laboratory or the free FSANZ calculator</li>
    </ul>
  </section>
  <section>
    <h2>You get</h2>
    <ul>
      <li><b>SVG and PDF</b> files that your designer or printer places on the label</li>
      <li><b>An A4 proof</b> that shows the statement at its printed size</li>
    </ul>
  </section>
  <section>
    <h2>It costs</h2>
    <ul>
      <li><b>Free</b> to make a statement, check it and download a preview</li>
      <li><b>{price}</b> for one set of print-ready files, including GST</li>
      {#if selling === false}
        <li>Payments are not open yet.</li>
      {/if}
    </ul>
    <a class="secondary" href="/billing">See all prices</a>
  </section>
</div>

<style>
  .hello {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 20px 56px;
    align-items: center;
    padding-top: 40px;
  }
  h1 {
    max-width: 15ch;
    font-size: 44px;
    line-height: 1.04;
    letter-spacing: -0.032em;
  }
  .hello p {
    max-width: 52ch;
    margin-top: 18px;
    font-size: 16px;
    color: var(--muted);
  }
  figure {
    padding-top: 12px;
    border-top: 2px solid var(--ink);
    font-size: 13px;
    color: var(--muted);
  }
  figure img {
    display: block;
    width: 100%;
    height: auto;
    margin-top: 12px;
  }
  .ask {
    margin-top: 40px;
    font-size: 17px;
  }
  .drinks {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
    margin-top: 16px;
  }
  .drinks a {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 352px;
    padding: 18px 16px 16px;
    border-radius: 18px;
    text-decoration: none;
  }
  .drinks a:hover {
    outline: 2px solid var(--ink);
  }
  .drinks a > :global(svg) {
    width: 100%;
    height: 256px;
    margin: auto 0 16px;
  }
  strong {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }
  .line {
    min-height: 35px;
    margin-top: 2px;
    padding-right: 36px;
    font-size: 13px;
    line-height: 1.35;
    color: var(--muted);
  }
  .arrow {
    position: absolute;
    right: 14px;
    bottom: 18px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--ink);
    color: #fff;
  }
  .three {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px 48px;
    margin-top: 64px;
  }
  .three h2 {
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 2px solid var(--ink);
    font-size: 17px;
  }
  .three li {
    padding: 4px 0;
  }
  b {
    font-weight: 600;
  }
  .three .secondary {
    margin-top: 14px;
  }

  @media (max-width: 1080px) {
    .drinks {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .drinks a {
      height: 300px;
    }
    .drinks a > :global(svg) {
      height: 204px;
    }
  }
  @media (max-width: 760px) {
    .hello {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
      padding-top: 18px;
    }
    h1 {
      font-size: 31px;
    }
    .hello p {
      margin-top: 12px;
      font-size: 15px;
    }
    figure {
      display: grid;
      grid-template-columns: 78px minmax(0, 1fr);
      gap: 14px;
      align-items: start;
      padding-top: 10px;
      font-size: 12.5px;
      line-height: 1.35;
    }
    figure img {
      margin-top: 2px;
    }
    .ask {
      margin-top: 24px;
      font-size: 16px;
    }
    .drinks {
      gap: 8px;
      margin-top: 12px;
    }
    .drinks a {
      height: 206px;
      padding: 12px 11px 11px;
      border-radius: 14px;
    }
    .drinks a > :global(svg) {
      height: 122px;
      margin-bottom: 10px;
    }
    strong {
      font-size: 14px;
    }
    .line {
      min-height: 33px;
      padding-right: 0;
      font-size: 12px;
    }
    .arrow {
      top: 9px;
      right: 9px;
      bottom: auto;
      width: 24px;
      height: 24px;
    }
    .three {
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
      margin-top: 44px;
    }
  }
</style>
