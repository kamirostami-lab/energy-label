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
    margin-top: 8px;
    font-size: 14px;
    line-height: 1.4;
  }
  .block {
    font-weight: 600;
    color: var(--block);
  }
</style>
