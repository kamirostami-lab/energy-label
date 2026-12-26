<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    LIST_PLAN_PRICE,
    LIST_PRICE,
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
      else loadError = 'Prices could not be loaded. Reload the page to try again.';
    } catch {
      loadError = 'Prices could not be loaded. Check your connection and reload the page.';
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
      return 'The last payment did not go through. Update your card under “Manage plan and invoices”.';
    }
    if (subscription.cancelAtPeriodEnd && end) return `Cancelled: it ends on ${end}.`;
    return end ? `Renews on ${end}.` : '';
  };

  const forSale = (id: Product['id']) =>
    billing?.available ? (billing.products.find((p) => p.id === id) ?? null) : null;
  const one = $derived(forSale('export'));
  const plan = $derived(forSale('producer'));
  const buyLabels: Readonly<Record<string, string>> = $derived({
    export: `Buy one label for ${one ? priceLabel(one) : LIST_PRICE}`,
    producer: `Subscribe for ${plan ? priceLabel(plan) : LIST_PLAN_PRICE}`,
  });
  /** What each way includes, row by row, so that the three can be read across. */
  const offers = $derived([
    {
      id: 'preview',
      name: 'Preview',
      price: 'Free',
      facts: [
        'An image marked “Preview”',
        'A4 proof, marked “Preview”',
        'One label',
        'Files kept for 90 days with an account',
        'No payment',
      ],
      product: null,
    },
    {
      id: 'export',
      name: 'One label',
      price: one ? priceLabel(one) : LIST_PRICE,
      facts: [
        'SVG and two PDFs, ready to print',
        'A4 proof',
        'One label',
        'Files kept for seven years',
        'One payment',
      ],
      product: one,
    },
    {
      id: 'producer',
      name: 'Producer plan',
      price: plan ? priceLabel(plan) : LIST_PLAN_PRICE,
      facts: [
        'SVG and two PDFs, ready to print',
        'A4 proof',
        'As many labels as you make',
        'Files kept for seven years',
        'Cancel at any time, to the end of the month paid for',
      ],
      product: plan,
    },
  ]);
</script>

<svelte:head>
  <title>Prices · Energy Panel</title>
  <meta
    name="description"
    content="Making and checking an energy statement is free. Print-ready files are A$12 for one label or A$24 a month without limit, including GST."
  />
</svelte:head>

<main id="main" class="wrap">
  <div class="head">
    <h1>Prices</h1>
    <p>Making and checking a statement is free. You pay for the files that go to print.</p>
    <p class="terms">Prices are in Australian dollars and include GST.</p>
  </div>

  {#if notice}
    <p class="msg {notice.kind}" role="status" tabindex="-1" bind:this={noticeEl}>
      {notice.text}
      {#if unconfirmed !== undefined && !confirming}
        <button type="button" class="link" onclick={() => confirm(unconfirmed ?? null)}>
          Check again
        </button>
      {/if}
    </p>
  {/if}
  {#if loadError}
    <p class="msg block" role="alert">{loadError}</p>
  {:else if billing && !billing.available}
    <p class="msg">Payments are not open yet. The free preview works now.</p>
  {/if}

  <ul class="offers">
    {#each offers as offer (offer.id)}
      <li>
        <h2>{offer.name}</h2>
        <p class="price">{offer.price}</p>
        {#each offer.facts as fact (fact)}
          <p class="fact">{fact}</p>
        {/each}
        <div class="action">
          {#if offer.id === 'preview'}
            <a class={one ? 'secondary' : 'primary'} href="/">Make a label</a>
          {:else if !offer.product}
            <span></span>
          {:else if !account}
            <a class="secondary" href="/sign-in">Sign in to buy</a>
          {:else if offer.product.mode === 'subscription' && planActive}
            <p class="current">Your plan is active.</p>
          {:else if confirming}
            <p>Confirming your payment…</p>
          {:else}
            <button
              type="button"
              class={offer.id === 'export' ? 'primary' : 'secondary'}
              onclick={() => offer.product && buy(offer.product)}
              disabled={busy !== null}
            >
              {busy === offer.id ? 'Opening checkout…' : buyLabels[offer.id]}
            </button>
          {/if}
        </div>
      </li>
    {/each}
  </ul>
  {#if error}
    <p class="msg block" role="alert">{error}</p>
  {/if}
  <p class="terms">Stripe handles the payments. Energy Panel never sees your card.</p>

  {#if account}
    <section aria-labelledby="yours-heading">
      <h2 id="yours-heading">Your account</h2>
      <ul>
        {#if planActive && account.subscription}
          <li>
            <b>{account.plan === 'printer' ? 'Printer plan' : 'Producer plan'}</b>, with no limit.
            {status(account.subscription)}
          </li>
        {:else}
          <li>No plan.</li>
        {/if}
        {#if account.exportCredits > 0}
          <li>Labels paid for and not made yet: {account.exportCredits}.</li>
        {/if}
        <li>
          {account.freeExportAvailable ? 'One free preview left.' : 'The free preview is used.'}
        </li>
      </ul>
      {#if account.billingAccount}
        <button type="button" class="secondary" onclick={manage} disabled={busy !== null}>
          {busy === 'portal' ? 'Opening…' : 'Manage plan and invoices'}
        </button>
        <p class="hint">Change or cancel the plan, update the card and download invoices.</p>
      {/if}
    </section>
  {/if}
</main>

<style>
  .offers {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(8, auto);
    gap: 0 48px;
    margin-top: 34px;
  }
  .offers li {
    display: grid;
    grid-row: span 8;
    grid-template-rows: subgrid;
    border-top: 2px solid var(--ink);
  }
  .offers h2 {
    padding-top: 14px;
    font-size: 16px;
  }
  .price {
    padding: 2px 0 16px;
    font-size: 27px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.03em;
  }
  .fact {
    padding: 12px 0;
    border-top: 1px solid var(--line);
    font-size: 14.5px;
  }
  .action {
    padding-top: 18px;
    border-top: 1px solid var(--line);
  }
  .terms {
    margin-top: 24px;
    font-size: 13.5px;
    color: var(--muted);
  }
  .head .terms {
    margin-top: 2px;
    font-size: 15px;
  }
  .current {
    font-weight: 600;
    color: var(--ok);
  }
  section {
    max-width: 420px;
    margin-top: 48px;
  }
  section h2 {
    padding-top: 12px;
    border-top: 2px solid var(--ink);
    font-size: 17px;
  }
  section ul {
    margin: 10px 0 16px;
  }
  section li {
    padding: 3px 0;
  }
  b {
    font-weight: 600;
  }

  @media (max-width: 760px) {
    .offers {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: none;
      gap: 34px;
    }
    .offers li {
      grid-row: auto;
      grid-template-rows: none;
    }
    .fact {
      padding: 8px 0;
      font-size: 14px;
    }
  }
</style>
