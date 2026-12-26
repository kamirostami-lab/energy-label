<script lang="ts">
  import { BEVERAGE_TYPES } from '@energy-panel/panel/settings';
  import { api, shortDate, type Account, type SkuSummary } from '$lib/account';
  import { session } from '$lib/session.svelte';

  let skus = $state<SkuSummary[] | null>(null);
  let loadError = $state<string | null>(null);

  let orgName = $state('');
  let role = $state<Account['role']>('producer');
  let saving = $state(false);
  let saved = $state(false);
  let accountError = $state<{ field: string | null; message: string } | null>(null);
  let filledFor: string | null = null;

  // Fill the account form once the session is known, and load the SKUs.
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
      else loadError = 'Your SKUs could not be loaded. Reload the page to try again.';
    } catch {
      loadError = 'Your SKUs could not be loaded. Check your connection and reload the page.';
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
        skuError = res.data?.message ?? 'The SKU could not be deleted. Try again.';
      }
    } catch {
      skuError = 'The SKU could not be deleted. Check your connection and try again.';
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

  const beverageLabel = (id: string | null) =>
    BEVERAGE_TYPES.find((t) => t.id === id)?.label ?? '—';
  const roles: Array<{ value: Account['role']; label: string }> = [
    { value: 'producer', label: 'Producer' },
    { value: 'printer', label: 'Printer (prepress)' },
    { value: 'designer', label: 'Designer' },
  ];
</script>

<svelte:head>
  <title>Your SKUs · Energy Panel</title>
</svelte:head>

<main id="main" class="wrap">
  <h1>Your SKUs</h1>

  {#if !session.checked}
    <p>Loading…</p>
  {:else if !session.account}
    {#if accountDeleted}
      <p class="msg ok" role="status">
        Your account and everything stored for it have been deleted.
      </p>
    {/if}
    <p>
      <a href="/sign-in">Sign in</a> to see your SKUs: each product’s values, and every export with the
      rules version it used.
    </p>
  {:else}
    <section aria-labelledby="skus-heading">
      <div class="bar">
        <h2 id="skus-heading">Saved SKUs</h2>
        <div class="actions">
          <a href="/">New SKU</a>
          {#if skus && skus.length > 0}
            <a href="/api/skus.csv" download>Download the list (CSV)</a>
          {/if}
          {#if skus?.some((s) => s.exportCount > 0)}
            <a href="/api/exports.csv" download>Download the export record (CSV)</a>
          {/if}
        </div>
      </div>
      {#if loadError}
        <p class="msg block" role="alert">{loadError}</p>
      {:else if skus === null}
        <p>Loading…</p>
      {:else if skus.length === 0}
        <p>
          No SKUs yet. Enter a product in the <a href="/">generator</a> and select
          <strong>Save SKU</strong>.
        </p>
      {:else}
        <div class="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Producer</th>
                <th scope="col">Beverage</th>
                <th scope="col">Vintage or batch</th>
                <th scope="col">Last export</th>
                <th scope="col">Rules version</th>
                <th scope="col" class="number">Exports</th>
                <th scope="col">Updated</th>
                <th scope="col"><span class="visually-hidden">Delete</span></th>
              </tr>
            </thead>
            <tbody>
              {#each skus as sku (sku.id)}
                <tr>
                  <th scope="row"><a href="/?sku={encodeURIComponent(sku.id)}">{sku.name}</a></th>
                  <td>{sku.producer ?? '—'}</td>
                  <td>{beverageLabel(sku.beverageType)}</td>
                  <td>{sku.vintageOrBatch ?? '—'}</td>
                  <td>{sku.lastExport ? shortDate(sku.lastExport.createdAt) : 'Not exported'}</td>
                  <td>{sku.lastExport?.rulesVersion ?? '—'}</td>
                  <td class="number">{sku.exportCount}</td>
                  <td>{shortDate(sku.updatedAt)}</td>
                  <td>
                    <button
                      type="button"
                      class="delete"
                      aria-label="Delete {sku.name}"
                      onclick={() => deleteSku(sku)}
                      disabled={deletingSku !== null}
                    >
                      {deletingSku === sku.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="hint">
          Open a SKU to change its values, export it, or download the files of an earlier export.
        </p>
        <p class="hint">Each export shows the date until which its files are kept.</p>
      {/if}
      <p class="saved" role="status">{skuMessage}</p>
      {#if skuError}
        <p class="msg block" role="alert">{skuError}</p>
      {/if}
    </section>

    <section aria-labelledby="account-heading">
      <h2 id="account-heading">Account</h2>
      <p>Signed in as <strong>{session.account.email}</strong>.</p>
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
          <p class="hint" id="org-name-hint">Fills in the producer for new SKUs.</p>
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
          <button type="submit" class="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save account details'}
          </button>
          <p class="saved" role="status">{saved ? 'Account details saved.' : ''}</p>
        </div>
        {#if accountError}
          <p class="msg block" role="alert">{accountError.message}</p>
        {/if}
      </form>
      <p class="hint">
        Print-ready exports, single or on a plan, and invoices: <a href="/billing"
          >Plans and billing</a
        >.
      </p>
    </section>

    <section aria-labelledby="delete-heading">
      <h2 id="delete-heading">Delete account</h2>
      {#if planRenews}
        <p>Cancel your plan under <a href="/billing">Plans and billing</a> first.</p>
      {:else}
        <p>
          This deletes your SKUs, your export records and all their files. It cannot be undone, so
          download what you need first. Stripe keeps the invoices of your purchases.
        </p>
        {#if session.account.exportCredits > 0}
          <p class="msg warning">
            Unused bought exports are deleted too: {session.account.exportCredits}.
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
          <button type="submit" class="secondary danger" disabled={deletingAccount}>
            {deletingAccount ? 'Deleting…' : 'Delete my account'}
          </button>
        </form>
      {/if}
    </section>
  {/if}
</main>

<style>
  .wrap {
    max-width: 78rem;
    margin: 0 auto;
    padding: 1.5rem 1rem 0;
  }
  h1 {
    font-size: 1.75rem;
  }
  h2 {
    font-size: 1.25rem;
  }
  section {
    margin-bottom: 2.25rem;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem 1.5rem;
    margin-bottom: 0.75rem;
  }
  .bar h2 {
    margin: 0;
  }
  .table {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    min-width: 44rem;
  }
  th,
  td {
    text-align: left;
    padding: 0.5rem 0.75rem 0.5rem 0;
    border-bottom: 1px solid var(--line);
    vertical-align: top;
  }
  thead th {
    font-size: 0.875rem;
    color: var(--muted);
    font-weight: 600;
  }
  tbody th {
    font-weight: 600;
  }
  .number {
    text-align: right;
  }
  .saved {
    margin: 0;
    color: var(--ok);
    font-weight: 600;
  }
  button.delete {
    font: inherit;
    padding: 0;
    border: 0;
    background: none;
    color: var(--block);
    text-decoration: underline;
    cursor: pointer;
  }
  button.danger {
    margin-top: 0.75rem;
    border-color: var(--block);
    color: var(--block);
  }
</style>
