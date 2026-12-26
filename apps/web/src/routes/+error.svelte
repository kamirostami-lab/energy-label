<script lang="ts">
  import { page } from '$app/state';
  import Arrow from '$lib/components/Arrow.svelte';

  const missing = $derived(page.status === 404);
</script>

<svelte:head>
  <title>{missing ? 'Page not found' : 'Something went wrong'} · Energy Panel</title>
</svelte:head>

<main id="main" class="wrap">
  {#if missing}
    <h1>Page not found</h1>
    <p>There is no page at this address.</p>
  {:else}
    <h1>Something went wrong</h1>
    <p>The page could not be shown. Reload it, or try again in a minute.</p>
  {/if}
  <p><a class="primary" href="/">Make a label <Arrow /></a></p>
</main>

<style>
  main {
    display: grid;
    gap: 22px;
    justify-items: start;
    min-height: 60vh;
    padding-top: 40px;
    align-content: start;
  }
</style>
