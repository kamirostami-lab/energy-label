export {};
  import { onMount, tick } from 'svelte';
  import {
    api,
    openPortal,
    priceLabel,
    shortDate,
    shows,
    startCheckout,
    takeCheckoutResult,
    type Billing,
    type Product,
  } from '$lib/account';
  import { session, waitForAccount } from '$lib/session.svelte';

  let billing = $state<Billing | null>(null);
  let loadError = $state<string | null>(null);
  let busy = $state<string | null>(null);
  let error = $state<string | null>(null);
  let notice = $state<{ text: string; kind: 'ok' | 'note' } | null>(null);
  let noticeEl = $state<HTMLElement | null>(null);
  /** Back from Checkout, waiting for Stripe's webhook: nothing more can be bought meanwhile. */
  let confirming = $state(false);
  /** A payment not confirmed in time: what was bought, for "Check again". */
  let unconfirmed = $state<Product['id'] | null | undefined>(undefined);

  const account = $derived(session.account ?? billing?.account ?? null);
  const planActive = $derived(account?.printReady === 'subscription');

  async function load() {
    try {
      const res = await api<Billing>('billing');
      if (res.ok) billing = res.data;
      else loadError = 'Plans could not be loaded. Reload the page to try again.';
    } catch {
      loadError = 'Plans could not be loaded. Check your connection and reload the page.';
    }
  }

  onMount(() => {
    const result = takeCheckoutResult();
    load();
    if (result?.outcome === 'cancelled') {
      notice = { text: 'Checkout was cancelled. Nothing was charged.', kind: 'note' };
    } else if (result?.outcome === 'complete') {
      confirm(result.product);
    }
  });

  /** Back from Stripe Checkout: waits for the webhook to record the payment. */
  async function confirm(product: Product['id'] | null) {
    notice = { text: 'Payment received. Confirming it with Stripe…', kind: 'note' };
    unconfirmed = undefined;
    confirming = true;
    const confirmed = await waitForAccount(shows(product)).finally(() => (confirming = false));
    notice = confirmed
      ? { text: 'Payment confirmed. Thank you.', kind: 'ok' }
      : {
          text: 'Payment received. Stripe has not confirmed it yet; it can take a minute.',
          kind: 'note',
        };
    if (!confirmed) unconfirmed = product;
    await load();
    await tick();
    noticeEl?.focus();
  }

  async function buy(product: Product) {
    busy = product.id;
    error = await startCheckout(product.id);
    if (error) busy = null;
  }

  async function manage() {
    busy = 'portal';
    error = await openPortal();
    if (error) busy = null;
  }

  const status = (subscription: NonNullable<NonNullable<typeof account>['subscription']>) => {
    const end = subscription.currentPeriodEnd ? shortDate(subscription.currentPeriodEnd) : null;
    if (subscription.status === 'past_due') {
      return 'The last payment did not go through. Update your card under Manage billing.';
    }
    if (subscription.cancelAtPeriodEnd && end) return `Cancelled: it ends on ${end}.`;
    return end ? `Renews on ${end}.` : '';
  };
