// Deleting SKUs and accounts, the storage period of exported files, and the rate limits, against a
// real local D1 database and R2 bucket.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RETENTION, createFakeStripe, sweep, type Env } from '../src/index.ts';
import { testBindings } from './env.ts';
import { fsanz, json, setup, skuBody, unique } from './harness.ts';

const DAY_MS = 86_400_000;

let env: Env;
let dispose: () => Promise<void>;
beforeAll(async () => {
  ({ env, dispose } = await testBindings());
});
afterAll(async () => {
  await dispose();
});

type Harness = ReturnType<typeof setup>;

const account = async (h: Harness, cookie: string) =>
  (await json(await h.call('GET', 'auth/me', undefined, cookie))).account;
const count = async (sql: string, ...values: unknown[]) =>
  (await env
    .DB!.prepare(sql)
    .bind(...values)
    .first<{ n: number }>())!.n;
const stored = async (accountId: string) =>
  (await env.EXPORTS!.list({ prefix: `exports/${accountId}/` })).objects.length;

/** Signs in and saves one SKU with its free preview export. */
async function withExport(h: Harness) {
  const email = unique();
  const cookie = await h.signIn(email);
  const { sku } = await json(
    await h.call('POST', 'skus', skuBody({ producer: 'Komms-Haus' }), cookie),
  );
  const res = await h.call('POST', `skus/${sku.id}/exports`, {}, cookie);
  expect(res.status).toBe(201);
  const exported = (await json(res)).export;
  return { email, cookie, sku, exported, id: (await account(h, cookie)).id as string };
}

describe('deleting a SKU', () => {
  it('removes its exports and their files, and only for its own account', async () => {
    const h = setup(env);
    const a = await withExport(h);
    const kept = await json(await h.call('POST', 'skus', skuBody({ name: 'Kept' }), a.cookie));
    expect(await stored(a.id)).toBe(2);

    const other = await h.signIn(unique());
    expect((await h.call('DELETE', `skus/${a.sku.id}`, undefined, other)).status).toBe(404);
    expect((await h.call('DELETE', `skus/${a.sku.id}`)).status).toBe(401);
    expect(await stored(a.id)).toBe(2);

    expect((await h.call('DELETE', `skus/${a.sku.id}`, undefined, a.cookie)).status).toBe(200);
    expect(await stored(a.id)).toBe(0);
    expect((await h.call('GET', `skus/${a.sku.id}`, undefined, a.cookie)).status).toBe(404);
    expect(
      (await h.call('GET', `exports/${a.exported.id}/files/proof`, undefined, a.cookie)).status,
    ).toBe(404);
    const list = await json(await h.call('GET', 'skus', undefined, a.cookie));
    expect(list.skus.map((s: { id: string }) => s.id)).toEqual([kept.sku.id]);
    expect((await h.call('DELETE', `skus/${a.sku.id}`, undefined, a.cookie)).status).toBe(404);
    // The free preview stays used.
    expect((await account(h, a.cookie)).freeExportAvailable).toBe(false);
  });
});

