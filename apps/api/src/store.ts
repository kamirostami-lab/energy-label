// D1 queries. Every query that reads an account's data takes the account id, so one account can
// never reach another's SKUs or exports.
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

export type Role = 'producer' | 'printer' | 'designer';
export const ROLES: readonly Role[] = ['producer', 'printer', 'designer'];

export interface AccountRow {
  id: string;
  email: string;
  org_name: string | null;
  role: Role;
  /** free, or the plan an exporting subscription grants (producer, printer). */
  plan: string;
  stripe_customer_id: string | null;
  free_export_used_at: string | null;
  created_at: string;
  export_credits: number;
  subscription_id: string | null;
  subscription_status: string | null;
  subscription_period_end: string | null;
  subscription_cancel_at_period_end: number;
}

export interface SkuRow {
  id: string;
  account_id: string;
  name: string;
  producer: string | null;
  beverage_type: string | null;
  abv: number | null;
  package_ml: number | null;
  serving_ml: number | null;
  servings: number | null;
  kj_per_100ml: number | null;
  cal_per_100ml: number | null;
  package_word: string | null;
  vintage_or_batch: string | null;
  package_surface_area_cm2: number | null;
  nip_displayed: number | null;
  standardised_beverage: number | null;
  options_json: string;
  created_at: string;
  updated_at: string;
}

export interface SkuListRow extends SkuRow {
  export_count: number;
  last_export_at: string | null;
  last_rules_version: string | null;
  last_output_hash: string | null;
}

export interface ExportRow {
  id: string;
  sku_id: string;
  account_id: string;
  rules_version: string;
  inputs_json: string;
  options_json: string;
  details_json: string;
  issued_on: string;
  watermarked: number;
  /** Print-ready artwork; null on previews, which are pixels only (since migration 0003). */
  svg_key: string | null;
  pdf_key: string | null;
  pdf14_key: string | null;
  /** The preview's panel image; null on print-ready exports and on earlier previews. */
  png_key: string | null;
  proof_key: string;
  output_hash: string;
  created_at: string;
  /** free (the watermarked preview), credit (a bought export) or subscription. */
  entitlement: 'free' | 'credit' | 'subscription';
  /** When its files were deleted at the end of their period (./retention.ts); null while kept. */
  files_deleted_at: string | null;
}

export interface PurchaseRow {
  checkout_session_id: string;
  account_id: string;
  product: 'export' | 'producer' | 'printer';
  amount_total: number | null;
  currency: string | null;
  created_at: string;
}

export interface SubscriptionState {
  plan: string;
  subscription_id: string;
  subscription_status: string;
  subscription_period_end: string | null;
  subscription_cancel_at_period_end: number;
}

// Accounts

export const accountById = (db: D1Database, id: string) =>
  db.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first<AccountRow>();

/** The account for an email, created on first sign-in. */
export async function accountForEmail(
  db: D1Database,
  email: string,
  newId: string,
  now: string,
): Promise<AccountRow> {
  await db
    .prepare('INSERT OR IGNORE INTO accounts (id, email, created_at) VALUES (?, ?, ?)')
    .bind(newId, email, now)
    .run();
  const account = await db
    .prepare('SELECT * FROM accounts WHERE email = ?')
    .bind(email)
    .first<AccountRow>();
  if (!account) throw new Error('account not stored');
  return account;
}

export async function updateAccount(
  db: D1Database,
  id: string,
  changes: { orgName?: string | null; role?: Role },
): Promise<void> {
  if (changes.orgName !== undefined) {
    await db
      .prepare('UPDATE accounts SET org_name = ? WHERE id = ?')
      .bind(changes.orgName, id)
      .run();
  }
  if (changes.role !== undefined) {
    await db.prepare('UPDATE accounts SET role = ? WHERE id = ?').bind(changes.role, id).run();
  }
}

/** Deletes every file under a prefix, a listing page (at most 1,000 keys, R2's limit) at a time. */
async function deletePrefix(bucket: R2Bucket, prefix: string): Promise<void> {
  for (;;) {
    const page = await bucket.list({ prefix });
    if (page.objects.length > 0) await bucket.delete(page.objects.map((o) => o.key));
    if (!page.truncated) return;
  }
}

/**
 * Deletes an account with everything stored for it: files, SKUs, exports, sessions, purchases and
 * sign-in links. The files go first, so a failure leaves records that can be deleted again rather
 * than files nothing points to. Stripe keeps its own customer and invoice records.
 */
