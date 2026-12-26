<!--
  One row of a form: what is asked for at the left, and at the right the tinted box that takes it,
  with its unit inside. Numbers are set large; text such as a name gets more room.
-->
<script lang="ts">
  import type { Message } from '$lib/request';
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import Messages from './Messages.svelte';

  interface Props extends Omit<HTMLInputAttributes, 'id' | 'value' | 'type' | 'inputmode'> {
    id: string;
    label: string;
    value: string;
    unit?: string;
    /** Text such as a name, instead of a number. */
    text?: boolean;
    messages?: Message[];
    /** Id of the messages, where another part of the screen refers to them. */
    messagesId?: string;
    /** The place on the statement this value prints at (the red line leads there). */
    spot?: string;
    /** Where the value comes from. */
    children?: Snippet;
  }
  let {
    id,
    label,
    value = $bindable(),
    unit = '',
    text = false,
    messages = [],
    messagesId = `${id}-msg`,
    spot,
    children,
    ...rest
  }: Props = $props();

  const wrong = $derived(messages.some((message) => message.severity === 'block'));
  const described = $derived(
    [unit && `${id}-unit`, children && `${id}-hint`, messagesId].filter(Boolean).join(' '),
  );
</script>

<div class="row" class:text data-row={spot}>
  <div>
    <label for={id}>{label}</label>
    {#if children}
      <p class="from" id="{id}-hint">{@render children()}</p>
    {/if}
  </div>
  <span class="box" class:wrong>
    <input
      autocomplete="off"
      {...rest}
      {id}
      type="text"
      inputmode={text ? 'text' : 'decimal'}
      bind:value
      aria-invalid={wrong}
      aria-describedby={described}
    />
    {#if unit}
      <span class="unit" id="{id}-unit">{unit}</span>
    {/if}
  </span>
  <Messages id={messagesId} {messages} />
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 190px;
    gap: 0 14px;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid var(--ink);
  }
  .row.text {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
  .row > :global(.messages) {
    grid-column: 1 / -1;
  }
  label {
    font-weight: 500;
  }
  .from {
    font-size: 14px;
    line-height: 1.35;
    color: var(--mid);
  }
  .box {
    display: flex;
    align-items: baseline;
    height: 60px;
    padding: 0 12px 0 10px;
    background: var(--tint);
    box-shadow: inset 0 -1px 0 var(--red);
  }
  .box input {
    flex: 1 1 0;
    width: 0;
    height: 60px;
    padding: 0;
    background: none;
    box-shadow: none;
    font-family: var(--serif);
    font-size: 36px;
    letter-spacing: -0.01em;
  }
  .text .box input {
    font-family: var(--font);
    font-size: 18px;
    letter-spacing: 0;
  }
  .unit {
    flex: none;
    font-size: 14px;
    color: var(--mid);
    white-space: nowrap;
  }
  .box:focus-within {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .box.wrong {
    box-shadow: inset 0 0 0 2px var(--block);
  }

  @media (max-width: 899px) {
    .row {
      grid-template-columns: minmax(0, 1fr) 158px;
      padding: 9px 0;
    }
    .box,
    .box input {
      height: 54px;
    }
    .box input {
      font-size: 32px;
    }
  }
</style>
