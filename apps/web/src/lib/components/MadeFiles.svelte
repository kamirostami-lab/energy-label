<!-- The files just made: links to each, and one archive for files that are kept nowhere else. -->
<script lang="ts">
  import { formatSize } from '$lib/request';

  interface Props {
    title: string;
    files: ReadonlyArray<{ fileName: string; size: number | null; url: string }>;
    zip: { fileName: string; url: string } | null;
    /** A download was started. */
    onkept: () => void;
    /** Takes the focus once the files are there. */
    heading: HTMLElement | null;
  }
  let { title, files, zip, onkept, heading = $bindable() }: Props = $props();
</script>

<section>
  <h2 tabindex="-1" bind:this={heading}>{title}</h2>
  <ul class="files">
    {#each files as file (file.fileName)}
      <li>
        <a href={file.url} download={file.fileName} onclick={onkept}>{file.fileName}</a>
        {#if file.size !== null}
          <span>{formatSize(file.size)}</span>
        {/if}
      </li>
    {/each}
  </ul>
  {#if zip}
    <a class="secondary" href={zip.url} download={zip.fileName} onclick={onkept}>Download both</a>
    <p class="hint">They are not kept after you leave this page.</p>
  {/if}
</section>

<style>
  section {
    margin-top: 26px;
  }
  h2 {
    font-size: 16px;
  }
  ul {
    margin: 8px 0 12px;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    padding: 5px 0;
    font-size: 14px;
  }
  a {
    overflow-wrap: anywhere;
  }
  span {
    font-size: 13px;
    color: var(--muted);
  }
</style>