export async function deleteAccount(
  db: D1Database,
  bucket: R2Bucket | undefined,
  account: Pick<AccountRow, 'id' | 'email'>,
): Promise<void> {
  if (bucket) await deletePrefix(bucket, `exports/${account.id}/`);
  await db.batch([
    db.prepare('DELETE FROM exports WHERE account_id = ?').bind(account.id),
    db.prepare('DELETE FROM skus WHERE account_id = ?').bind(account.id),
    db.prepare('DELETE FROM sessions WHERE account_id = ?').bind(account.id),
    db.prepare('DELETE FROM purchases WHERE account_id = ?').bind(account.id),
    db.prepare('DELETE FROM login_tokens WHERE email = ?').bind(account.email),
    db.prepare('DELETE FROM accounts WHERE id = ?').bind(account.id),
  ]);
}

// Billing

export const accountByStripeCustomer = (db: D1Database, customer: string) =>
  db
    .prepare('SELECT * FROM accounts WHERE stripe_customer_id = ?')
    .bind(customer)
    .first<AccountRow>();

/** Stores the account's Stripe customer unless it has one; returns the one it keeps. */
export async function setStripeCustomer(
  db: D1Database,
  id: string,
  customer: string,
): Promise<string> {
  await db
    .prepare(
      'UPDATE accounts SET stripe_customer_id = ? WHERE id = ? AND stripe_customer_id IS NULL',
    )
    .bind(customer, id)
    .run();
  const row = await db
    .prepare('SELECT stripe_customer_id FROM accounts WHERE id = ?')
    .bind(id)
    .first<{ stripe_customer_id: string | null }>();
  return row?.stripe_customer_id ?? customer;
}

/**
 * Records a paid Checkout Session and, for a bought export, grants its credit, in one batch: a
 * failure leaves neither, so Stripe's retry records both. `recorded` is false when the session was
 * recorded before (a redelivered event); `credited` is true only for the delivery that granted it.
 */
export async function recordPurchase(
  db: D1Database,
  row: PurchaseRow,
  grantCredit: boolean,
): Promise<{ recorded: boolean; credited: boolean }> {
  const insert = db
    .prepare(
      'INSERT OR IGNORE INTO purchases (checkout_session_id, account_id, product, amount_total, currency, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(
      row.checkout_session_id,
      row.account_id,
      row.product,
      row.amount_total,
      row.currency,
      row.created_at,
    );
  if (!grantCredit) {
    const result = await insert.run();
    return { recorded: result.meta.changes === 1, credited: false };
  }
  const [inserted, credited] = await db.batch([
    insert,
    db
      .prepare(
        'UPDATE accounts SET export_credits = export_credits + 1 WHERE id = ? AND EXISTS (SELECT 1 FROM purchases WHERE checkout_session_id = ? AND credited_at IS NULL)',
      )
      .bind(row.account_id, row.checkout_session_id),
    db
      .prepare(
        'UPDATE purchases SET credited_at = ? WHERE checkout_session_id = ? AND credited_at IS NULL',
      )
      .bind(row.created_at, row.checkout_session_id),
  ]);
  return { recorded: inserted!.meta.changes === 1, credited: credited!.meta.changes === 1 };
}

export async function updateSubscription(
  db: D1Database,
  id: string,
  state: SubscriptionState,
): Promise<void> {
  await db
    .prepare(
      'UPDATE accounts SET plan = ?, subscription_id = ?, subscription_status = ?, subscription_period_end = ?, subscription_cancel_at_period_end = ? WHERE id = ?',
    )
    .bind(
      state.plan,
      state.subscription_id,
      state.subscription_status,
      state.subscription_period_end,
      state.subscription_cancel_at_period_end,
      id,
    )
    .run();
}

export async function stripeEventSeen(db: D1Database, id: string): Promise<boolean> {
  const row = await db.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id).first();
  return row !== null;
}

export async function recordStripeEvent(
  db: D1Database,
  id: string,
  type: string,
  now: string,
): Promise<void> {
  await db
    .prepare('INSERT OR IGNORE INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)')
    .bind(id, type, now)
    .run();
}

export async function deleteStripeEventsBefore(db: D1Database, before: string): Promise<void> {
  await db.prepare('DELETE FROM stripe_events WHERE received_at < ?').bind(before).run();
}

// Sign-in links and sessions (hashes only)

export async function storeLoginToken(
  db: D1Database,
  tokenHash: string,
  email: string,
  expiresAt: string,
  now: string,
): Promise<void> {
  await db
    .prepare(
      'INSERT INTO login_tokens (token_hash, email, expires_at, created_at) VALUES (?, ?, ?, ?)',
    )
    .bind(tokenHash, email, expiresAt, now)
    .run();
}

