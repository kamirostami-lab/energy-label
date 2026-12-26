<!--
  The statement as an image on a white sheet between crop marks, with its width under it. One
  millimetre of the sheet is `--mm`, which the page around it sets.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    src?: string;
    alt?: string;
    widthMm: number;
    heightMm: number;
    /** White ink needs a dark sheet to be seen on. */
    dark?: boolean;
    /** What stands on the sheet while there is no image. */
    children?: Snippet;
  }
  let { src = '', alt = '', widthMm, heightMm, dark = false, children }: Props = $props();
</script>

<div class="sheet" class:dark>
  {#if children}
    <div style:width="calc({widthMm} * var(--mm))">{@render children()}</div>
  {:else}
    <img
      {src}
      {alt}
      style:width="calc({widthMm} * var(--mm))"
      style:height="calc({heightMm} * var(--mm))"
    />
  {/if}
  <span class="crop a"></span>
  <span class="crop b"></span>
  <span class="crop c"></span>
  <span class="crop d"></span>
  <span class="width">{widthMm} mm</span>
</div>

<style>
  .sheet {
    position: relative;
    padding: calc(var(--mm) * 2.4);
    margin: 24px 24px 44px;
    background: #fff;
  }
  .dark {
    background: #262322;
  }
  img {
    display: block;
    max-width: none;
  }
  /* Two lines in each corner, outside the sheet. */
  .crop {
    position: absolute;
    width: 22px;
    height: 22px;
    background-image: linear-gradient(#fff, #fff), linear-gradient(#fff, #fff);
    background-repeat: no-repeat;
    background-size:
      1px 16px,
      16px 1px;
  }
  .a {
    right: calc(100% - 1px);
    bottom: calc(100% - 1px);
    background-position:
      right top,
      left bottom;
  }
  .b {
    left: calc(100% - 1px);
    bottom: calc(100% - 1px);
    background-position:
      left top,
      right bottom;
  }
  .c {
    top: calc(100% - 1px);
    right: calc(100% - 1px);
    background-position:
      right bottom,
      left top;
  }
  .d {
    top: calc(100% - 1px);
    left: calc(100% - 1px);
    background-position:
      left bottom,
      right top;
  }
  .width {
    position: absolute;
    top: calc(100% + 14px);
    left: calc(var(--mm) * 2.4);
    right: calc(var(--mm) * 2.4);
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    line-height: 1.3;
    white-space: nowrap;
    color: #fff;
  }
  .width::before,
  .width::after {
    content: '';
    flex: 1;
    height: 1px;
    background: currentColor;
  }
</style>
