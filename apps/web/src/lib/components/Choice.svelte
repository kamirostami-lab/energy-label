<!-- One choice out of a few, as a grey bar: the chosen part wears the drink's colour. -->
<script lang="ts" generics="T extends string">
  import type { Message } from '$lib/request';
  import type { Snippet } from 'svelte';
  import Messages from './Messages.svelte';

  interface Props {
    name: string;
    legend: string;
    options: ReadonlyArray<{ value: T; label: string }>;
    value: T;
    onchange?: (value: T) => void;
    /** Three to a row, each with a drawing before its name. */
    icon?: Snippet<[T]>;
    messages?: Message[];
    messagesId?: string;
    children?: Snippet;
  }
  let {
    name,
    legend,
    options,
    value = $bindable(),
    onchange,
    icon,
    messages = [],
    messagesId = `${name}-msg`,
    children,
  }: Props = $props();

  function choose(next: T) {
    value = next;
    onchange?.(next);
  }
</script>

<fieldset class="choice" aria-describedby="{children ? `${name}-hint ` : ''}{messagesId}">
  <legend>{legend}</legend>
  <div class="options" class:drawn={icon}>
    {#each options as option (option.value)}
      <label class:on={value === option.value}>
        <input
          type="radio"
          {name}
          value={option.value}
          checked={value === option.value}
          onchange={() => choose(option.value)}
        />
        {@render icon?.(option.value)}
        <span>{option.label}</span>
      </label>
    {/each}
  </div>
  {#if children}
    <p class="hint" id="{name}-hint">{@render children()}</p>
  {/if}
  <Messages id={messagesId} {messages} />
</fieldset>

<style>
  .choice {
    margin-top: 20px;
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px;
    border-radius: 12px;
    background: var(--track);
  }
  .drawn {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  label {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }
  label:hover {
    background: #e0e3e8;
  }
  .drawn label {
    justify-content: flex-start;
    padding: 0 10px;
    font-size: 13.5px;
    line-height: 1.2;
  }
  .drawn :global(svg) {
    flex: none;
    width: 14px;
    height: 32px;
  }
  .on,
  .on:hover {
    background: var(--drink);
    color: #fff;
    font-weight: 600;
  }
  label:focus-within {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
