<!-- One choice out of a few, as round pills: the chosen one is red. -->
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
    messages = [],
    messagesId = `${name}-msg`,
    children,
  }: Props = $props();

  function choose(next: T) {
    value = next;
    onchange?.(next);
  }
</script>

<fieldset aria-describedby="{children ? `${name}-hint ` : ''}{messagesId}">
  <legend>{legend}</legend>
  <div class="options">
    {#each options as option (option.value)}
      <label class:on={value === option.value}>
        <input
          type="radio"
          {name}
          value={option.value}
          checked={value === option.value}
          onchange={() => choose(option.value)}
        />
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
  /* A legend stands on the edge of its fieldset, so the space above it is a margin. */
  fieldset {
    margin-top: 20px;
    padding-bottom: 20px;
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid var(--ink);
    border-radius: 22px;
    font-size: 15px;
    cursor: pointer;
  }
  label:hover {
    background: #f3f1ef;
  }
  .on,
  .on:hover {
    border-color: var(--red);
    background: var(--red);
    color: #fff;
    font-weight: 600;
  }
  label:focus-within {
    outline: 2px solid var(--ink);
    outline-offset: 3px;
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
