<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { api } from '$lib/account';
  import { drinkStyle } from '$lib/drinks';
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
    { href: '/', label: 'New label', icon: 'M11 4v14M4 11h14' },
    { href: '/skus', label: 'My labels', icon: 'M4 5.5h14M4 11h14M4 16.5h14' },
    { href: '/standard', label: 'The standard', icon: 'M3.5 5h15v12h-15zM3.5 9.5h15M3.5 13.5h15' },
    { href: '/billing', label: 'Prices', icon: 'M3.5 6h15v10h-15zM11 8.8v4.4' },
  ];
  const current = (path: string) => (page.url.pathname === path ? 'page' : undefined);
</script>

<div class="frame" class:making={frame.making} style={drinkStyle(frame.drink)}>
  <a class="skip" href="#main">Skip to main content</a>

  <header>
    <a class="brand" href="/">
      <svg viewBox="0 0 30 30" width="32" height="32" aria-hidden="true">
        <rect width="30" height="30" rx="8" />
        <path d="M8 7h14v4H12v2h6v4h-6v2h10v4H8z" />
      </svg>
      Energy Panel
    </a>
    <nav aria-label="Main">
      {#each places as place (place.href)}
        <a href={place.href} aria-current={current(place.href)}>
          <svg viewBox="0 0 22 22" aria-hidden="true"><path d={place.icon} /></svg>
          {place.label}
        </a>
      {/each}
    </nav>
    <div class="account">
      {#if session.account}
        <span class="email">{session.account.email}</span>
        <button type="button" class="link" onclick={signOut}>Sign out</button>
      {:else if session.checked && !current('/sign-in')}
        <a href="/sign-in">Sign in</a>
      {/if}
    </div>
  </header>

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
  .skip {
    position: absolute;
    left: 16px;
    top: -80px;
    z-index: 10;
    padding: 14px 22px;
    border-radius: 99px;
    background: var(--ink);
    color: #fff;
  }
  .skip:focus {
    top: 8px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 24px;
    height: 88px;
    padding: 0 var(--gutter);
  }
  .brand {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
    font-size: 19px;
    font-weight: 500;
    letter-spacing: -0.015em;
    text-decoration: none;
  }
  .brand rect {
    fill: var(--drink);
  }
  .brand path {
    fill: #fff;
  }
  nav {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }
  nav a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 18px;
    border-radius: 99px;
    font-size: 16px;
    text-decoration: none;
    white-space: nowrap;
  }
  nav a:hover {
    background: var(--track);
  }
  nav a[aria-current] {
    background: var(--ground);
    color: var(--drink);
  }
  nav svg {
    display: none;
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.4;
  }
  /* As wide as "Sign in", so the menu does not move when it appears. */
  .account {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 49px;
    gap: 16px;
    font-size: 16px;
  }
  .account a,
  .account .link {
    display: flex;
    align-items: center;
    min-height: 44px;
    white-space: nowrap;
  }
  .email {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
  }
  footer {
    margin-top: 128px;
    padding: 0 var(--gutter) 64px;
    font-size: var(--note);
    color: var(--muted);
  }
  footer::before {
    content: '';
    display: block;
    margin-bottom: 32px;
    border-top: 1px solid var(--line);
  }
  footer p {
    max-width: 44em;
  }
  footer p + p {
    margin-top: 12px;
  }

  @media (max-width: 1080px) {
    .email {
      display: none;
    }
    nav a {
      padding: 0 13px;
    }
  }

  /* On a phone the navigation stands at the bottom, and gives way to the buttons of a step. */
  @media (max-width: 760px) {
    .frame {
      padding-bottom: 76px;
    }
    .making {
      padding-bottom: 92px;
    }
    header {
      height: 68px;
    }
    nav {
      position: fixed;
      z-index: 5;
      left: 0;
      right: 0;
      bottom: 0;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 0;
      margin: 0;
      padding-bottom: env(safe-area-inset-bottom, 0px);
      border-top: 1px solid var(--line);
      background: var(--paper);
    }
    nav a {
      flex-direction: column;
      justify-content: center;
      gap: 4px;
      min-height: 68px;
      padding: 0;
      border-radius: 0;
      font-size: 13px;
      line-height: 1.2;
    }
    nav a[aria-current] {
      background: none;
      font-weight: 500;
    }
    nav svg {
      display: block;
    }
    .making nav {
      display: none;
    }
    .account {
      margin-left: auto;
    }
    footer {
      margin-top: 88px;
      padding-bottom: 40px;
    }
  }
</style>
