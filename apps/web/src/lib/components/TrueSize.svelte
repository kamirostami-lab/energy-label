<!--
  The statement at the size it prints, on the whole screen, to hold beside the bottle. A bank card
  sets the scale: browsers do not know how large a screen is.
-->
<script lang="ts">
  import { CARD_MM, SCALE, readScreen, screen, setScreen } from '$lib/screen.svelte';
  import Sheet from './Sheet.svelte';

  interface Props {
    src: string;
    alt: string;
    widthMm: number;
    heightMm: number;
    dark?: boolean;
  }
  let { src, alt, widthMm, heightMm, dark = false }: Props = $props();

  let dialog = $state<HTMLDialogElement | null>(null);
  let room = $state(0);
  /** The bracket has to fit beside its margins, or the card could not be matched with it. */
  const max = $derived(room > 0 ? Math.min(SCALE.max, room / CARD_MM) : SCALE.max);

  export function open() {
    readScreen();
    dialog?.showModal();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="true-size-heading"
  style:--mm="{Math.min(screen.pxPerMm, max)}px"
>
  <div class="top">
    <span>Printed size</span>
    <button type="button" class="link" onclick={() => dialog?.close()}>Close</button>
  </div>
  <div class="field">
    <Sheet {src} {alt} {widthMm} {heightMm} {dark} />
  </div>
  <div class="set">
    <h2 id="true-size-heading">Hold the screen beside your bottle</h2>
    <p>
      Screens differ. Put the short side of a bank card on the bracket and move the control until
      the two match. This browser remembers it.
    </p>
    <div class="room" bind:clientWidth={room}>
      <div class="bracket" style:width="calc({CARD_MM} * var(--mm))"></div>
    </div>
    <label>
      <span class="visually-hidden">Screen scale</span>
      <input
        type="range"
        min={SCALE.min}
        {max}
        step={SCALE.step}
        value={screen.pxPerMm}
        oninput={(event) => setScreen(Number(event.currentTarget.value))}
      />
    </label>
  </div>
</dialog>

<style>
  dialog {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--red);
    color: #fff;
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  .top {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: var(--bar);
    padding: 0 var(--gutter);
  }
  .top .link {
    min-height: 44px;
  }
  .field {
    flex: 1 0 auto;
    display: grid;
    place-items: safe center;
    overflow-x: auto;
  }
  .set {
    flex: none;
    padding: 24px var(--gutter) calc(20px + env(safe-area-inset-bottom, 0px));
    background: var(--paper);
    color: var(--ink);
  }
  p {
    max-width: 60ch;
    margin: 10px 0 20px;
    font-size: 15px;
    color: var(--mid);
  }
  .bracket {
    height: 14px;
    border: 1px solid var(--ink);
    border-top: 0;
  }
  input {
    width: 100%;
    max-width: 480px;
    height: 48px;
    margin: 0;
    appearance: none;
    background: linear-gradient(var(--ink), var(--ink)) center / 100% 1px no-repeat;
    cursor: pointer;
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: var(--red);
  }
  input::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: var(--red);
  }
</style>
