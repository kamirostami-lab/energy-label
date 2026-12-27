<!-- Every export of a saved label: when, which kind, its files and until when they are kept. -->
<script lang="ts">
  import { shortDate, type StoredExport } from '$lib/account';

  let { exports }: { exports: StoredExport[] } = $props();

  function kind(item: StoredExport): string {
    if (item.watermarked) return 'Free preview';
    return item.entitlement === 'subscription' ? 'Print-ready, on the plan' : 'Print-ready, bought';
  }
</script>

<section>
  <h2>Every export of this label</h2>
  <ol class="history">
    {#each exports as item (item.id)}
      <li>
        <b>{shortDate(item.createdAt)}</b>
        <p>{kind(item)}, rules version {item.rulesVersion}</p>
        {#if item.files.length > 0}
          <ul>
            {#each item.files as file (file.kind)}
              <li><a href={file.url} download={file.fileName}>{file.fileName}</a></li>
            {/each}
          </ul>
          <p>Files kept until {shortDate(item.filesKeptUntil)}.</p>
        {:else}
          <p>Files deleted after {shortDate(item.filesKeptUntil)}.</p>
        {/if}
        <p class="hash" title={item.outputHash}>Output hash {item.outputHash.slice(0, 12)}…</p>
      </li>
    {/each}
  </ol>
</section>

<style>
  section {
    margin-top: 40px;
  }
  .history {
    margin-top: 16px;
  }
  .history > li {
    padding: 20px 0;
    border-top: 1px solid var(--line);
    font-size: 16px;
  }
  p {
    font-size: var(--note);
    color: var(--muted);
  }
  ul {
    margin: 8px 0;
  }
  ul li {
    padding: 5px 0;
    overflow-wrap: anywhere;
  }
  .hash {
    font-variant-numeric: tabular-nums;
  }
</style>
