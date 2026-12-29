<script lang="ts">
  import { tick } from 'svelte';
  import { api } from '$lib/account';
  import Vessel from '$lib/components/Vessel.svelte';
  import { DRINKS, vesselFor } from '$lib/drinks';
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

  const shown = [
    { id: 'wine', word: 'bottle' },
    { id: 'beer', word: 'can' },
    { id: 'spirits', word: 'bottle' },
  ] as const;
  const SPACE = { halfWidth: 44, height: 300 };
</script>

<svelte:head>
  <title>Sign in · Energy Panel</title>
</svelte:head>

<main id="main" class="wrap">
  <div class="enter">
    <div>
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
          </button>
        </form>
        {#if error}
          <p class="msg block" role="alert">{error}</p>
        {/if}
      {/if}
    </div>
    <div class="picture" aria-hidden="true">
      {#each shown as { id, word } (id)}
        <Vessel
          kind={vesselFor(id, word)}
          drink={DRINKS[id]}
          totalMl={DRINKS[id].usual.ml}
          servingMl={DRINKS[id].usual.serving}
          space={SPACE}
        />
      {/each}
    </div>
  </div>
</main>

<style>
  .enter {
    display: grid;
    grid-template-columns: minmax(0, 440px) minmax(0, 1fr);
    gap: 40px 96px;
    align-items: center;
    padding-top: 32px;
  }
  h1 {
    margin-bottom: 24px;
  }
  p b {
    overflow-wrap: anywhere;
  }
  .actions,
  .secondary {
    margin-top: 32px;
  }
  .actions .secondary {
    min-height: 60px;
    margin-top: 0;
  }
  form .primary {
    width: 100%;
    margin-top: 12px;
  }
  .wrong {
    min-height: 24px;
    margin-top: 10px;
    font-size: var(--note);
    color: var(--block);
  }
  .picture {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 40px;
    height: 600px;
    padding: 72px 48px 64px;
    border-radius: var(--round);
    background: var(--ground);
  }
  .picture :global(svg) {
    flex: 0 1 auto;
    width: auto;
    height: 100%;
  }

  @media (max-width: 760px) {
    .enter {
      grid-template-columns: minmax(0, 1fr);
      gap: 56px;
    }
    h1 {
      margin-bottom: 16px;
    }
    .picture {
      gap: 20px;
      height: 264px;
      padding: 36px 24px 32px;
    }
  }
</style>
