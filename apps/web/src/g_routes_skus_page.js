import { BEVERAGE_TYPES } from '@energy-panel/panel/settings';
import { api } from '$lib/account';
import { session } from '$lib/session.svelte';
let skus = $state(null);
let loadError = $state(null);
let orgName = $state('');
let role = $state('producer');
let saving = $state(false);
let saved = $state(false);
let accountError = $state(null);
let filledFor = null;
// Fill the account form once the session is known, and load the SKUs.
$effect(() => {
    const account = session.account;
    if (!account || filledFor === account.id)
        return;
    filledFor = account.id;
    orgName = account.orgName ?? '';
    role = account.role;
    loadSkus();
});
async function loadSkus() {
    loadError = null;
    try {
        const res = await api('skus');
        if (res.ok)
            skus = res.data.skus;
        else
            loadError = 'Your SKUs could not be loaded. Reload the page to try again.';
    }
    catch {
        loadError = 'Your SKUs could not be loaded. Check your connection and reload the page.';
    }
}
async function saveAccount(event) {
    event.preventDefault();
    saving = true;
    saved = false;
    accountError = null;
    try {
        const res = await api('account', {
            method: 'PATCH',
            body: { orgName, role },
        });
        if (res.ok && res.data.account) {
            session.account = res.data.account;
            saved = true;
        }
        else {
            accountError = {
                field: res.data?.field ?? null,
                message: res.data?.message ?? 'Your details could not be saved. Try again.',
            };
        }
    }
    catch {
        accountError = {
            field: null,
            message: 'Your details could not be saved. Check your connection and try again.',
        };
    }
    finally {
        saving = false;
    }
}
let deletingSku = $state(null);
let skuMessage = $state('');
let skuError = $state(null);
async function deleteSku(sku) {
    const exports = sku.exportCount === 0
        ? ''
        : sku.exportCount === 1
            ? ' with its export and its files'
            : ` with its ${sku.exportCount} exports and their files`;
    if (!confirm(`Delete ${sku.name}${exports}? This cannot be undone.`))
        return;
    deletingSku = sku.id;
    skuMessage = '';
    skuError = null;
    try {
        const res = await api(`skus/${encodeURIComponent(sku.id)}`, {
            method: 'DELETE',
        });
        if (res.ok || res.status === 404) {
            skus = skus?.filter((s) => s.id !== sku.id) ?? null;
            skuMessage = `${sku.name} was deleted.`;
        }
        else {
            skuError = res.data?.message ?? 'The SKU could not be deleted. Try again.';
        }
    }
    catch {
        skuError = 'The SKU could not be deleted. Check your connection and try again.';
    }
    finally {
        deletingSku = null;
    }
}
let confirmEmail = $state('');
let deletingAccount = $state(false);
let accountDeleted = $state(false);
let deleteError = $state(null);
let deleteField = $state(null);
/** The server asks Stripe as well; this only saves a wasted attempt. */
const planRenews = $derived(session.account?.printReady === 'subscription' &&
    session.account.subscription?.cancelAtPeriodEnd === false);
async function deleteAccount(event) {
    event.preventDefault();
    deleteError = null;
    if (confirmEmail.trim() === '') {
        deleteError = 'Enter the email address of this account to confirm.';
        deleteField?.focus();
        return;
    }
    deletingAccount = true;
    try {
        const res = await api('account/delete', {
            method: 'POST',
            body: { email: confirmEmail },
        });
        if (res.ok) {
            accountDeleted = true;
            session.account = null;
            skus = null;
            filledFor = null;
            confirmEmail = '';
        }
        else {
            deleteError = res.data?.message ?? 'Your account could not be deleted. Try again.';
            if (res.data?.field === 'email')
                deleteField?.focus();
        }
    }
    catch {
        deleteError = 'Your account could not be deleted. Check your connection and try again.';
    }
    finally {
        deletingAccount = false;
    }
}
const beverageLabel = (id) => BEVERAGE_TYPES.find((t) => t.id === id)?.label ?? '—';
const roles = [
    { value: 'producer', label: 'Producer' },
    { value: 'printer', label: 'Printer (prepress)' },
    { value: 'designer', label: 'Designer' },
];
