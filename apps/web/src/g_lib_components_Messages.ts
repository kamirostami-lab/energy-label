export {};
  import type { Message } from '$lib/request';

  let { id, messages }: { id: string; messages: Message[] } = $props();
