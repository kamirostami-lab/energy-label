<script lang="ts">
  import { longDate } from '$lib/account';
  import Arrow from '$lib/components/Arrow.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
  // The page is prerendered from the rules file, so its data never changes after load.
  // svelte-ignore state_referenced_locally
  const { config, example } = data;

  const from = longDate(config.complianceDate);
  const lead =
    'The format comes from Standard 2.7.1 of the Australia New Zealand Food Standards Code. The ' +
    'words, their order and the border are fixed. The size and the ink are yours to choose.';
  const lines = [
    {
      name: 'Servings per bottle',
      text: 'The volume divided by the serving size. “Bottle” can be “can”, “cask” or another word that describes the package.',
    },
    {
      name: 'Serving size',
      text: 'You choose the serving, in mL. The standard drinks in one serving follow in brackets, to one decimal place.',
    },
    {
      name: 'Energy per serving',
      text: 'The average energy in one serving, in kilojoules, to no more than three significant figures.',
    },
    {
      name: 'Energy per 100 mL',
      text: 'The same energy for 100 mL, so that people can compare two drinks. Calories may follow in brackets.',
    },
  ];
  const who = [
    {
      name: `Drinks with ${config.minAbvPercent}% alcohol or more`,
      text: `These need it at any strength: ${config.standardisedBeverages.join(', ')}.`,
    },
    {
      name: `Packaged from ${from}`,
      text: 'Drinks packaged and labelled before that date can still be sold after it.',
    },
    {
      name: 'Two exceptions',
      text: `A label with a nutrition information panel, and a package with less than ${config.smallPackageCm2} cm² of surface.`,
    },
  ];
  const besides =
    'The label still states the number of standard drinks in the whole package. That number goes ' +
    'elsewhere on the label, outside the energy statement.';
</script>

<svelte:head>
  <title>The standard · Energy Panel</title>
  <meta
    name="description"
    content="What each line of the energy statement on alcoholic drink labels means, and which labels need it in Australia and New Zealand."
  />
</svelte:head>

<main id="main" class="wrap">
  <div class="head">
    <h1>What each line of the statement means</h1>
    <p>{lead}</p>
  </div>

  <div class="lines">
    <figure>
      <div class="art">
        <div>
          <img src="data:image/png;base64,{example.png}" alt={example.description} />
          {#each example.values as value, i (i)}
            <span class="mark" class:below={i > 1} style:left="{value.x}%" style:top="{value.y}%">
              {i + 1}
            </span>
          {/each}
        </div>
      </div>
    </figure>
    <ol>
      {#each lines as line, i (line.name)}
        <li>
          <span class="number">{i + 1}</span>
          <div>
            <h2 class="name">{line.name}</h2>
            <p>{line.text}</p>
          </div>
        </li>
      {/each}
    </ol>
  </div>

  <h2>Which labels need it</h2>
  <ul class="who">
    {#each who as item (item.name)}
      <li>
        <h3>{item.name}</h3>
        <p>{item.text}</p>
      </li>
    {/each}
  </ul>

  <h2>What it does not replace</h2>
  <p class="besides">{besides}</p>
  <p class="besides">Rules version {config.rulesVersion}.</p>
  <a class="primary" href="/">Make a label <Arrow /></a>
</main>

<style>
  .lines {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 32px 88px;
    align-items: start;
    margin-top: 48px;
  }
  figure {
    order: 2;
    margin-right: calc(-1 * var(--gutter));
    padding: 72px var(--gutter) 88px 88px;
    background: var(--red);
  }
  .art {
    position: relative;
    max-width: 720px;
    padding: 20px;
    background: #fff;
  }
  .art > div {
    position: relative;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
  }
  .mark,
  .number {
    font-family: var(--serif);
    font-size: 30px;
    line-height: 1;
  }
  /* The first two stand at the left edge, the last two under their column. */
  .mark {
    position: absolute;
    margin: -13px 0 0 -56px;
    font-size: 24px;
    color: #fff;
  }
  .mark.below {
    margin: 0;
    transform: translateY(44px);
  }
  ol {
    border-top: 1px solid var(--ink);
  }
  ol li {
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 8px;
    padding: 18px 0;
    border-bottom: 1px solid var(--ink);
  }
  li p,
  .besides {
    margin-top: 4px;
    color: var(--mid);
  }
  h2 {
    margin-top: 72px;
  }
  .name {
    margin: 0;
    font-size: 23px;
  }
  .who {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px 40px;
    margin-top: 24px;
  }
  .who li {
    padding-top: 14px;
    border-top: 1px solid var(--ink);
  }
  .besides {
    max-width: 60ch;
    margin-top: 14px;
  }
  .primary {
    min-width: min(100%, 380px);
    margin-top: 36px;
  }

  @media (max-width: 899px) {
    .lines {
      grid-template-columns: minmax(0, 1fr);
      gap: 24px;
      margin-top: 26px;
    }
    figure {
      order: 0;
      margin: 0 calc(-1 * var(--gutter));
      padding: 28px var(--gutter) 58px 46px;
    }
    .art {
      padding: 10px;
    }
    .number {
      font-size: 24px;
    }
    .mark {
      margin: -9px 0 0 -30px;
      font-size: 18px;
    }
    .mark.below {
      transform: translateY(26px);
    }
    h2:not(.name) {
      margin-top: 52px;
    }
    .who {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
