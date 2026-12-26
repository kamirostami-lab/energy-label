export {};
type T = string;
  import type { Message } from '$lib/request';
  import type { Snippet } from 'svelte';
  import Messages from '$lib/components/Messages.svelte';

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
