<script lang="ts">
  import { page } from '$app/state';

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
  <p><a href="/">Go to the generator</a></p>
</main>

<style>
  .wrap {
    max-width: 52rem;
    margin: 0 auto;
    padding: 1.5rem 1rem 0;
  }
  h1 {
    font-size: 1.75rem;
  }
</style>
