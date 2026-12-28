<!-- The first screen: what the statement is, who needs it, and six drinks to start from. -->
<script lang="ts">
  import type { GeneratorConfig, GeneratorExample } from '@energy-panel/api/config';
  import type { BeverageTypeId } from '@energy-panel/panel';
  import { longDate } from '$lib/account';
  import { DRINKS, vesselFor } from '$lib/drinks';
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
  const SPACE = { halfWidth: 50, height: 300 };
  const intro = $derived(
    `Alcoholic drinks packaged from ${longDate(config.complianceDate)} must carry this statement in ` +
      'Australia and New Zealand. Enter three numbers about your drink, and Energy Panel sets it in ' +
      'the format of the Food Standards Code.',
  );
  const offer = $derived(
    'For one set of print-ready files, including GST.' +
      (selling === false ? ' Payments are not open yet.' : ''),
  );

  function choose(event: MouseEvent, id: BeverageTypeId) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // a new tab
    event.preventDefault();
    onchoose(id);
  }
</script>

<div class="hello">
  <h1>The energy statement for your drink label</h1>
  <p>{intro}</p>
</div>

<h2 class="ask">What are you labelling?</h2>
<ul class="drinks">
  {#each config.beverageTypes as type (type.id)}
    {@const drink = DRINKS[type.id]}
    <li style:--band-alt={drink.bandAlt} style:--ground={drink.ground}>
      <a href="/?drink={type.id}" onclick={(event) => choose(event, type.id)}>
        <strong style:color={drink.ink}>{type.label}</strong>
        <span class="line">{drink.usual.line}</span>
        <Vessel
          kind={vesselFor(type.id, type.packageWord)}
          {drink}
          totalMl={drink.usual.ml}
          servingMl={drink.usual.serving}
          space={SPACE}
        />
      </a>
    </li>
  {/each}
</ul>

<div class="result">
  <div>
    <h2>The finished statement</h2>
    <p>
      Energy Panel works out the servings, the standard drinks and the energy in one serving. You
      get SVG and PDF files to place on the label, and an A4 proof that shows the statement at its
      printed size.
    </p>
  </div>
  <figure>
    <img src="data:image/png;base64,{example.png}" alt={example.description} />
    <figcaption>Example for a 750 mL bottle of wine</figcaption>
  </figure>
</div>

<div class="facts">
  <section>
    <h2>What you need</h2>
    <dl>
      <div>
        <dt>Alcohol</dt>
        <dd>As a percentage, from your label or laboratory report</dd>
      </div>
      <div>
        <dt>Volume</dt>
        <dd>Of the whole bottle, can or cask</dd>
      </div>
      <div>
        <dt>Energy</dt>
        <dd>In kJ per 100 mL, from your laboratory or the free FSANZ calculator</dd>
      </div>
    </dl>
  </section>
  <section>
    <h2>What it costs</h2>
    <dl>
      <div>
        <dt>Free</dt>
        <dd>To make a statement, check it and download a preview</dd>
      </div>
      <div>
        <dt>{price}</dt>
        <dd>{offer}</dd>
      </div>
    </dl>
    <a class="secondary" href="/billing">See all prices</a>
  </section>
</div>

<style>
  .hello {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 24px 64px;
    align-items: end;
    padding-top: 56px;
  }
  h1 {
    max-width: 9.6em;
    font-size: var(--display);
    line-height: 1.02;
    letter-spacing: -0.038em;
  }
  .hello p {
    max-width: 30em;
    padding-bottom: 6px;
    font-size: 19px;
  }
  .ask {
    margin-top: 80px;
  }
  /* One shelf: six fields of colour, and every container on the same ground. */
  .drinks {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    margin-top: 24px;
    border-radius: var(--round);
    overflow: hidden;
  }
  .drinks a {
    display: flex;
    flex-direction: column;
    height: 448px;
    padding: 24px 20px 28px 24px;
    background: var(--ground);
    text-decoration: none;
  }
  .drinks a:hover {
    background: color-mix(in srgb, var(--ground), var(--band-alt) 28%);
  }
  .drinks a:focus-visible {
    outline-offset: -5px;
    border-radius: var(--round);
  }
  .drinks a > :global(svg) {
    width: 100%;
    height: 288px;
    margin-top: auto;
  }
  strong {
    font-size: 20px;
    line-height: 1.2;
    letter-spacing: -0.015em;
  }
  .line {
    max-width: 9em;
    margin-top: 6px;
    font-size: var(--note);
    line-height: 1.35;
  }
  .result {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 32px 64px;
    align-items: center;
    margin-top: 128px;
  }
  .result h2,
  .facts h2 {
    font-size: var(--title);
    line-height: 1.08;
    letter-spacing: -0.03em;
  }
  .result p {
    max-width: 30em;
    margin-top: 24px;
  }
  figure {
    padding: 64px 72px 28px;
    border-radius: var(--round);
    background: var(--ground);
  }
  figure img {
    display: block;
    width: 100%;
    height: auto;
    background: #fff;
  }
  figcaption {
    margin-top: 36px;
    font-size: var(--note);
    color: var(--drink);
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 72px 64px;
    margin-top: 128px;
  }
  dl {
    margin: 32px 0;
  }
  dl div {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr);
    gap: 16px;
    padding: 18px 0;
    border-top: 1px solid var(--line);
  }
  dt {
    font-weight: 500;
  }
  dd {
    max-width: 26em;
    color: var(--muted);
  }

  @media (max-width: 1080px) {
    .drinks {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .drinks a {
      height: 344px;
    }
    .drinks a > :global(svg) {
      height: 216px;
    }
    figure {
      padding: 40px 40px 24px;
    }
  }
  @media (max-width: 760px) {
    .hello {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
      padding-top: 28px;
    }
    .hello p {
      padding: 0;
      font-size: 18px;
    }
    .ask {
      margin-top: 48px;
    }
    .drinks {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      margin-top: 20px;
    }
    .drinks a {
      height: 276px;
      padding: 20px 14px 20px 18px;
    }
    .drinks a > :global(svg) {
      height: 164px;
    }
    .result {
      grid-template-columns: minmax(0, 1fr);
      margin-top: 88px;
    }
    .result p {
      margin-top: 16px;
    }
    figure {
      padding: 28px 20px 16px;
    }
    figcaption {
      margin-top: 20px;
    }
    .facts {
      grid-template-columns: minmax(0, 1fr);
      margin-top: 88px;
    }
    dl {
      margin: 24px 0;
    }
    dl div {
      grid-template-columns: 84px minmax(0, 1fr);
    }
  }
</style>
