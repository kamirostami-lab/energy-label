<!-- What is wrong with a field, or worth checking, right under it. -->
<script lang="ts">
  import type { Message } from '$lib/request';

  let { id, messages }: { id: string; messages: Message[] } = $props();
</script>

<div {id} class="messages">
  {#each messages as message (message.message)}
    <p class={message.severity}>{message.message}</p>
  {/each}
</div>

<style>
  p {
    margin-top: 7px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--ink);
  }
  .block {
    font-weight: 600;
    color: var(--block);
  }
</style>
