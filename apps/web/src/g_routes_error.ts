export {};
  import { page } from '$app/state';

  const missing = $derived(page.status === 404);
