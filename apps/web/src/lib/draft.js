const KEY = 'energy-panel:pending-draft';
const MAX_AGE_MS = 60 * 60 * 1000;
export function storeDraft(draft) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), draft }));
    }
    catch {
        // Storage can be unavailable (private browsing, quotas): the values are simply not kept.
    }
}
/** The pending draft, if one was stored within the hour. Leaves it in place. */
export function pendingDraft() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw)
            return null;
        const { savedAt, draft } = JSON.parse(raw);
        if (!(Date.now() - savedAt < MAX_AGE_MS) || typeof draft !== 'object' || !draft)
            return null;
        const text = (value) => (typeof value === 'string' ? value : '');
        return {
            form: draft.form,
            producer: text(draft.producer),
            sku: text(draft.sku),
            batch: text(draft.batch),
            skuId: typeof draft.skuId === 'string' ? draft.skuId : null,
        };
    }
    catch {
        return null;
    }
}
/** Takes the pending draft: it is removed, so it fills the generator once. */
export function takeDraft() {
    const draft = pendingDraft();
    try {
        localStorage.removeItem(KEY);
    }
    catch {
        // Nothing to remove.
    }
    return draft;
}
/** Copies the stored values that match the form's fields and types onto a fresh form. */
export function restoreForm(base, stored) {
    const form = { ...base };
    for (const key of Object.keys(base)) {
        const value = stored[key];
        if (value !== undefined && typeof value === typeof base[key]) {
            form[key] = value;
        }
    }
    return form;
}
/**
 * The label being made, kept in this tab so that a reload, or a phone that drops the page while
 * another app is open, does not lose it. A saved label is read from the account instead.
 */
const WORK_KEY = 'energy-panel:label';
export function keepWork(work) {
    try {
        if (work)
            sessionStorage.setItem(WORK_KEY, JSON.stringify(work));
        else
            sessionStorage.removeItem(WORK_KEY);
    }
    catch {
        // Without storage a reload starts again.
    }
}
export function recallWork() {
    try {
        const work = JSON.parse(sessionStorage.getItem(WORK_KEY) ?? 'null');
        if (typeof work?.form !== 'object' || work.form === null)
            return null;
        const text = (value) => (typeof value === 'string' ? value : '');
        return {
            form: work.form,
            producer: text(work.producer),
            sku: text(work.sku),
            batch: text(work.batch),
        };
    }
    catch {
        return null;
    }
}
