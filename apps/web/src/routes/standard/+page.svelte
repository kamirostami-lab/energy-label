<script lang="ts">
  import { longDate } from '$lib/account';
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
        <img src="data:image/png;base64,{example.png}" alt={example.description} />
        {#each example.values as value, i (i)}
          <span class="mark" class:below={i > 1} style:left="{value.x}%" style:top="{value.y}%">
            {i + 1}
          </span>
        {/each}
      </div>
    </figure>
    <ol>
      {#each lines as line, i (line.name)}
        <li>
          <span class="number">{i + 1}</span>
          <div>
            <h2>{line.name}</h2>
            <p>{line.text}</p>
          </div>
        </li>
      {/each}
    </ol>
  </div>

  <h2 class="part">Which labels need it</h2>
  <ul class="who">
    {#each who as item (item.name)}
      <li>
        <h3>{item.name}</h3>
        <p>{item.text}</p>
      </li>
    {/each}
  </ul>

  <h2 class="part">What it does not replace</h2>
  <p class="besides">{besides}</p>
  <p class="besides">Rules version {config.rulesVersion}.</p>
  <a class="primary" href="/">Make a label</a>
</main>

<style>
  .lines {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 6fr);
    gap: 32px 56px;
    align-items: start;
    margin-top: 30px;
  }
  figure {
    padding: 44px 40px 52px 56px;
    border-radius: 22px;
    background: var(--ground);
  }
  .art {
    position: relative;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    background: #fff;
  }
  .mark,
  .number {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--drink);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
  }
  /* The first two stand at the left edge, the last two under their column. */
  .mark {
    position: absolute;
    margin: -13px 0 0 -46px;
  }
  .mark.below {
    margin: 0;
    transform: translateY(24px);
  }
  ol li {
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr);
    gap: 14px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
  }
  ol li:first-child {
    padding-top: 0;
  }
  ol h2,
  h3 {
    font-size: 15.5px;
    line-height: 1.5;
    letter-spacing: 0;
  }
  li p,
  .besides {
    color: var(--muted);
  }
  .part {
    margin-top: 56px;
    font-size: 21px;
  }
  .who {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 26px 48px;
    margin-top: 18px;
  }
  .besides {
    max-width: 62ch;
    margin-top: 10px;
  }
  .primary {
    margin-top: 26px;
  }

  @media (max-width: 760px) {
    .lines {
      grid-template-columns: minmax(0, 1fr);
      gap: 24px;
      margin-top: 22px;
    }
    figure {
      padding: 22px 14px 44px 38px;
      border-radius: 16px;
    }
    .mark {
      width: 22px;
      height: 22px;
      margin: -11px 0 0 -34px;
      font-size: 12px;
    }
    .mark.below {
      transform: translateY(18px);
    }
    .part {
      margin-top: 44px;
      font-size: 19px;
    }
    .who {
      grid-template-columns: minmax(0, 1fr);
      gap: 18px;
    }
  }
</style>
