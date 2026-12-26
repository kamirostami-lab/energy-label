<script lang="ts">
  import { BEVERAGE_TYPES } from '@energy-panel/panel/settings';
  import Vessel from '$lib/components/Vessel.svelte';
  import { api, shortDate, type Account, type SkuSummary } from '$lib/account';
  import { DRINKS, vesselFor } from '$lib/drinks';
  import { session } from '$lib/session.svelte';
  import { volume } from '$lib/steps';

  let skus = $state<SkuSummary[] | null>(null);
  let loadError = $state<string | null>(null);

  let orgName = $state('');
  let role = $state<Account['role']>('producer');
  let saving = $state(false);
  let saved = $state(false);
  let accountError = $state<{ field: string | null; message: string } | null>(null);
  let filledFor: string | null = null;

  // Fill the account form once the session is known, and load the labels.
  $effect(() => {
    const account = session.account;
    if (!account || filledFor === account.id) return;
    filledFor = account.id;
    orgName = account.orgName ?? '';
    role = account.role;
    loadSkus();
  });

  async function loadSkus() {
    loadError = null;
    try {
      const res = await api<{ skus: SkuSummary[] }>('skus');
      if (res.ok) skus = res.data.skus;
      else loadError = 'Your labels could not be loaded. Reload the page to try again.';
    } catch {
      loadError = 'Your labels could not be loaded. Check your connection and reload the page.';
    }
  }

  async function saveAccount(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    saved = false;
    accountError = null;
    try {
      const res = await api<{ account?: Account; message?: string; field?: string }>('account', {
        method: 'PATCH',
        body: { orgName, role },
      });
      if (res.ok && res.data.account) {
        session.account = res.data.account;
        saved = true;
      } else {
        accountError = {
          field: res.data?.field ?? null,
          message: res.data?.message ?? 'Your details could not be saved. Try again.',
        };
      }
    } catch {
      accountError = {
        field: null,
        message: 'Your details could not be saved. Check your connection and try again.',
      };
    } finally {
      saving = false;
    }
  }

  let deletingSku = $state<string | null>(null);
  let skuMessage = $state('');
  let skuError = $state<string | null>(null);

  async function deleteSku(sku: SkuSummary) {
    const exports =
      sku.exportCount === 0
        ? ''
        : sku.exportCount === 1
          ? ' with its export and its files'
          : ` with its ${sku.exportCount} exports and their files`;
    if (!confirm(`Delete ${sku.name}${exports}? This cannot be undone.`)) return;
    deletingSku = sku.id;
    skuMessage = '';
    skuError = null;
    try {
      const res = await api<{ message?: string }>(`skus/${encodeURIComponent(sku.id)}`, {
        method: 'DELETE',
      });
      if (res.ok || res.status === 404) {
        skus = skus?.filter((s) => s.id !== sku.id) ?? null;
        skuMessage = `${sku.name} was deleted.`;
      } else {
        skuError = res.data?.message ?? 'The label could not be deleted. Try again.';
      }
    } catch {
      skuError = 'The label could not be deleted. Check your connection and try again.';
    } finally {
      deletingSku = null;
    }
  }

  let confirmEmail = $state('');
  let deletingAccount = $state(false);
  let accountDeleted = $state(false);
  let deleteError = $state<string | null>(null);
  let deleteField = $state<HTMLInputElement | null>(null);
  /** The server asks Stripe as well; this only saves a wasted attempt. */
  const planRenews = $derived(
    session.account?.printReady === 'subscription' &&
      session.account.subscription?.cancelAtPeriodEnd === false,
  );

  async function deleteAccount(event: SubmitEvent) {
    event.preventDefault();
    deleteError = null;
    if (confirmEmail.trim() === '') {
      deleteError = 'Enter the email address of this account to confirm.';
      deleteField?.focus();
      return;
    }
    deletingAccount = true;
    try {
      const res = await api<{ message?: string; field?: string }>('account/delete', {
        method: 'POST',
        body: { email: confirmEmail },
      });
      if (res.ok) {
        accountDeleted = true;
        session.account = null;
        skus = null;
        filledFor = null;
        confirmEmail = '';
      } else {
        deleteError = res.data?.message ?? 'Your account could not be deleted. Try again.';
        if (res.data?.field === 'email') deleteField?.focus();
      }
    } catch {
      deleteError = 'Your account could not be deleted. Check your connection and try again.';
    } finally {
      deletingAccount = false;
    }
  }

  // All containers in the list are drawn at one scale.
  const SPACE = { halfWidth: 46, height: 300 };

  /** "Komms-Haus. Fortified wine, 21.1%, 720 mL", as far as it has been entered. */
  function describe(sku: SkuSummary): string {
    const { abv, package_ml } = sku.inputs;
    const facts = [
      BEVERAGE_TYPES.find((t) => t.id === sku.beverageType)?.label,
      typeof abv === 'number' && `${abv}%`,
      typeof package_ml === 'number' && volume(package_ml),
    ].filter(Boolean);
    return [sku.producer, facts.join(', ')].filter(Boolean).join('. ');
  }

  function exported(sku: SkuSummary): string {
    if (!sku.lastExport) return 'No files made yet';
    const when = shortDate(sku.lastExport.createdAt);
    return sku.exportCount === 1
      ? `Exported ${when}`
      : `Exported ${sku.exportCount} times, last ${when}`;
  }

  const deletion =
    'This deletes your labels, your export records and all their files. It cannot be undone, so ' +
    'download what you need first. Stripe keeps the invoices of your purchases.';
  const roles: Array<{ value: Account['role']; label: string }> = [
    { value: 'producer', label: 'Producer' },
    { value: 'printer', label: 'Printer (prepress)' },
    { value: 'designer', label: 'Designer' },
  ];