describe('deleting an account', () => {
  it('needs its email address, then removes everything stored for it', async () => {
    const h = setup(env);
    const a = await withExport(h);
    const bystander = await withExport(h);

    expect((await h.call('POST', 'account/delete', { email: a.email })).status).toBe(401);
    const wrong = await h.call('POST', 'account/delete', { email: bystander.email }, a.cookie);
    expect(wrong.status).toBe(422);
    expect(await json(wrong)).toMatchObject({ error: 'email_mismatch', field: 'email' });
    expect(await stored(a.id)).toBe(2);

    const res = await h.call(
      'POST',
      'account/delete',
      { email: ` ${a.email.toUpperCase()}` },
      a.cookie,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toMatch(/ep_session=;/);
    expect(await stored(a.id)).toBe(0);
    for (const table of ['skus', 'exports', 'sessions', 'purchases']) {
      expect(await count(`SELECT COUNT(*) AS n FROM ${table} WHERE account_id = ?`, a.id)).toBe(0);
    }
    expect(await count('SELECT COUNT(*) AS n FROM accounts WHERE id = ?', a.id)).toBe(0);
    expect(await count('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ?', a.email)).toBe(0);
    expect(await account(h, a.cookie)).toBeNull();
    expect(JSON.stringify(h.events)).not.toContain('@');

    // Another account is untouched, and the address can open a new one.
    expect(await stored(bystander.id)).toBe(2);
    expect((await account(h, bystander.cookie)).id).toBe(bystander.id);
    const again = await h.signIn(a.email);
    expect((await account(h, again)).id).not.toBe(a.id);
  });

  it('waits until the plan is cancelled, asking Stripe, and stops when Stripe cannot say', async () => {
    let now = () => 0;
    const fake = createFakeStripe(() => now());
    let down = false;
    const stripe = new Proxy(fake, {
      get(target, prop) {
        if (prop === 'subscriptions' && down) {
          return async () => {
            throw new Error('Stripe unavailable');
          };
        }
        return Reflect.get(target, prop);
      },
    });
    const h = setup(env, { stripe });
    now = h.seconds;
    const email = unique();
    const cookie = await h.signIn(email);
    const { url } = await json(
      await h.call('POST', 'billing/checkout', { product: 'producer' }, cookie),
    );
    // Paid, but the webhook has not arrived: the account still reads as free.
    fake.complete(url.split('/').pop(), 'pay');
    expect((await account(h, cookie)).plan).toBe('free');
    const active = await h.call('POST', 'account/delete', { email }, cookie);
    expect(active.status).toBe(409);
    expect((await json(active)).error).toBe('plan_active');
    expect((await account(h, cookie)).plan).toBe('producer');

    down = true;
    expect((await h.call('POST', 'account/delete', { email }, cookie)).status).toBe(502);
    expect(await account(h, cookie)).not.toBeNull();
    down = false;

    // Cancelled at the end of the period: nothing more is charged, so the account can go.
    const portal = await json(await h.call('POST', 'billing/portal', undefined, cookie));
    fake.portal(portal.url.split('/').pop().split('?')[0], 'cancel_at_period_end');
    expect((await h.call('POST', 'account/delete', { email }, cookie)).status).toBe(200);
    expect(await account(h, cookie)).toBeNull();
  });
});

describe('the storage period of exported files', () => {
  it('refuses files past their date, deletes them, and keeps the record', async () => {
    const start = '2026-09-30T02:00:00Z';
    const h = setup(env, { start });
    const email = unique();
    const cookie = await h.signIn(email);
    const { id } = await account(h, cookie);
    await env.DB!.prepare('UPDATE accounts SET export_credits = 1 WHERE id = ?').bind(id).run();
    const { sku } = await json(
      await h.call('POST', 'skus', skuBody({ producer: 'Komms-Haus' }), cookie),
    );
    const preview = (await json(await h.call('POST', `skus/${sku.id}/exports`, {}, cookie))).export;
    const print = (
      await json(await h.call('POST', `skus/${sku.id}/exports`, { edition: 'print' }, cookie))
    ).export;
    expect(preview.filesKeptUntil).toBe('2026-12-29T02:00:00.000Z');
    expect(print.filesKeptUntil).toBe('2033-09-30T02:00:00.000Z');
    expect(await stored(id)).toBe(6);

    // One second short of the preview's period: nothing goes.
    const end = Date.parse(start) + RETENTION.previewDays * DAY_MS;
    await sweep(env, new Date(end - 1000));
    expect(await stored(id)).toBe(6);

    // Sign-in lasts 30 days, so the account signs in again after the period.
    h.advance(RETENTION.previewDays * DAY_MS);
    const later = await h.signIn(email);
    // Refused on its date, before any clean-up has run.
    const gone = await h.call('GET', `exports/${preview.id}/files/png`, undefined, later);
    expect(gone.status).toBe(410);
    expect((await json(gone)).error).toBe('files_deleted');

    expect(await sweep(env, new Date(end))).toBeGreaterThanOrEqual(1);
    expect(await stored(id)).toBe(4);
    const detail = await json(await h.call('GET', `skus/${sku.id}`, undefined, later));
    const files = new Map(
      detail.exports.map((e: { id: string; files: unknown[] }) => [e.id, e.files.length]),
    );
    expect(files.get(preview.id)).toBe(0);
    expect(files.get(print.id)).toBe(4);
    expect((await h.call('GET', `exports/${print.id}/files/pdf`, undefined, later)).status).toBe(
      200,
    );
    // Emptied once: the next clean-up finds nothing of this account.
    await sweep(env, new Date(end));
    expect(
      await count(
        'SELECT COUNT(*) AS n FROM exports WHERE account_id = ? AND files_deleted_at IS NOT NULL',
        id,
      ),
    ).toBe(1);
  });

  it('clears old sign-in links, ended sessions and old Stripe event ids', async () => {
    const h = setup(env, { start: '2030-01-01T00:00:00Z' });
    const email = unique();
    const cookie = await h.signIn(email);
    const { id } = await account(h, cookie);
    const event = env.DB!.prepare(
      'INSERT INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)',
    );
    await event.bind(`old-${id}`, 'x', '2029-09-01T00:00:00.000Z').run();
    await event.bind(`new-${id}`, 'x', '2029-12-31T00:00:00.000Z').run();
    const rows = async () => [
      await count('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ?', email),
      await count('SELECT COUNT(*) AS n FROM sessions WHERE account_id = ?', id),
      await count('SELECT COUNT(*) AS n FROM stripe_events WHERE id LIKE ?', `%-${id}`),
    ];
    await sweep(env, new Date('2030-01-01T12:00:00Z'));
    expect(await rows()).toEqual([1, 1, 1]);
    await sweep(env, new Date('2030-02-01T00:00:00Z'));
    expect(await rows()).toEqual([0, 0, 1]);
    // Without bindings there is nothing to clean.
    expect(await sweep({}, new Date())).toBe(0);
  });
});

describe('rate limits', () => {
  /** A limiter that allows the first `allowed` requests and records the keys it was asked for. */
  const limiter = (allowed: number) => {
    const keys: string[] = [];
    return {
      keys,
      limit: async ({ key }: { key: string }) => ({ success: keys.push(key) <= allowed }),
    };
  };
  const from = (h: Harness, path: string, body: unknown, bindings: object, cookie?: string) =>
    h.app.request(
      `http://energy.test/api/${path}`,
      {
        method: 'POST',
        headers: {
          origin: 'http://energy.test',
          'content-type': 'application/json',
          'cf-connecting-ip': '203.0.113.9',
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      },
      { ...env, ...bindings } as Env,
    );

  it('limits sign-in requests and previews by address', async () => {
    const h = setup(env);
    const signIns = limiter(1);
    const bindings = { SIGN_IN_LIMIT: signIns };
    expect((await from(h, 'auth/request', { email: unique() }, bindings)).status).toBe(202);
    const refused = await from(h, 'auth/request', { email: unique() }, bindings);
    expect(refused.status).toBe(429);
    expect((await json(refused)).error).toBe('rate_limited');
    expect((await from(h, 'auth/verify', { token: 'x'.repeat(43) }, bindings)).status).toBe(429);
    expect(h.sent).toHaveLength(1);
    expect(signIns.keys).toEqual(Array(3).fill('203.0.113.9'));

    const previews = { PREVIEW_LIMIT: limiter(1) };
    const body = { inputs: fsanz, options: { width_mm: 50 } };
    expect((await from(h, 'preview', body, previews)).status).toBe(200);
    expect((await from(h, 'preview', body, previews)).status).toBe(429);
  });

  it('limits exports by account, before anything is spent', async () => {
    const h = setup(env);
    const cookie = await h.signIn(unique());
    const { id } = await account(h, cookie);
    const { sku } = await json(
      await h.call('POST', 'skus', skuBody({ producer: 'Komms-Haus' }), cookie),
    );
    const none = limiter(0);
    const res = await from(h, `skus/${sku.id}/exports`, {}, { ACCOUNT_EXPORT_LIMIT: none }, cookie);
    expect(res.status).toBe(429);
    expect(none.keys).toEqual([id]);
    expect((await account(h, cookie)).freeExportAvailable).toBe(true);
    expect(await stored(id)).toBe(0);
  });
});
