<!-- A labelled box that takes a typed value, with its unit inside and its messages under it. -->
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
    children,
    ...rest
  }: Props = $props();

  const wrong = $derived(messages.some((message) => message.severity === 'block'));
  const described = $derived(
    [unit && `${id}-unit`, children && `${id}-hint`, messagesId].filter(Boolean).join(' '),
  );
</script>

<div class="field">
  <label for={id}>{label}</label>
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
  {#if children}
    <p class="hint" id="{id}-hint">{@render children()}</p>
  {/if}
  <Messages id={messagesId} {messages} />
</div>
