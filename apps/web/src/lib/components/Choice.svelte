<!-- One choice out of a few, as small pills: the chosen one wears the drink's colour. -->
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
    /** In rows of equal parts, each with a drawing before its name. */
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
    margin-top: 32px;
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .drawn {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 48px;
    padding: 0 20px;
    border: 1px solid #c9cdd4;
    border-radius: 24px;
    font-size: 16px;
    line-height: 1.2;
    cursor: pointer;
  }
  label:hover {
    border-color: var(--ink);
  }
  .drawn label {
    justify-content: flex-start;
    min-height: 60px;
    padding: 0 10px 0 14px;
    border-radius: 16px;
  }
  .drawn :global(svg) {
    flex: none;
    width: 15px;
    height: 36px;
  }
  .on,
  .on:hover {
    border-color: var(--drink);
    background: var(--drink);
    color: #fff;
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
  @media (max-width: 760px) {
    .drawn {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
