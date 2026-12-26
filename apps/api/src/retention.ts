// How long stored things are kept, and the clean-up that removes them. There is no cron: the
// SvelteKit Worker has only a fetch handler, so the clean-up runs behind an ordinary request, at
// most once an hour in each Worker instance. The period itself never depends on it: a file past
// its date is refused at once (filesExpired), whether or not it has been removed yet.
import type { Env } from './env.ts';
import {
  deleteStaleSignIns,
  deleteStripeEventsBefore,
  exportsToEmpty,
  markFilesDeleted,
  storedKeys,
  type ExportRow,
} from './store.ts';

const DAY_MS = 86_400_000;

export const RETENTION = {
  /** Free previews: watermarked pixels, for checking size and layout. */
  previewDays: 90,
  /** Print-ready artwork and its proof: seven years. */
  printDays: 2557,
  /** Sign-in links work for 15 minutes; the hourly limit counts them for an hour. */
  loginTokenDays: 1,
  /** Handled Stripe event ids. Stripe resends an event for up to 30 days. */
  stripeEventDays: 90,
} as const;

/** Exports emptied in one clean-up, so it stays small beside the request it follows. */
const EXPORTS_PER_SWEEP = 50;
export const SWEEP_INTERVAL_MS = 60 * 60_000;

/** When an export's files are deleted (ISO). */
export function filesKeptUntil(row: Pick<ExportRow, 'created_at' | 'watermarked'>): string {
  const days = row.watermarked === 1 ? RETENTION.previewDays : RETENTION.printDays;
  return new Date(Date.parse(row.created_at) + days * DAY_MS).toISOString();
}

/** True once an export's files are gone or past their date. */
export const filesExpired = (
  row: Pick<ExportRow, 'created_at' | 'watermarked' | 'files_deleted_at'>,
  now: Date,
) => row.files_deleted_at !== null || Date.parse(filesKeptUntil(row)) <= now.getTime();

/** Removes what is past its period. Returns how many exports had their files deleted. */
export async function sweep(env: Env, now: Date): Promise<number> {
  const db = env.DB;
  if (!db) return 0;
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  await deleteStaleSignIns(db, before(RETENTION.loginTokenDays), now.toISOString());
  await deleteStripeEventsBefore(db, before(RETENTION.stripeEventDays));
  if (!env.EXPORTS) return 0;
  const rows = await exportsToEmpty(
    db,
    before(RETENTION.previewDays),
    before(RETENTION.printDays),
    EXPORTS_PER_SWEEP,
  );
  if (rows.length === 0) return 0;
  // Files first: if the database then fails, the next clean-up deletes them again, harmlessly.
  await env.EXPORTS.delete(rows.flatMap(storedKeys));
  await markFilesDeleted(
    db,
    rows.map((row) => row.id),
    now.toISOString(),
  );
  return rows.length;
}
