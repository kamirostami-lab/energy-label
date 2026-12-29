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
    margin-top: 12px;
    font-size: var(--note);
  }
  .block {
    font-weight: 500;
    color: var(--block);
  }
</style>