export async function recentLoginTokens(
  db: D1Database,
  email: string,
  since: string,
): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ? AND created_at > ?')
    .bind(email, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** Marks a sign-in link used and returns its email, or null if unknown, used or expired. */
export async function useLoginToken(
  db: D1Database,
  tokenHash: string,
  now: string,
): Promise<string | null> {
  const result = await db
    .prepare(
      'UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
    )
    .bind(now, tokenHash, now)
    .run();
  if (result.meta.changes !== 1) return null;
  const row = await db
    .prepare('SELECT email FROM login_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string }>();
  return row?.email ?? null;
}

export async function storeSession(
  db: D1Database,
  idHash: string,
  accountId: string,
  expiresAt: string,
  now: string,
): Promise<void> {
  await db
    .prepare(
      'INSERT INTO sessions (id_hash, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    )
    .bind(idHash, accountId, expiresAt, now)
    .run();
}

export const sessionAccount = (db: D1Database, idHash: string, now: string) =>
  db
    .prepare(
      'SELECT accounts.* FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE sessions.id_hash = ? AND sessions.expires_at > ?',
    )
    .bind(idHash, now)
    .first<AccountRow>();

export async function deleteSession(db: D1Database, idHash: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(idHash).run();
}

/** Removes sign-in links made before `linksBefore` and sessions that have ended. */
export async function deleteStaleSignIns(
  db: D1Database,
  linksBefore: string,
  now: string,
): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM login_tokens WHERE created_at < ?').bind(linksBefore),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
  ]);
}

// SKUs

const LAST_EXPORT = `
  (SELECT COUNT(*) FROM exports e WHERE e.sku_id = skus.id) AS export_count,
  (SELECT e.created_at FROM exports e WHERE e.sku_id = skus.id ORDER BY e.created_at DESC LIMIT 1) AS last_export_at,
  (SELECT e.rules_version FROM exports e WHERE e.sku_id = skus.id ORDER BY e.created_at DESC LIMIT 1) AS last_rules_version,
  (SELECT e.output_hash FROM exports e WHERE e.sku_id = skus.id ORDER BY e.created_at DESC LIMIT 1) AS last_output_hash`;

export async function skusForAccount(db: D1Database, accountId: string): Promise<SkuListRow[]> {
  const { results } = await db
    .prepare(
      `SELECT skus.*, ${LAST_EXPORT} FROM skus WHERE account_id = ? ORDER BY updated_at DESC, name`,
    )
    .bind(accountId)
    .all<SkuListRow>();
  return results;
}

export const skuById = (db: D1Database, accountId: string, id: string) =>
  db
    .prepare('SELECT * FROM skus WHERE id = ? AND account_id = ?')
    .bind(id, accountId)
    .first<SkuRow>();

const SKU_COLUMNS = [
  'name',
  'producer',
  'beverage_type',
  'abv',
  'package_ml',
  'serving_ml',
  'servings',
  'kj_per_100ml',
  'cal_per_100ml',
  'package_word',
  'vintage_or_batch',
  'package_surface_area_cm2',
  'nip_displayed',
  'standardised_beverage',
  'options_json',
] as const;

export type SkuValues = Pick<SkuRow, (typeof SKU_COLUMNS)[number]>;

export async function insertSku(
  db: D1Database,
  id: string,
  accountId: string,
  values: SkuValues,
  now: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO skus (id, account_id, ${SKU_COLUMNS.join(', ')}, created_at, updated_at) VALUES (?, ?, ${SKU_COLUMNS.map(() => '?').join(', ')}, ?, ?)`,
    )
    .bind(id, accountId, ...SKU_COLUMNS.map((c) => values[c]), now, now)
    .run();
}

export async function updateSku(
  db: D1Database,
  id: string,
  accountId: string,
  values: SkuValues,
  now: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE skus SET ${SKU_COLUMNS.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND account_id = ?`,
    )
    .bind(...SKU_COLUMNS.map((c) => values[c]), now, id, accountId)
    .run();
  return result.meta.changes === 1;
}

