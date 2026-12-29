<script lang="ts">
  import { tick } from 'svelte';
  import { api } from '$lib/account';
  import Arrow from '$lib/components/Arrow.svelte';
  import { session } from '$lib/session.svelte';

  let email = $state('');
  let sending = $state(false);
  let sentTo = $state<string | null>(null);
  let minutes = $state(15);
  let fieldError = $state<string | null>(null);
  let error = $state<string | null>(null);
  let input = $state<HTMLInputElement | null>(null);
  let sentHeading = $state<HTMLElement | null>(null);

  async function requestLink(event: SubmitEvent) {
    event.preventDefault();
    fieldError = null;
    error = null;
    if (email.trim() === '') {
      fieldError = 'Enter your email address.';
      input?.focus();
      return;
    }
    sending = true;
    try {
      const res = await api<{ error?: string; message?: string; expiresInMinutes?: number }>(
        'auth/request',
        {
          method: 'POST',
          body: { email },
        },
      );
      if (res.ok) {
        sentTo = email.trim();
        minutes = res.data?.expiresInMinutes ?? minutes;
        await tick();
        sentHeading?.focus();
      } else if (res.data?.error === 'invalid_email') {
        fieldError = res.data.message ?? 'Enter a valid email address.';
        input?.focus();
      } else {
        error = res.data?.message ?? 'The sign-in link could not be sent. Try again.';
      }
    } catch {
      error = 'The sign-in link could not be sent. Check your connection and try again.';
    } finally {
      sending = false;
    }
  }
</script>

<svelte:head>
  <title>Sign in · Energy Panel</title>
</svelte:head>

<main id="main" class="wrap">
  <div class="enter">
    {#if session.account}
      <h1>You are signed in</h1>
      <p>The account is <b>{session.account.email}</b>.</p>
      <div class="actions">
        <a class="primary" href="/skus">My labels</a>
        <a class="secondary" href="/">New label</a>
      </div>
    {:else if sentTo}
      <h1 tabindex="-1" bind:this={sentHeading}>Check your email</h1>
      <p>We sent a link to <b>{sentTo}</b>.</p>
      <p>It works once, for {minutes} minutes. Open it in this browser to sign in here.</p>
      <p>If nothing has arrived, look in your spam folder.</p>
      <button type="button" class="secondary" onclick={() => (sentTo = null)}>
        Use another address
      </button>
    {:else}
      <h1>Sign in</h1>
      <p>Your account keeps each label with its files.</p>
      <p>There is no password. We email you a link.</p>
      <form novalidate onsubmit={requestLink}>
        <div class="field">
          <label for="email">Email address</label>
          <input
            id="email"
            type="email"
            autocomplete="email"
            spellcheck="false"
            maxlength="254"
            bind:value={email}
            bind:this={input}
            aria-invalid={fieldError !== null}
            aria-describedby="email-msg"
          />
          <p class="wrong" id="email-msg">{fieldError ?? ''}</p>
        </div>
        <button type="submit" class="primary" disabled={sending}>
          {sending ? 'Sending…' : 'Email me a sign-in link'}
          <Arrow />
        </button>
      </form>
      {#if error}
        <p class="msg block" role="alert">{error}</p>
      {/if}
    {/if}
  </div>
</main>

<style>
  .enter {
    max-width: 480px;
    min-height: 60vh;
    padding-top: 40px;
  }
  h1 {
    margin-bottom: 22px;
  }
  p {
    color: var(--mid);
  }
  b {
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .actions,
  .secondary {
    margin-top: 24px;
  }
  .actions .secondary {
    min-height: 60px;
    margin-top: 0;
  }
  form .primary {
    width: 100%;
    margin-top: 10px;
  }
  .wrong {
    min-height: 22px;
    margin-top: 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--block);
  }
  .msg.block {
    color: var(--block);
  }

  @media (max-width: 899px) {
    .enter {
      padding-top: 14px;
    }
  }
</style>
