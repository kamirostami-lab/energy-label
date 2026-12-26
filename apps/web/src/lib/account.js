/** JSON request to the API; returns the parsed body and status, never throws on 4xx. */
export async function api(path, init = {}) {
    const res = await fetch(`/api/${path}`, {
        method: init.method ?? 'GET',
        headers: init.body === undefined ? {} : { 'content-type': 'application/json' },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    const data = res.headers.get('content-type')?.includes('application/json')
        ? await res.json()
        : null;
    return { ok: res.ok, status: res.status, data: data };
}
/** "30 Sep 2026" */
export function shortDate(iso) {
    return new Date(iso).toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}
/** "A$12", or "A$12.50" when there are cents. */
export function money(amount, currency) {
    const value = amount % 100 === 0 ? String(amount / 100) : (amount / 100).toFixed(2);
    return currency === 'aud' ? `A$${value}` : `${currency.toUpperCase()} ${value}`;
}
/** "A$24 a month" or "A$12". */
export const priceLabel = (product) => `${money(product.amount, product.currency)}${product.interval === 'month' ? ' a month' : product.interval ? ` a ${product.interval}` : ''}`;
/** What one label's files cost (decision D2), shown until Stripe's own price has been read. */
export const LIST_PRICE = 'A$12';
/** Sends the browser to Stripe Checkout; resolves with the refusal's message if there is one. */
export async function startCheckout(product, skuId) {
    try {
        const res = await api('billing/checkout', {
            method: 'POST',
            body: { product, ...(skuId ? { skuId } : {}) },
        });
        if (res.ok && res.data?.url) {
            location.assign(res.data.url);
            return '';
        }
        return res.data?.message ?? 'Checkout could not be started. Try again.';
    }
    catch {
        return 'Checkout could not be started. Check your connection and try again.';
    }
}
/** Sends the browser to the Stripe Customer Portal: plan, card, invoices. */
export async function openPortal() {
    try {
        const res = await api('billing/portal', { method: 'POST' });
        if (res.ok && res.data?.url) {
            location.assign(res.data.url);
            return '';
        }
        return res.data?.message ?? 'Billing could not be opened. Try again.';
    }
    catch {
        return 'Billing could not be opened. Check your connection and try again.';
    }
}
/** Takes ?checkout=complete|cancelled&product=… (Stripe's way back) off the address. */
export function takeCheckoutResult() {
    const url = new URL(location.href);
    const result = url.searchParams.get('checkout');
    if (result === null)
        return null;
    const product = url.searchParams.get('product');
    url.searchParams.delete('checkout');
    url.searchParams.delete('product');
    // The router may still be starting: the history API directly, keeping its state.
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
    return {
        outcome: result === 'complete' ? 'complete' : 'cancelled',
        product: product === 'export' || product === 'producer' || product === 'printer' ? product : null,
    };
}
/** True once the account shows what was bought: a credit, or the plan. */
export const shows = (product) => (account) => product === 'producer' || product === 'printer'
    ? account.printReady === 'subscription'
    : account.printReady !== null;