</script>

<svelte:head>
  <title>My labels · Energy Panel</title>
</svelte:head>

<main id="main" class="wrap">
  <div class="head bar">
    <div>
      <h1>My labels</h1>
      <p>
        Every label you have saved. Print-ready files are kept for seven years and previews for 90
        days.
      </p>
    </div>
    {#if session.account}
      <a class="primary" href="/">New label</a>
    {/if}
  </div>

  {#if !session.checked}
    <p class="empty">Loading…</p>
  {:else if !session.account}
    {#if accountDeleted}
      <p class="msg ok" role="status">
        Your account and everything stored for it have been deleted.
      </p>
    {/if}
    <p class="empty">Sign in to see your labels, with the files made for each one.</p>
    <a class="primary" href="/sign-in">Sign in</a>
  {:else}
    {#if loadError}
      <p class="msg block" role="alert">{loadError}</p>
    {:else if skus === null}
      <p class="empty">Loading…</p>
    {:else if skus.length === 0}
      <p class="empty">No labels yet. Make one, then select <b>Save label</b> in its last step.</p>
    {:else}
      <ul class="labels">
        {#each skus as sku (sku.id)}
          {@const type = sku.beverageType ?? 'other'}
          <li>
            <Vessel
              kind={vesselFor(type, sku.options.package_word ?? '')}
              drink={DRINKS[type]}
              totalMl={sku.inputs.package_ml}
              servingMl={sku.inputs.serving_ml}
              space={SPACE}
            />
            <div class="name">
              <h2>{sku.name}{sku.vintageOrBatch ? `, ${sku.vintageOrBatch}` : ''}</h2>
              <p>{describe(sku)}</p>
            </div>
            <div class="state">
              <p>{exported(sku)}</p>
              {#if sku.lastExport}
                <p>Rules version {sku.lastExport.rulesVersion}</p>
              {/if}
            </div>
            <a
              class="secondary"
              href="/?sku={encodeURIComponent(sku.id)}"
              aria-label="Open {sku.name}"
            >
              Open
            </a>
            <button
              type="button"
              class="link"
              aria-label="Delete {sku.name}"
              onclick={() => deleteSku(sku)}
              disabled={deletingSku !== null}
            >
              {deletingSku === sku.id ? 'Deleting…' : 'Delete'}
            </button>
          </li>
        {/each}
      </ul>
      <div class="actions">
        <a class="secondary" href="/api/skus.csv" download>Download the list (CSV)</a>
        {#if skus.some((s) => s.exportCount > 0)}
          <a class="secondary" href="/api/exports.csv" download>
            Download the export record (CSV)
          </a>
        {/if}
      </div>
    {/if}
    <p class="saved" role="status">{skuMessage}</p>
    {#if skuError}
      <p class="msg block" role="alert">{skuError}</p>
    {/if}

    <div class="account">
      <section aria-labelledby="account-heading">
        <h2 id="account-heading">Account</h2>
        <p class="quiet">Signed in as <b>{session.account.email}</b>.</p>
        <form novalidate onsubmit={saveAccount}>
          <div class="field">
            <label for="org-name">Organisation name</label>
            <input
              id="org-name"
              type="text"
              autocomplete="organization"
              maxlength="80"
              bind:value={orgName}
              oninput={() => (saved = false)}
              aria-invalid={accountError?.field === 'orgName'}
              aria-describedby="org-name-hint"
            />
            <p class="hint" id="org-name-hint">Fills in the producer of new labels.</p>
          </div>
          <div class="field">
            <label for="role">Role</label>
            <select id="role" bind:value={role} onchange={() => (saved = false)}>
              {#each roles as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          </div>
          <div class="actions">
            <button type="submit" class="secondary" disabled={saving}>
              {saving ? 'Saving…' : 'Save account details'}
            </button>
            <p class="saved" role="status">{saved ? 'Account details saved.' : ''}</p>
          </div>
          {#if accountError}
            <p class="msg block" role="alert">{accountError.message}</p>
          {/if}
        </form>
        <p class="hint">Your plan and invoices are under <a href="/billing">Prices</a>.</p>
      </section>

      <section aria-labelledby="delete-heading">
        <h2 id="delete-heading">Delete the account</h2>
        {#if planRenews}
          <p class="quiet">Cancel your plan under <a href="/billing">Prices</a> first.</p>
        {:else}
          <p class="quiet">{deletion}</p>
          {#if session.account.exportCredits > 0}
            <p class="msg warning">
              Files paid for and not made yet are lost too: {session.account.exportCredits}.
            </p>
          {/if}
          <form novalidate onsubmit={deleteAccount}>
            <div class="field">
              <label for="confirm-email">Email address of this account</label>
              <input
                id="confirm-email"
                type="email"
                autocomplete="off"
                bind:value={confirmEmail}
                bind:this={deleteField}
                aria-invalid={deleteError !== null}
                aria-describedby="confirm-email-hint"
              />
              <p class="hint" id="confirm-email-hint">Type it to confirm.</p>
            </div>
            {#if deleteError}
              <p class="msg block" role="alert">{deleteError}</p>
            {/if}
            <div class="actions">
              <button type="submit" class="secondary danger" disabled={deletingAccount}>
                {deletingAccount ? 'Deleting…' : 'Delete my account'}
              </button>
            </div>
          </form>
        {/if}
      </section>
    </div>
  {/if}
</main>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: flex-end;
    justify-content: space-between;
  }
  .empty {
    margin: 30px 0 18px;
  }
  .labels {
    margin-top: 30px;
    border-top: 2px solid var(--ink);
  }
  .labels li {
    display: grid;
    grid-template-columns: 46px minmax(0, 3fr) minmax(0, 2fr) auto auto;
    gap: 0 20px;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  .labels :global(svg) {
    width: 40px;
    height: 58px;
  }
  .labels h2 {
    font-size: 15.5px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .labels p {
    font-size: 13.5px;
    color: var(--muted);
  }
  .labels .state p:first-child {
    font-weight: 500;
    color: var(--ink);
  }
  .labels .link {
    min-height: 44px;
    font-size: 14px;
  }
  .actions {
    margin-top: 20px;
  }
  .saved {
    margin-top: 12px;
    font-weight: 500;
    color: var(--ok);
  }
  .actions .saved {
    margin-top: 0;
  }
  .account {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 420px));
    gap: 44px 72px;
    margin-top: 56px;
  }
  .account h2 {
    padding-top: 12px;
    border-top: 2px solid var(--ink);
    font-size: 17px;
  }
  .quiet {
    margin-top: 10px;
    color: var(--muted);
  }
  .account .hint {
    margin-top: 12px;
  }
  .field .hint {
    margin-top: 7px;
  }
  b {
    font-weight: 600;
  }
  .danger {
    border-color: var(--block);
    color: var(--block);
  }

  @media (max-width: 760px) {
    .labels li {
      grid-template-columns: 38px minmax(0, 1fr) auto;
      gap: 2px 12px;
    }
    .labels :global(svg) {
      grid-row: 1 / 3;
      width: 34px;
      height: 52px;
    }
    .labels .state {
      grid-row: 2;
      grid-column: 2;
    }
    .labels .secondary {
      grid-row: 1;
      grid-column: 3;
    }
    .labels .link {
      grid-row: 2;
      grid-column: 3;
    }
    .account {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
