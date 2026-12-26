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
      <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
        <rect width="30" height="30" rx="7" />
        <path d="M8 7h14v4H12v2h6v4h-6v2h10v4H8z" />
      </svg>
      <span>
        <b>Energy Panel</b>
        <small>Energy statements for drink labels in Australia and New Zealand</small>
      </span>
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
        <a class="secondary" href="/sign-in">Sign in</a>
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
    top: -60px;
    z-index: 10;
    padding: 12px 18px;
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
    gap: 28px;
    height: 64px;
    padding: 0 var(--gutter);
  }
  .brand {
    display: flex;
    flex: none;
    align-items: center;
    gap: 11px;
    text-decoration: none;
  }
  .brand rect {
    fill: var(--drink);
  }
  .brand path {
    fill: #fff;
  }
  .brand b {
    display: block;
    font-size: 16px;
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  .brand small {
    display: block;
    font-size: 12.5px;
    line-height: 1.3;
    color: var(--muted);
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
    padding: 0 13px;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
  }
  nav a:hover {
    background: var(--track);
  }
  nav a[aria-current] {
    background: var(--ground);
    color: var(--drink);
    font-weight: 600;
  }
  nav svg {
    display: none;
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
  }
  .account {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 14px;
  }
  .account .link {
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
    margin-top: 72px;
    padding: 22px var(--gutter) 40px;
    font-size: 13px;
    color: var(--muted);
  }
  footer::before {
    content: '';
    display: block;
    margin-bottom: 22px;
    border-top: 1px solid var(--line);
  }
  footer p {
    max-width: 78ch;
  }
  footer p + p {
    margin-top: 6px;
  }

  @media (max-width: 1080px) {
    .brand small,
    .email {
      display: none;
    }
  }

  /* On a phone the navigation stands at the bottom, and gives way to the buttons of a step. */
  @media (max-width: 760px) {
    .frame {
      padding-bottom: 72px;
    }
    .making {
      padding-bottom: 84px;
    }
    header {
      height: 56px;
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
      gap: 3px;
      min-height: 58px;
      padding: 0;
      border-radius: 0;
      font-size: 12px;
    }
    nav a[aria-current] {
      background: none;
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
      margin-top: 48px;
    }
  }
</style>