/** Deletes a SKU with its exports and their files. False when the account has no such SKU. */
export async function deleteSku(
  db: D1Database,
  bucket: R2Bucket | undefined,
  accountId: string,
  id: string,
): Promise<boolean> {
  if (!(await skuById(db, accountId, id))) return false;
  const keys = (await exportsForSku(db, accountId, id)).flatMap(storedKeys);
  // Files first, as in deleteAccount; R2 takes at most 1,000 keys at once.
  for (let i = 0; bucket && i < keys.length; i += 1000) {
    await bucket.delete(keys.slice(i, i + 1000));
  }
  await db.batch([
    db.prepare('DELETE FROM exports WHERE sku_id = ? AND account_id = ?').bind(id, accountId),
    db.prepare('DELETE FROM skus WHERE id = ? AND account_id = ?').bind(id, accountId),
  ]);
  return true;
}

// Exports

/** The storage keys of an export's files. */
export const storedKeys = (row: ExportRow): string[] =>
  [row.svg_key, row.pdf_key, row.pdf14_key, row.png_key, row.proof_key].filter(
    (key): key is string => key !== null,
  );

/** Exports whose files are past their period and still stored, oldest first. */
export async function exportsToEmpty(
  db: D1Database,
  previewsBefore: string,
  printBefore: string,
  limit: number,
): Promise<ExportRow[]> {
  const { results } = await db
    .prepare(
      'SELECT * FROM exports WHERE files_deleted_at IS NULL AND ((watermarked = 1 AND created_at <= ?) OR (watermarked = 0 AND created_at <= ?)) ORDER BY created_at LIMIT ?',
    )
    .bind(previewsBefore, printBefore, limit)
    .all<ExportRow>();
  return results;
}

export async function markFilesDeleted(
  db: D1Database,
  ids: readonly string[],
  now: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE exports SET files_deleted_at = ? WHERE id IN (${ids.map(() => '?').join(', ')})`,
    )
    .bind(now, ...ids)
    .run();
}

export async function exportsForSku(
  db: D1Database,
  accountId: string,
  skuId: string,
): Promise<ExportRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM exports WHERE sku_id = ? AND account_id = ? ORDER BY created_at DESC')
    .bind(skuId, accountId)
    .all<ExportRow>();
  return results;
}

export async function exportsForAccount(db: D1Database, accountId: string): Promise<ExportRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM exports WHERE account_id = ? ORDER BY created_at DESC')
    .bind(accountId)
    .all<ExportRow>();
  return results;
}

export const exportById = (db: D1Database, accountId: string, id: string) =>
  db
    .prepare('SELECT * FROM exports WHERE id = ? AND account_id = ?')
    .bind(id, accountId)
    .first<ExportRow>();

/** What an export spends, as it was written: kept only if it was still there to spend. */
const SPEND: Record<ExportRow['entitlement'], { available: string; spend: string | null }> = {
  free: {
    available: 'SELECT 1 FROM accounts WHERE id = ? AND free_export_used_at IS NULL',
    spend:
      'UPDATE accounts SET free_export_used_at = ? WHERE id = ? AND free_export_used_at IS NULL AND EXISTS (SELECT 1 FROM exports WHERE id = ?)',
  },
  credit: {
    available: 'SELECT 1 FROM accounts WHERE id = ? AND export_credits > 0',
    spend:
      'UPDATE accounts SET export_credits = export_credits - 1 WHERE id = ? AND export_credits > 0 AND EXISTS (SELECT 1 FROM exports WHERE id = ?)',
  },
  subscription: { available: 'SELECT 1', spend: null },
};

/**
 * Writes an export record and spends what pays for it (the free preview or one bought export) in
 * one batch, so neither happens without the other; the rules version is recorded with it. The row
 * is written only while that is still available. False when it was not: nothing was written.
 */
export async function commitExport(
  db: D1Database,
  row: ExportRow,
  rules: { version: string; sha256: string },
  now: string,
): Promise<boolean> {
  const columns = Object.keys(row) as Array<keyof ExportRow>;
  const { available, spend } = SPEND[row.entitlement];
  const statements = [
    db
      .prepare(
        `INSERT INTO exports (${columns.join(', ')}) SELECT ${columns.map(() => '?').join(', ')} WHERE EXISTS (${available})`,
      )
      .bind(
        ...columns.map((c) => row[c]),
        ...(row.entitlement === 'subscription' ? [] : [row.account_id]),
      ),
  ];
  if (spend !== null) {
    statements.push(
      db.prepare(spend).bind(...(row.entitlement === 'free' ? [now] : []), row.account_id, row.id),
    );
  }
  statements.push(
    db
      .prepare(
        'INSERT OR IGNORE INTO rules_versions (version, published_at, sha256, notes) SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM exports WHERE id = ?)',
      )
      .bind(rules.version, now, rules.sha256, 'First export issued under this version', row.id),
  );
  const [inserted] = await db.batch(statements);
  return inserted!.meta.changes === 1;
}
