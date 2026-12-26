export {};
  import type { Message } from '$lib/request';
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import Messages from '$lib/components/Messages.svelte';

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
