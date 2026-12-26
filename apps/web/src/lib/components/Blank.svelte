<!--
  The statement while numbers are missing: the prescribed words from the rules file, with each line
  filled in once the API can answer for it. Set in the proportions of the finished image
  (packages/panel/src/layout.ts), so that nothing moves when the image takes its place.
-->
<script lang="ts">
  import type { GeneratorConfig } from '@energy-panel/api/config';

  interface Props {
    wording: GeneratorConfig['wording'];
    /** "bottle" */
    word: string;
    servings: string | null;
    serving: string | null;
    /** "1.1 standard drinks" */
    drinks: string | null;
    energy: string | null;
  }
  let { wording, word, servings, serving, drinks, energy }: Props = $props();
</script>

<div class="room" aria-hidden="true">
  <div class="panel">
    <div class="lines">
      <p class="title">{wording.title}</p>
      <p>
        {wording.servingsPer.replace('{package}', () => word)}:
        <span data-spot="package_ml">{servings ?? '…'}</span>
      </p>
      <p>
        {wording.servingSize}:
        <span data-spot="serving_ml">{serving ?? '…'} {wording.units.serving}</span>
        <span data-spot="abv">({drinks ?? '…'})</span>
      </p>
    </div>
    <span></span>
    {#each wording.headings as heading (heading)}
      <span>{heading}</span>
    {/each}
    <span>{wording.energy}</span>
    <span>… {wording.units.energy}</span>
    <span><span data-spot="kj_per_100ml">{energy ?? '…'} {wording.units.energy}</span></span>
  </div>
</div>

<style>
  .room {
    container-type: inline-size;
  }
  /* The type is a 22nd of the width. */
  .panel {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
    border: 0.078em solid var(--ink);
    background: #fff;
    color: var(--ink);
    font:
      4.545cqw/1.2 'IBM Plex Sans',
      Arial,
      sans-serif;
  }
  .lines,
  .panel > span {
    padding: 0.123em 0.4em 0.175em;
  }
  .lines {
    grid-column: 1 / -1;
  }
  .title {
    text-align: center;
  }
  .panel > span {
    border-top: 0.078em solid var(--ink);
  }
</style>
