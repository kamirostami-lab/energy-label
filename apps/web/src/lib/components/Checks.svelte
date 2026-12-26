<!-- What stops the files, what to look at and what else the label needs. -->
<script lang="ts">
  import type { Check } from '$lib/steps';

  let { checks, error }: { checks: Check[]; error: string | null } = $props();

  // What is still to enter stands on the button of the step.
  const listed = $derived(checks.filter((check) => check.kind !== 'missing'));
</script>

<section aria-label="Checks">
  <div role="status">
    <ul>
      {#each listed as check (check.text)}
        <li class={check.kind}>
          <svg viewBox="0 0 18 18" aria-hidden="true">
            {#if check.kind === 'done'}
              <path d="M2.5 9.5l4.3 4.3L15.5 4.6" />
            {:else}
              <path d="M9 2.5v8.6M9 14v2" />
            {/if}
          </svg>
          <span>{check.text}</span>
        </li>
      {/each}
    </ul>
  </div>
  {#if error}
    <p class="msg block" role="alert">{error}</p>
  {/if}
</section>

<style>
  li {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr);
    gap: 12px;
    padding: 5px 0;
    font-size: 15px;
  }
  ul:has(li) {
    padding: 14px 0;
  }
  svg {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    fill: none;
    stroke: var(--red);
    stroke-width: 1.8;
  }
  .stop {
    font-weight: 600;
    color: var(--block);
  }
  .stop svg {
    stroke: var(--block);
  }
</style>
