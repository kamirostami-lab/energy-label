export {};
  import { shortDate, type StoredExport } from '$lib/account';

  let { exports }: { exports: StoredExport[] } = $props();

  function kind(item: StoredExport): string {
    if (item.watermarked) return 'Free preview';
    return item.entitlement === 'subscription' ? 'Print-ready, on the plan' : 'Print-ready, bought';
  }
