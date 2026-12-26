// The generator's unsaved values, kept in this browser while its user goes through sign-in (the
// link usually opens in a new tab), so they can save them as a SKU once signed in. Stored only
// on the way to the sign-in page, used once, and ignored after an hour.
import type { FormState } from './request';

const KEY = 'energy-panel:pending-draft';
const MAX_AGE_MS = 60 * 60 * 1000;

export interface Draft {
  form: FormState;
  producer: string;
  sku: string;
  batch: string;
  /** The saved SKU these values change, if any. */
  skuId: string | null;
}

export function storeDraft(draft: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), draft }));
  } catch {
    // Storage can be unavailable (private browsing, quotas): the values are simply not kept.
  }
}

/** The pending draft, if one was stored within the hour. Leaves it in place. */
export function pendingDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { savedAt, draft } = JSON.parse(raw) as { savedAt: number; draft: Draft };
    if (!(Date.now() - savedAt < MAX_AGE_MS) || typeof draft !== 'object' || !draft) return null;
    const text = (value: unknown) => (typeof value === 'string' ? value : '');
    return {
      form: draft.form,
      producer: text(draft.producer),
      sku: text(draft.sku),
      batch: text(draft.batch),
      skuId: typeof draft.skuId === 'string' ? draft.skuId : null,
    };
  } catch {
    return null;
  }
}

/** Takes the pending draft: it is removed, so it fills the generator once. */
export function takeDraft(): Draft | null {
  const draft = pendingDraft();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to remove.
  }
  return draft;
}

/** Copies the stored values that match the form's fields and types onto a fresh form. */
export function restoreForm(base: FormState, stored: Partial<FormState>): FormState {
  const form = { ...base };
  for (const key of Object.keys(base) as Array<keyof FormState>) {
    const value = stored[key];
    if (value !== undefined && typeof value === typeof base[key]) {
      (form as Record<string, unknown>)[key] = value;
    }
  }
  return form;
}

/**
 * The label being made, kept in this tab so that a reload, or a phone that drops the page while
 * another app is open, does not lose it. A saved label is read from the account instead.
 */
const WORK_KEY = 'energy-panel:label';

export type Work = Omit<Draft, 'skuId'>;

export function keepWork(work: Work | null): void {
  try {
    if (work) sessionStorage.setItem(WORK_KEY, JSON.stringify(work));
    else sessionStorage.removeItem(WORK_KEY);
  } catch {
    // Without storage a reload starts again.
  }
}

export function recallWork(): Work | null {
  try {
    const work = JSON.parse(sessionStorage.getItem(WORK_KEY) ?? 'null') as Partial<Work> | null;
    if (typeof work?.form !== 'object' || work.form === null) return null;
    const text = (value: unknown) => (typeof value === 'string' ? value : '');
    return {
      form: work.form,
      producer: text(work.producer),
      sku: text(work.sku),
      batch: text(work.batch),
    };
  } catch {
    return null;
  }
}
