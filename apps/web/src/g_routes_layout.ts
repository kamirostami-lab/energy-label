export {};
  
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
    { href: '/billing', label: 'Prices', icon: 'M3.5 6h15v10h-15zM11 8.8v4.4' },
  ];
  const current = (path: string) => (page.url.pathname === path ? 'page' : undefined);
