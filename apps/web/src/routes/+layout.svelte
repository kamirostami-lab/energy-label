<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { api } from '$lib/account';
  import { frame } from '$lib/frame.svelte';
  import { refreshSession, session } from '$lib/session.svelte';

  let { children } = $props();

  onMount(() => {
    refreshSession();
    // A sign-in link is usually opened in a new tab; coming back to this one picks it up.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !session.account) refreshSession();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });

  async function signOut() {
    await api('auth/sign-out', { method: 'POST' }).catch(() => undefined);
    session.account = null;
    await goto('/');
  }

  const places = [
    { href: '/', label: 'New label' },
    { href: '/skus', label: 'My labels' },
    { href: '/standard', label: 'The standard' },
    { href: '/billing', label: 'Prices' },
  ];
  const current = (path: string) => (page.url.pathname === path ? 'page' : undefined);
  /** The first screen is part of the design of the header: its right half stands on the red. */
  const first = $derived(page.url.pathname === '/' && page.status === 200 && !frame.making);
  const onRed = $derived(first || frame.onRed);

  let menu = $state<HTMLDialogElement | null>(null);
  afterNavigate(() => menu?.close());
</script>

{#snippet links()}
  {#each places as place (place.href)}
    <a href={place.href} aria-current={current(place.href)} onclick={() => menu?.close()}>
      {place.label}
    </a>
  {/each}
{/snippet}

{#snippet account()}
  {#if session.account}
    <span class="email">{session.account.email}</span>
    <button type="button" class="link" onclick={signOut}>Sign out</button>
  {:else if session.checked && !current('/sign-in')}
    <a href="/sign-in" onclick={() => menu?.close()}>Sign in</a>
  {/if}
{/snippet}

<div class="frame" class:making={frame.making} class:red={onRed}>
  <a class="skip" href="#main">Skip to main content</a>

  <header>
    <a class="brand" href="/">Energy Panel</a>
    <nav class="places" aria-label="Main">{@render links()}</nav>
    <div class="account">{@render account()}</div>
    <button type="button" class="open" aria-haspopup="dialog" onclick={() => menu?.showModal()}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M2 8.5h20M2 15.5h20" />
      </svg>
      <span class="visually-hidden">Menu</span>
    </button>
  </header>

  <dialog bind:this={menu} aria-label="Menu">
    <div class="top">
      <span class="brand">Energy Panel</span>
      <button type="button" class="link" onclick={() => menu?.close()}>Close</button>
    </div>
    <nav aria-label="Main">{@render links()}</nav>
    <div class="account">{@render account()}</div>
  </dialog>

  {@render children()}

  <footer>
    <p>
      Energy Panel formats the energy statement from the values you enter. You remain responsible
      for your label complying with the Australia New Zealand Food Standards Code. This is not legal
      advice.
    </p>
    <p>Built by Komms-Haus in Adelaide.</p>
  </footer>
</div>

<style>
  .frame {
    position: relative;
  }
  .skip {
    position: absolute;
    left: 16px;
    top: -80px;
    z-index: 10;
    padding: 14px 18px;
    background: var(--ink);
    color: #fff;
  }
  .skip:focus {
    top: 8px;
  }
  header {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 30px;
    height: var(--bar);
    padding: 0 var(--gutter);
    font-size: 15px;
  }
  .brand {
    flex: none;
    margin-right: auto;
    font-family: var(--serif);
    font-size: 25px;
    letter-spacing: -0.01em;
    text-decoration: none;
  }
  .places {
    display: flex;
    gap: 26px;
  }
  .places a,
  header .account :global(a) {
    display: flex;
    align-items: center;
    min-height: 44px;
    text-decoration: none;
    white-space: nowrap;
  }
  .places a:hover,
  header .account :global(a:hover) {
    text-decoration: underline;
  }
  .places a[aria-current] {
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--red);
    text-decoration-thickness: 3px;
    text-underline-offset: 6px;
  }
  .account {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  header .account:not(:has(*)) {
    display: none;
  }
  .account .link {
    min-height: 44px;
    white-space: nowrap;
  }
  .email {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .open {
    display: none;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-right: -10px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .open svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }
  /* While a label is made the steps take the place of the navigation, which moves to the menu. */
  .making .places,
  .making header .account {
    display: none;
  }
  .making .open {
    display: grid;
  }

  dialog {
    width: min(460px, 100%);
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0 0 0 auto;
    padding: 0 0 24px;
    border: 0;
    background: var(--paper);
    color: var(--ink);
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  dialog::backdrop {
    background: rgb(21 21 21 / 0.5);
  }
  .top {
    display: flex;
    flex: none;
    align-items: center;
    height: var(--bar);
    padding: 0 var(--gutter);
    font-size: 15px;
  }
  .top .link {
    min-height: 44px;
  }
  dialog nav {
    padding: 24px var(--gutter);
  }
  dialog nav a {
    display: block;
    padding: 12px 0;
    border-bottom: 1px solid var(--ink);
    font-family: var(--serif);
    font-size: 34px;
    line-height: 1.2;
    letter-spacing: -0.015em;
    text-decoration: none;
  }
  dialog nav a:hover {
    color: var(--red);
  }
  dialog .account {
    padding: 0 var(--gutter);
  }
  dialog .email {
    max-width: 240px;
    color: var(--mid);
  }

  footer {
    position: relative;
    margin-top: 88px;
    padding: 0 var(--gutter) 40px;
    font-size: 14px;
    color: var(--mid);
  }
  footer::before {
    content: '';
    display: block;
    margin-bottom: 20px;
    border-top: 1px solid var(--ink);
  }
  footer p {
    max-width: 76ch;
  }
  footer p + p {
    margin-top: 8px;
  }
  /* A step fills the window, so the footer follows it at once. */
  .making footer {
    margin-top: 0;
    padding-top: 40px;
  }

  @media (min-width: 900px) {
    .red .places,
    .red header .account,
    .red .open {
      color: #fff;
    }
    .red .places a[aria-current] {
      text-decoration-color: #fff;
    }
    .red.making :global(.steps) {
      --under: #fff;
      color: #fff;
    }
  }
  @media (max-width: 1199px) {
    header .email {
      display: none;
    }
    .places {
      gap: 20px;
    }
    header {
      gap: 20px;
    }
  }
  @media (max-width: 899px) {
    .places,
    header .account {
      display: none;
    }
    .open {
      display: grid;
    }
    dialog {
      width: 100%;
    }
    .brand {
      font-size: 21px;
    }
    .making header .brand {
      font-size: 19px;
    }
    footer {
      margin-top: 56px;
    }
    .making footer {
      padding-top: 28px;
    }
  }
  /* The steps need the whole width of a very small screen; the menu leads home. */
  @media (max-width: 345px) {
    .making header .brand {
      visibility: hidden;
    }
  }
</style>
