<script lang="ts">
  import type {
    BeverageTypeId,
    Finding,
    PanelMetrics,
    ResolvedOptions,
    StatementValues,
  } from '@energy-panel/panel';
  import { onMount, tick, untrack } from 'svelte';
  import { afterNavigate, beforeNavigate, pushState, replaceState } from '$app/navigation';
  import Arrow from '$lib/components/Arrow.svelte';
  import Checks from '$lib/components/Checks.svelte';
  import Choice from '$lib/components/Choice.svelte';
  import ExportHistory from '$lib/components/ExportHistory.svelte';
  import Field from '$lib/components/Field.svelte';
  import MadeFiles from '$lib/components/MadeFiles.svelte';
  import Messages from '$lib/components/Messages.svelte';
  import Stage from '$lib/components/Stage.svelte';
  import StartScreen from '$lib/components/StartScreen.svelte';
  import Steps from '$lib/components/Steps.svelte';
  import {
    LIST_PRICE,
    api,
    priceLabel,
    shows,
    startCheckout,
    takeCheckoutResult,
    type Billing,
    type Product,
    type Sku,
    type StoredExport,
  } from '$lib/account';
  import { keepWork, recallWork, restoreForm, storeDraft, takeDraft, type Work } from '$lib/draft';
  import { EXAMPLES, widthAcross } from '$lib/drinks';
  import { frame } from '$lib/frame.svelte';
  import {
    formFromSku,
    fromBase64,
    localDate,
    parseNumber,
    statementRequest,
    type FormState,
    type Message,
  } from '$lib/request';
  import { refreshSession, session, waitForAccount } from '$lib/session.svelte';
  import {
    STEPS,
    checks,
    firstGap,
    focusField,
    gaps,
    stepFromHash,
    stepOf,
    stillToEnter,
    volume,
    widthOf,
    type Field as FieldName,
    type StepId,
  } from '$lib/steps';
  import { zipStore } from '$lib/zip';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
  // The page is prerendered from the rules file, so its data never changes after load.
  // svelte-ignore state_referenced_locally
  const { config, example } = data;

  interface Statement {
    exportable: boolean;
    warnings: Finding[];
    values: StatementValues | null;
    metrics: PanelMetrics | null;
    options: ResolvedOptions | null;
    rulesVersion: string;
    description: string | null;
    partial: { servings: string | null; standardDrinks: string | null };
  }
  interface Preview {
    png: string;
    widthPx: number;
    heightPx: number;
    pxPerMm: number;
    widthMm: number;
    heightMm: number;
    spots: Partial<Record<string, { left: number; right: number; bottom: number }>>;
  }
  interface DownloadFile {
    fileName: string;
    /** Known for files returned in the response; account exports download from storage. */
    size: number | null;
    url: string;
    /** A visitor's free files, which exist only in this page until downloaded. */
    bytes?: Uint8Array;
  }

  const first = config.beverageTypes[0]!;
  const emptyForm = (): FormState => ({
    beverage: first.id,
    abv: '',
    packageMl: '',
    serving: first.servingsMl.length > 0 ? String(first.servingsMl[0]) : 'custom',
    servingCustom: '',
    servings: '',
    kj: '',
    cal: '',
    area: '',
    nip: false,
    standardised: '',
    width: '50',
    widthCustom: '',
    colour: 'black',
    units: 'kj',
    packageWord: first.packageWord,
    packageWordCustom: '',
  });
  let form = $state<FormState>(emptyForm());
  let producer = $state('');
  let sku = $state('');
  let batch = $state('');

  /** The step on screen, or null for the first screen. The address carries it after the #. */
  let step = $state<StepId | null>(null);
  let stepHeading = $state<HTMLElement | null>(null);
  /** The fields whose number stands on the statement, and the one the red line leads from. */
  const LINED: readonly FieldName[] = ['abv', 'package_ml', 'serving_ml', 'kj_per_100ml'];
  let row = $state('abv');
  /** Why this step is showing, when the customer asked for the files. */
  let stepNotice = $state<string | null>(null);

  let statement = $state<Statement | null>(null);
  let preview = $state<Preview | null>(null);
  /** The values the statement on screen was drawn from. */
  let answered = $state('');
  let freeExportAvailable = $state(true);
  let loading = $state(false);
  let previewError = $state<string | null>(null);
  let pxPerMm = $state(8);
  let dpr = $state(1);

  let touched = $state<Partial<Record<FieldName, boolean>>>({});
  /** "Does this label need the statement?" is unfolded. */
  let exemptionsOpen = $state(false);
  let attempted = $state<Partial<Record<StepId, boolean>>>({});
  /** The export under way, if any: the free preview or print-ready files. */
  let exporting = $state<'preview' | 'print' | null>(null);
  let exportError = $state<string | null>(null);
  let files = $state<DownloadFile[]>([]);
  let filesEdition = $state<'preview' | 'print'>('preview');
  /** A visitor's free files in one archive, and whether any of them has been downloaded. */
  let zip = $state<{ fileName: string; url: string } | null>(null);
  let filesKept = $state(false);
  let filesHeading = $state<HTMLElement | null>(null);

  // Signed in: the saved label on screen (a SKU in the API) and its exports.
  let skuId = $state<string | null>(null);
  let skuExports = $state<StoredExport[]>([]);
  let savedBody = $state<string | null>(null);
  let saving = $state(false);
  let skuNotice = $state<string | null>(null);

  // Print-ready exports: prices from Stripe, the way back from Checkout.
  let billing = $state<Billing | null>(null);
  let buying = $state(false);
  let paymentNotice = $state<{ text: string; kind: 'ok' | 'note' } | null>(null);
  /** Back from Checkout, waiting for Stripe's webhook: nothing more can be bought meanwhile. */
  let confirming = $state(false);
  /** A payment not confirmed in time: what was bought, for "Check again". */
  let unconfirmed = $state<Product['id'] | null | undefined>(undefined);
  let printButton = $state<HTMLButtonElement | null>(null);
  const forSale = (id: string) =>
    billing?.available ? (billing.products.find((p) => p.id === id) ?? null) : null;
  const exportProduct = $derived(forSale('export'));
  const planProduct = $derived(forSale('producer'));
  const price = $derived(exportProduct ? priceLabel(exportProduct) : LIST_PRICE);
  const busy = $derived(saving || buying || confirming || exporting !== null);

  const beverage = $derived(config.beverageTypes.find((t) => t.id === form.beverage) ?? first);
  /** The serving as it stands in its field: the usual one of the drink until another is typed. */
  const serving = $derived(form.serving === 'custom' ? form.servingCustom : form.serving);
  const waiting = $derived(stillToEnter(form, config.minAbvPercent));
  const request = $derived(statementRequest(form));
  const asked = $derived(JSON.stringify(request));
  const account = $derived(session.account);
  /** A visitor's free files are not stored anywhere: leaving the page loses them. */
  const filesAtRisk = $derived(!account && files.some((f) => f.bytes) && !filesKept);
  const LEAVE_FILES =
    'Your free preview files are not kept after you leave this page, and this browser has used its free export. Leave without downloading them?';
  /** The record the save and export buttons write. */
  const skuBody = $derived({
    name: sku,
    producer: producer.trim() || null,
    beverageType: form.beverage,
    vintageOrBatch: batch.trim() || null,
    ...request,
  });
  const unsaved = $derived(savedBody !== JSON.stringify(skuBody));
  const findings = $derived(statement?.warnings ?? []);
  const belowThreshold = $derived.by(() => {
    const abv = parseNumber(form.abv);
    return abv !== null && !Number.isNaN(abv) && abv < config.minAbvPercent;
  });
  const nameProblems = $derived(
    [
      producer.trim() === '' && {
        field: 'producer' as FieldName,
        message: 'Enter the producer’s name.',
      },
      sku.trim() === '' && { field: 'sku' as FieldName, message: 'Enter the drink’s name.' },
    ].filter((p): p is { field: FieldName; message: string } => p !== false),
  );
  // An answer can trail the typing: what stood in the way of the values before is left out.
  const checkList = $derived(
    checks(
      form,
      statement && asked !== answered
        ? { ...statement, warnings: findings.filter((f) => f.severity !== 'block') }
        : statement,
      config.minAbvPercent,
    ),
  );

  // ---- What each field says

  const touch = (field: FieldName) => () => {
    touched[field] = true;
  };

  /** Messages of a field once it has been left, or once its step was asked to go on. */
  function shown(field: FieldName): Message[] {
    if (!touched[field] && !attempted[stepOf(field)]) return [];
    if (field === 'producer' || field === 'sku') {
      return nameProblems
        .filter((p) => p.field === field)
        .map((p) => ({ message: p.message, severity: 'block' as const }));
    }
    const missing = gaps(stepOf(field), form, config.minAbvPercent).includes(field);
    const answers = findings.filter((f) => f.field === field);
    // An answer can trail the typing: what it says about the value before is not shown.
    if (!missing && asked !== answered) return answers.filter((f) => f.severity !== 'block');
    if (missing && !answers.some((f) => f.severity === 'block')) {
      return [...answers, { message: 'Enter this value.', severity: 'block' }];
    }
    return answers;
  }

  /** Counts every field that has a value as entered, so its messages show. */
  function markEntered() {
    const entered: Array<[FieldName, string]> = [
      ['abv', form.abv],
      ['package_ml', form.packageMl],
      ['serving_ml', form.servingCustom],
      ['servings', form.servings],
      ['kj_per_100ml', form.kj],
      ['package_surface_area_cm2', form.area],
      ['width_mm', form.widthCustom],
      ['package_word', form.packageWordCustom],
    ];
    for (const [field, value] of entered) if (value.trim() !== '') touched[field] = true;
    exemptionsOpen = form.nip || form.area.trim() !== '';
  }

  // ---- Moving between the screens

  /** Shows a screen without touching the address. */
  async function enter(next: StepId | null, from: 'link' | 'history' = 'link') {
    if (next === step) return;
    step = next;
    const empty = gaps('numbers', form, config.minAbvPercent)[0];
    row = empty && LINED.includes(empty) ? empty : 'abv';
    stepNotice = null;
    exportError = null;
    await tick();
    if (from === 'link') window.scrollTo(0, 0);
    stepHeading?.focus({ preventScroll: true });
  }

  const addressOf = (next: StepId | null) =>
    `/${skuId ? `?sku=${encodeURIComponent(skuId)}` : ''}${next ? `#${next}` : ''}`;

  function show(next: StepId | null) {
    if (next !== step) pushState(addressOf(next), {});
    return enter(next);
  }

  /** On arrival the router may still be starting: the history API directly, keeping its state. */
  function arrive(next: StepId | null) {
    history.replaceState(history.state, '', addressOf(next));
    return enter(next);
  }

  /** The button of a step: goes on, or shows what is still wrong. */
  async function goOn(event: SubmitEvent) {
    event.preventDefault();
    const at = STEPS.findIndex((s) => s.id === step);
    const next = STEPS[at + 1];
    if (!step || !next) return;
    if (step === 'numbers') fitServing();
    const missing = gaps(step, form, config.minAbvPercent);
    const refused =
      asked === answered
        ? findings.filter((f) => f.severity === 'block' && f.field && stepOf(f.field) === step)
        : [];
    const wrong = missing[0] ?? refused[0]?.field;
    if (wrong) {
      attempted[step] = true;
      await tick();
      focusField(wrong);
      return;
    }
    await show(next.id);
  }

  /** The files were asked for too early: opens the step that has something wrong. */
  async function showWrong(blocking: Finding[] = findings) {
    const found = blocking.find((f) => f.severity === 'block' && f.field)?.field;
    const target = firstGap(form, config.minAbvPercent) ?? (found && stepOf(found));
    if (!target) {
      exportError =
        blocking.find((f) => f.severity === 'block')?.message ??
        'The statement cannot be exported yet. Check the values entered.';
      return;
    }
    attempted[target] = true;
    await show(target);
    stepNotice = 'Complete this step before the files are made.';
    await tick();
    const wrong = gaps(target, form, config.minAbvPercent)[0] ?? found;
    if (wrong) focusField(wrong);
  }

  onMount(() => {
    dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
    const url = new URL(location.href);
    const id = url.searchParams.get('sku');
    const target = stepFromHash(url.hash);
    const checkout = takeCheckoutResult();
    loadBilling();
    const opened = id ? openSku(id, target) : null;
    if (checkout?.outcome === 'cancelled') {
      paymentNotice = { text: 'Checkout was cancelled. Nothing was charged.', kind: 'note' };
    } else if (checkout?.outcome === 'complete') {
      confirmPayment(checkout.product, opened);
    }
    if (opened) return;
    const draft = takeDraft();
    if (draft) {
      // Values entered before a trip through sign-in come back once, ready to be saved.
      fill(draft);
      skuId = draft.skuId; // saving writes to that label again
      arrive('files');
    } else {
      // On the first screen a label under way is offered to go on with.
      const work = recallWork();
      if (work) fill(work);
      if (target) arrive(target);
    }
  });

  function fill(work: Work) {
    form = restoreForm(emptyForm(), work.form);
    producer = work.producer;
    sku = work.sku;
    batch = work.batch;
    markEntered();
  }

  $effect(() => {
    if (step === null) return;
    keepWork(skuId ? null : { form: $state.snapshot(form), producer, sku, batch });
  });

  // While a label is made the steps stand in the header, on the red where the statement does.
  $effect(() => {
    frame.making = step !== null;
    frame.onRed = step === 'print' || step === 'files';
    return () => {
      frame.making = false;
      frame.onRed = false;
    };
  });

  /** Something of a label has been entered. */
  const started = $derived(
    [
      form.abv,
      form.packageMl,
      form.servingCustom,
      form.kj,
      form.area,
      form.widthCustom,
      form.packageWordCustom,
      sku,
      batch,
    ].some((value) => value.trim() !== ''),
  );

  // Keep what has been entered while its user goes to sign in (the link opens in a new tab).
  beforeNavigate(({ to }) => {
    if (to?.url.pathname === '/sign-in' && (started || producer.trim() !== '' || skuId !== null)) {
      storeDraft({ form: $state.snapshot(form), producer, sku, batch, skuId });
    }
  });

  // A visitor's free files exist only in this page: ask before leaving them behind. Closing or
  // reloading the tab gets the browser's own question.
  beforeNavigate((navigation) => {
    if (!filesAtRisk) return;
    if (navigation.willUnload) navigation.cancel();
    else if (!confirm(LEAVE_FILES)) navigation.cancel();
  });

  // The name of the app in the header, or signing out, leaves a saved label for the first screen.
  // The first call belongs to the arrival, which onMount has dealt with.
  let arrivals = 0;
  afterNavigate(({ to }) => {
    if (arrivals++ === 0) return;
    const id = to?.url.searchParams.get('sku') ?? null;
    const target = stepFromHash(location.hash);
    if (id !== null && id !== skuId) {
      openSku(id, target);
      return;
    }
    if (id !== skuId) startNew();
    enter(target);
  });

  /** Back and forward between the steps. */
  function onpopstate() {
    if (location.pathname === '/') enter(stepFromHash(location.hash), 'history');
  }

  // A signed-in account's organisation is the producer until another is entered.
  $effect(() => {
    const org = session.account?.orgName;
    untrack(() => {
      if (org && producer.trim() === '' && skuId === null) producer = org;
    });
  });

  // ---- The red line from a field to the place where its number prints

  let sheet = $state<HTMLElement | null>(null);
  let line = $state('');

  /** Follows the focus from field to field; the last one stays marked. */
  function follow(event: FocusEvent) {
    const entered = (event.target as HTMLElement).closest<HTMLElement>('[data-row]');
    if (entered?.dataset.row) row = entered.dataset.row;
  }

  function drawLine() {
    const spot = sheet?.querySelector(`[data-spot="${row}"]`)?.getBoundingClientRect();
    const box = sheet?.querySelector(`[data-row="${row}"] .box`)?.getBoundingClientRect();
    const stage = sheet?.querySelector('.stage')?.getBoundingClientRect();
    const origin = sheet?.getBoundingClientRect();
    if (!spot || !box || !stage || !origin) {
      line = '';
      return;
    }
    const x = (value: number) => Math.round((value - origin.left) * 10) / 10;
    const y = (value: number) => Math.round((value - origin.top) * 10) / 10;
    const under = y(spot.bottom) + 1;
    const middle = y(box.top + box.height / 2);
    // Beside each other the line runs between the two; on a phone it runs down the right-hand edge.
    line =
      stage.left > box.right
        ? `M${x(spot.right)} ${under}H${x(stage.left) - 44}V${middle}H${x(box.right)}`
        : `M${x(spot.left)} ${under}H${x(stage.right) + 11}V${middle}H${x(box.right)}`;
  }

  $effect(() => {
    if (step !== 'numbers' || !sheet) return;
    const observer = new ResizeObserver(drawLine);
    observer.observe(sheet);
    document.fonts.ready.then(drawLine);
    return () => observer.disconnect();
  });
  $effect(() => {
    // What moves the place a number prints at: another field, other values, a new image.
    void [row, step, asked, preview, statement];
    tick().then(drawLine);
  });

  // ---- Prices and payment

  async function loadBilling() {
    try {
      const res = await api<Billing>('billing');
      if (res.ok) billing = res.data;
    } catch {
      // Without prices the buy button stays hidden; exporting on a plan or credit still works.
    }
  }

  /** Back from Stripe Checkout: waits for the webhook to record the payment. */
  async function confirmPayment(
    product: Product['id'] | null,
    opened: Promise<void> | null = null,
  ) {
    paymentNotice = { text: 'Payment received. Confirming it with Stripe…', kind: 'note' };
    unconfirmed = undefined;
    confirming = true;
    const confirmed = await waitForAccount(shows(product)).finally(() => (confirming = false));
    paymentNotice = confirmed
      ? { text: 'Payment confirmed. Your print-ready files can be made now.', kind: 'ok' }
      : {
          text: 'Payment received. Stripe has not confirmed it yet; it can take a minute.',
          kind: 'note',
        };
    if (!confirmed) unconfirmed = product;
    if (confirmed) {
      await opened; // the label comes first, then its button can take the focus
      await tick();
      printButton?.focus();
    }
  }

  // ---- Labels: new, opened and saved

  let opening = 0;

  function startNew() {
    opening++;
    form = emptyForm();
    producer = session.account?.orgName ?? '';
    sku = '';
    batch = '';
    skuId = null;
    skuExports = [];
    savedBody = null;
    skuNotice = null;
    touched = {};
    attempted = {};
    exemptionsOpen = false;
    exportError = null;
    paymentNotice = null;
    showFiles([]);
  }

  function startLabel() {
    if (filesAtRisk && !confirm(LEAVE_FILES)) return;
    startNew();
    show('numbers');
  }

  async function openSku(id: string, target: StepId | null) {
    const ticket = ++opening;
    skuNotice = null;
    try {
      const res = await api<{ sku: Sku; exports: StoredExport[] }>(
        `skus/${encodeURIComponent(id)}`,
      );
      if (ticket !== opening) return; // another label was opened meanwhile
      if (!res.ok) {
        skuNotice =
          res.status === 401
            ? 'Sign in to open this label.'
            : res.status === 404
              ? 'This label is not in your account.'
              : 'The label could not be opened. Reload the page to try again.';
        await enter(null);
        return;
      }
      const stored = res.data.sku;
      form = formFromSku(stored, config);
      producer = stored.producer ?? session.account?.orgName ?? '';
      sku = stored.name;
      batch = stored.vintageOrBatch ?? '';
      skuId = stored.id;
      skuExports = res.data.exports;
      showFiles([]);
      exportError = null;
      savedBody = JSON.stringify(skuBody);
      touched = {};
      attempted = {};
      markEntered();
      await arrive(target ?? firstGap(form, config.minAbvPercent) ?? 'files');
    } catch {
      if (ticket === opening) {
        skuNotice = 'The label could not be opened. Check your connection and reload the page.';
      }
    }
  }

  function chooseBeverage(id: BeverageTypeId) {
    const type = config.beverageTypes.find((t) => t.id === id);
    if (!type) return;
    form.beverage = id;
    form.serving = type.servingsMl.length > 0 ? String(type.servingsMl[0]) : 'custom';
    form.packageWord = type.packageWord;
  }

  /** A small can of a drink with a larger usual serving: the largest usual serving it can hold. */
  function fitServing() {
    const ml = parseNumber(form.packageMl);
    if (!ml || form.serving === 'custom' || Number(form.serving) <= ml) return;
    const fits = beverage.servingsMl.filter((serving) => serving <= ml);
    if (fits.length > 0) form.serving = String(Math.max(...fits));
  }

  /** Fills every step with the values of a common drink of this type. */
  function showExample() {
    const { abv, ml, kj, serving, name } = EXAMPLES[form.beverage];
    const preset = beverage.servingsMl.includes(Number(serving));
    form = {
      ...emptyForm(),
      beverage: form.beverage,
      packageWord: beverage.packageWord,
      abv,
      packageMl: ml,
      kj,
      serving: preset ? serving : 'custom',
      servingCustom: preset ? '' : serving,
    };
    producer = producer.trim() || 'Sample Estate';
    sku = name;
    batch = '';
    markEntered();
  }

  function useCalculated() {
    form.servings = '';
    form.cal = '';
  }

  // Live preview: debounced, and each request cancels the one before it.
  $effect(() => {
    const values = asked;
    const body = JSON.stringify({
      ...request,
      pxPerMm: Math.round(pxPerMm * dpr * 100) / 100,
    });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      loading = true;
      try {
        const res = await fetch('/api/preview', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
          signal: controller.signal,
        });
        if (res.status === 429) {
          previewError = (await res.json()).message;
          return;
        }
        if (!res.ok) throw new Error(`preview ${res.status}`);
        const result = await res.json();
        statement = result.statement;
        preview = result.preview;
        answered = values;
        freeExportAvailable = result.freeExport.available;
        previewError = null;
      } catch {
        if (!controller.signal.aborted) {
          previewError = 'The preview could not be updated. Check your connection and try again.';
        }
      } finally {
        if (!controller.signal.aborted) loading = false;
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });

  // ---- Files

  /** Asks for the producer and the drink before anything is saved or exported. */
  async function namesMissing(): Promise<boolean> {
    attempted.files = true;
    exportError = null;
    if (nameProblems.length === 0) return false;
    await tick();
    focusField(nameProblems[0]!.field);
    return true;
  }

  async function exportPreview() {
    if (await namesMissing()) return;
    if (firstGap(form, config.minAbvPercent)) return showWrong();
    // No check against the last preview here: it can lag the inputs by a request. The server
    // validates the values sent and refuses a blocked statement without using the free export.
    exporting = 'preview';
    try {
      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...request,
          details: {
            producer,
            sku,
            ...(batch.trim() ? { vintageOrBatch: batch } : {}),
            issuedOn: localDate(),
          },
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        if (result.error === 'blocked') return await showWrong(result.findings);
        exportError = result.message ?? 'The export failed. Try again.';
        if (result.error === 'free_export_used') freeExportAvailable = false;
        return;
      }
      showFiles(
        result.files.map(
          (f: { fileName: string; mediaType: string; size: number; base64: string }) => {
            const bytes = fromBase64(f.base64);
            return {
              fileName: f.fileName,
              size: f.size,
              url: URL.createObjectURL(new Blob([bytes], { type: f.mediaType })),
              bytes,
            };
          },
        ),
      );
      const archive = zipStore(
        files.flatMap((f) => (f.bytes ? [{ name: f.fileName, bytes: f.bytes }] : [])),
      );
      zip = {
        // The files share a name up to their suffixes: "…-50mm-preview.png" → "…-50mm-preview.zip".
        fileName: files[0]!.fileName.replace(/\.[a-z0-9]+$/, '.zip'),
        url: URL.createObjectURL(new Blob([archive], { type: 'application/zip' })),
      };
      freeExportAvailable = false;
      filesEdition = 'preview';
      await tick();
      filesHeading?.focus();
    } catch {
      exportError = 'The export failed. Check your connection and try again.';
    } finally {
      exporting = null;
    }
  }

  function showFiles(next: DownloadFile[]) {
    for (const f of files) if (f.url.startsWith('blob:')) URL.revokeObjectURL(f.url);
    if (zip) URL.revokeObjectURL(zip.url);
    zip = null;
    filesKept = false;
    files = next;
  }

  /** Writes the values on screen to the open label, or to a new one. Returns its id. */
  async function storeSku(): Promise<string | null> {
    const body = skuBody;
    const res = await api<{ sku?: Sku; message?: string; field?: string }>(
      skuId ? `skus/${encodeURIComponent(skuId)}` : 'skus',
      { method: skuId ? 'PUT' : 'POST', body },
    );
    if (!res.ok || !res.data?.sku) {
      if (res.status === 401) {
        // Signed out elsewhere: the values stay on screen, and signing in again keeps them.
        session.account = null;
        exportError = 'You have been signed out. Sign in again to save this label.';
      } else if (res.status === 404 && skuId) {
        skuId = null;
        exportError =
          'This label is not in the account you are signed in to. Select Save label to save it as a new one.';
      } else {
        exportError = res.data?.message ?? 'The label could not be saved. Try again.';
        const field = res.data?.field === 'name' ? 'sku' : res.data?.field;
        if (field === 'sku' || field === 'producer') focusField(field);
      }
      return null;
    }
    skuId = res.data.sku.id;
    savedBody = JSON.stringify(body);
    replaceState(addressOf(step), {});
    return skuId;
  }

  async function saveSku() {
    exportError = null;
    touched.sku = true;
    if (sku.trim() === '') {
      await tick();
      focusField('sku');
      return;
    }
    saving = true;
    try {
      await storeSku();
    } catch {
      exportError = 'The label could not be saved. Check your connection and try again.';
    } finally {
      saving = false;
    }
  }

  /**
   * Saves the label, then exports it: the files go to storage and the export to its record. The
   * preview is the free watermarked one; print-ready files are paid for by the plan or a credit.
   */
  async function exportSku(edition: 'preview' | 'print') {
    if (await namesMissing()) return;
    if (firstGap(form, config.minAbvPercent)) return showWrong();
    exporting = edition;
    try {
      const id = await storeSku();
      if (!id) return;
      const res = await api<{
        export?: StoredExport;
        error?: string;
        message?: string;
        findings?: Finding[];
      }>(`skus/${encodeURIComponent(id)}/exports`, {
        method: 'POST',
        body: { issuedOn: localDate(), edition },
      });
      if (!res.ok || !res.data?.export) {
        const error = res.data?.error;
        if (error === 'blocked') return await showWrong(res.data.findings);
        if (error === 'free_export_used' && session.account) {
          session.account.freeExportAvailable = false;
        }
        if (error === 'payment_required') refreshSession();
        exportError = res.data?.message ?? 'The export failed. Try again.';
        if (error === 'producer_required') focusField('producer');
        return;
      }
      const stored = res.data.export;
      skuExports = [stored, ...skuExports];
      showFiles(stored.files.map((f) => ({ fileName: f.fileName, size: null, url: f.url })));
      filesEdition = edition;
      paymentNotice = null;
      if (edition === 'preview' && session.account) session.account.freeExportAvailable = false;
      if (edition === 'print') refreshSession(); // a credit used, or the plan unchanged
      await tick();
      filesHeading?.focus();
    } catch {
      exportError = 'The export failed. Check your connection and try again.';
    } finally {
      exporting = null;
    }
  }

  /** Saves the label and goes to Stripe Checkout to buy one print-ready export of it. */
  async function buyExport() {
    if (await namesMissing()) return;
    if (firstGap(form, config.minAbvPercent)) return showWrong();
    buying = true;
    try {
      const id = await storeSku();
      const message = id ? await startCheckout('export', id) : 'not saved';
      if (message) buying = false; // otherwise the browser is on its way to Stripe
      if (id && message) exportError = message;
    } catch {
      buying = false;
      exportError = 'Checkout could not be started. Check your connection and try again.';
    }
  }

  // ---- Words on the steps

  const calculator = config.calculatorUrl ?? 'https://www.foodstandards.gov.au/';
  const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
  const drinkOptions = config.beverageTypes.map((t) => ({ value: t.id, label: t.label }));
  const wordOptions = [
    ...['bottle', 'can'].filter((word) => config.packageWords.alternatives.includes(word)),
    ...config.packageWords.alternatives.filter((word) => word !== 'bottle' && word !== 'can'),
    config.packageWords.default,
    ...(config.packageWords.customAllowed ? ['custom'] : []),
  ].map((word) => ({ value: word, label: word === 'custom' ? 'Another word' : capital(word) }));
  const TITLES: Readonly<Record<StepId, string>> = {
    numbers: 'Four numbers fill the statement',
    print: 'Set the size and the ink',
    files: 'Name the drink and get the files',
  };
  /** The container in a sentence, whatever word the label uses. */
  const container = $derived(
    form.packageWord === 'custom' ? form.packageWordCustom.trim() || 'package' : form.packageWord,
  );
  const typeServing = (value: string) => {
    form.serving = 'custom';
    form.servingCustom = value;
  };
  const unitOptions = [
    { value: 'kj', label: 'Kilojoules' },
    { value: 'kj_cal', label: 'Kilojoules and calories' },
  ] as const;
  const widthOptions = [
    ...config.presetWidthsMm.map((mm) => ({ value: String(mm), label: String(mm) })),
    { value: 'custom', label: 'Other' },
  ];
  const inkOptions = [
    { value: 'black', label: 'Black' },
    { value: 'white', label: 'White' },
    { value: 'spot', label: 'One other ink' },
  ] as const;
  const inkHints = {
    black: 'Printed in 100% black.',
    white:
      'The words are left open, so the paper or the metal shows through. To print them in white ink, choose “One other ink” and ask your printer to map it to white.',
    spot: 'The panel is one colour named “Panel”. Your printer maps it to an ink, such as white or a brand colour. It is shown in black here.',
  } as const;

  /** Whether the panel can be read from the front, judged on a common container of this volume. */
  const fit = $derived.by(() => {
    const ml = parseNumber(form.packageMl);
    const width = widthOf(form);
    const across = ml && width ? widthAcross(form.beverage, form.packageWord, ml) : null;
    if (!ml || !width || !across) return 'The height follows from the width.';
    const size = `A common ${volume(ml)} ${form.packageWord} is about ${Math.round(across)} mm across`;
    return width > across * 0.8
      ? `${size}, so a statement of this width wraps around the side.`
      : `${size}. A statement of this width can be read from the front.`;
  });

  const printLine = $derived.by(() => {
    const what = 'SVG, two PDFs and the A4 proof';
    if (account?.printReady === 'subscription') {
      return `${what}. Your ${account.plan === 'printer' ? 'Printer' : 'Producer'} plan has no limit.`;
    }
    if (account?.printReady === 'credit') {
      return `${what}. Paid for: ${account.exportCredits} to use.`;
    }
    if (billing && !billing.available) return `${what}. Payments are not open yet.`;
    const plan = planProduct
      ? ` Or without limit on the Producer plan, ${priceLabel(planProduct)}.`
      : '';
    return `${what}. ${price}, including GST.${plan}`;
  });
  const freeLeft = $derived(account ? account.freeExportAvailable : freeExportAvailable);
  const freeLine = $derived(
    freeLeft
      ? `An image marked “Preview” and the A4 proof. One for each ${account ? 'account' : 'browser'}.`
      : `This ${account ? 'account' : 'browser'} has used its free preview.`,
  );
  /** Print-ready files can be made or bought here, so they take the black button. */
  const printFirst = $derived(
    Boolean(account && (account.printReady || (exportProduct && !confirming))),
  );
  /** Figures that earlier versions let people type and that are now worked out. */
  const typedByHand = $derived(
    [
      form.servings.trim() && `${form.servings.trim()} servings`,
      form.cal.trim() && `${form.cal.trim()} Cal per 100 mL`,
    ]
      .filter(Boolean)
      .join(' and '),
  );
</script>

<svelte:head>
  <title>Energy Panel · Energy statements for drink labels</title>
  <meta
    name="description"
    content="Make the energy statement that alcoholic drink labels must carry in Australia and New Zealand. Enter four numbers, see it at the size it prints and get print-ready files."
  />
</svelte:head>

<svelte:window {onpopstate} />

<main id="main">
  {#if step === null}
    <StartScreen
      {config}
      {example}
      {price}
      selling={billing && billing.available}
      {started}
      onopen={() => show('numbers')}
      onnew={startLabel}
    >
      {#if skuNotice}
        <p class="msg block" role="alert">
          {skuNotice}
          {#if account}
            <a href="/skus">My labels</a>
          {:else}
            <a href="/sign-in">Sign in</a>
          {/if}
        </p>
      {/if}
    </StartScreen>
  {:else}
    <div class="steps"><Steps current={step} onopen={show} /></div>

    <form class="step {step}" novalidate onsubmit={goOn} onfocusin={follow} bind:this={sheet}>
      <h1 tabindex="-1" bind:this={stepHeading}>{TITLES[step]}</h1>
      <div class="stage">
        <Stage
          {form}
          {step}
          {statement}
          {preview}
          wording={config.wording}
          {loading}
          bind:pxPerMm
        />
      </div>

      <div class="ask">
        {#if stepNotice}
          <p class="msg block" role="alert">{stepNotice}</p>
        {/if}
        {#if step === 'numbers'}
          <Choice
            name="beverage"
            legend="Drink"
            options={drinkOptions}
            value={form.beverage}
            onchange={chooseBeverage}
          />
          <div class="rows">
            <Field
              id="abv"
              label="Alcohol"
              unit="% ABV"
              spot="abv"
              bind:value={form.abv}
              onblur={touch('abv')}
              messages={shown('abv')}
            >
              From your label or laboratory report
            </Field>
            <Field
              id="package-ml"
              label="Volume"
              unit="mL"
              spot="package_ml"
              bind:value={form.packageMl}
              onblur={() => {
                touched.package_ml = true;
                fitServing();
              }}
              messages={shown('package_ml')}
              messagesId="package_ml-msg"
            >
              In the whole {container}
            </Field>
            <Field
              id="serving-ml"
              label="One serving"
              unit="mL"
              spot="serving_ml"
              bind:value={() => serving, typeServing}
              onblur={touch('serving_ml')}
              messages={shown('serving_ml')}
              messagesId="serving_ml-msg"
            >
              You choose the size
            </Field>
            <Field
              id="kj"
              label="Energy in 100 mL"
              unit="kJ"
              spot="kj_per_100ml"
              bind:value={form.kj}
              onblur={touch('kj_per_100ml')}
              messages={shown('kj_per_100ml')}
              messagesId="kj_per_100ml-msg"
            >
              From your laboratory report, or the
              <a href={calculator} target="_blank" rel="noopener">FSANZ calculator (new tab)</a>
            </Field>
          </div>
          {#if typedByHand}
            <div class="msg">
              <p>This label was saved with figures typed by hand: {typedByHand}.</p>
              <Messages id="servings-msg" messages={shown('servings')} />
              <button type="button" class="link" onclick={useCalculated}>
                Use the calculated figures
              </button>
            </div>
          {/if}
          <Choice
            name="package-word"
            legend="Package"
            options={wordOptions}
            bind:value={form.packageWord}
            messages={form.packageWord === 'custom' ? [] : shown('package_word')}
          />
          {#if form.packageWord === 'custom'}
            <Field
              id="package-word-custom"
              label="Your word"
              text
              maxlength={config.packageWordMaxLength}
              bind:value={form.packageWordCustom}
              onblur={touch('package_word')}
              messages={shown('package_word')}
              messagesId="package_word-msg"
            >
              It completes “Servings per …” on the label
            </Field>
          {/if}
          {#if belowThreshold}
            <Choice
              name="standardised"
              legend="Is it one of the drinks the Code names?"
              options={[
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
              ]}
              bind:value={form.standardised}
              onchange={touch('standardised_beverage')}
              messages={shown('standardised_beverage')}
            >
              Below {config.minAbvPercent}% alcohol only these need the statement:
              {config.standardisedBeverages.join(', ')}.
            </Choice>
          {/if}
          <details bind:open={exemptionsOpen}>
            <summary>Does this label need the statement?</summary>
            <p class="hint">Two kinds of label can go without it.</p>
            <label class="tick">
              <input type="checkbox" bind:checked={form.nip} onchange={touch('nip_displayed')} />
              <span>The label already has a nutrition information panel.</span>
            </label>
            <Field
              id="area"
              label="Surface of a very small package"
              unit="cm²"
              bind:value={form.area}
              onblur={touch('package_surface_area_cm2')}
              messages={shown('package_surface_area_cm2')}
            >
              With less than {config.smallPackageCm2} cm² it can go without the statement
            </Field>
          </details>
          <Checks checks={checkList} error={previewError} />
          <div class="next">
            <button type="submit" class="primary" class:waiting>
              {#if waiting}
                {waiting}
              {:else}
                See it at printed size <Arrow />
              {/if}
            </button>
            {#if !started}
              <button type="button" class="link" onclick={showExample}>Show an example</button>
            {/if}
          </div>
        {:else if step === 'print'}
          <Choice
            name="width"
            legend="Width in millimetres"
            options={widthOptions}
            bind:value={form.width}
            messages={form.width === 'custom' ? [] : shown('width_mm')}
          >
            {fit}
          </Choice>
          {#if form.width === 'custom'}
            <Field
              id="width-custom"
              label="Your width"
              unit="mm"
              bind:value={form.widthCustom}
              onblur={touch('width_mm')}
              messages={shown('width_mm')}
              messagesId="width_mm-msg"
            >
              From {config.widthLimitsMm.min} to {config.widthLimitsMm.max} mm
            </Field>
          {/if}
          <Choice name="colour" legend="Ink" options={inkOptions} bind:value={form.colour}>
            {inkHints[form.colour]}
          </Choice>
          <Choice name="units" legend="Energy in" options={unitOptions} bind:value={form.units} />
          <Checks checks={checkList} error={previewError} />
          <div class="next">
            <button type="submit" class="primary">Go to the files <Arrow /></button>
            <button type="button" class="secondary" onclick={() => show('numbers')}>Back</button>
          </div>
        {:else}
          <Field
            id="producer"
            label="Producer"
            text
            autocomplete="organization"
            maxlength={80}
            bind:value={producer}
            onblur={touch('producer')}
            messages={shown('producer')}
          >
            The names go on the proof and into the file names.
          </Field>
          <Field
            id="sku"
            label="Drink"
            text
            maxlength={80}
            bind:value={sku}
            onblur={touch('sku')}
            messages={shown('sku')}
          />
          <Field id="batch" label="Vintage or batch" text maxlength={40} bind:value={batch}>
            If the label has one.
          </Field>

          {#if account && paymentNotice}
            <p class="msg {paymentNotice.kind}" role="status">
              {paymentNotice.text}
              {#if unconfirmed !== undefined && !confirming}
                <button
                  type="button"
                  class="link"
                  onclick={() => confirmPayment(unconfirmed ?? null)}
                >
                  Check again
                </button>
              {/if}
            </p>
          {/if}

          <ul class="ways">
            <li>
              <div>
                <h2>Print-ready files</h2>
                <p id="print-hint">{printLine}</p>
              </div>
              {#if account?.printReady}
                <button
                  type="button"
                  class="primary"
                  bind:this={printButton}
                  onclick={() => exportSku('print')}
                  aria-describedby="print-hint"
                  disabled={busy}
                >
                  {exporting === 'print' ? 'Making the files…' : 'Make print-ready files'}
                </button>
              {:else if account && exportProduct && !confirming}
                <button
                  type="button"
                  class="primary"
                  onclick={buyExport}
                  aria-describedby="print-hint"
                  disabled={busy}
                >
                  {buying ? 'Opening checkout…' : `Buy for ${price}`}
                </button>
              {:else if !account && exportProduct}
                <a class="secondary" href="/sign-in">Sign in to buy</a>
              {/if}
            </li>
            <li>
              <div>
                <h2>Free preview</h2>
                <p id="free-hint">{freeLine}</p>
              </div>
              {#if freeLeft}
                <button
                  type="button"
                  class={printFirst ? 'secondary' : 'primary'}
                  onclick={() => (account ? exportSku('preview') : exportPreview())}
                  aria-describedby="free-hint"
                  disabled={busy}
                >
                  {exporting === 'preview' ? 'Making the files…' : 'Make the free preview'}
                </button>
              {/if}
            </li>
          </ul>

          {#if exportError}
            <p class="msg block" role="alert">{exportError}</p>
          {/if}

          {#if files.length > 0}
            <MadeFiles
              title={filesEdition === 'print' ? 'Your print-ready files' : 'Your preview files'}
              {files}
              {zip}
              onkept={() => (filesKept = true)}
              bind:heading={filesHeading}
            />
          {/if}
          {#if account && skuExports.length > 0}
            <ExportHistory exports={skuExports} />
          {/if}

          {#if !account}
            <p class="hint">
              <a href="/sign-in">Sign in</a> to save this label and keep a record of its files.
            </p>
          {/if}
          <p class="hint">Rules version {config.rulesVersion}.</p>
          <Checks checks={checkList} error={previewError} />
          <div class="next">
            <button type="button" class="secondary" onclick={() => show('print')}>Back</button>
            {#if account}
              <button type="button" class="secondary" onclick={saveSku} disabled={busy}>
                {saving ? 'Saving…' : skuId ? 'Save changes' : 'Save label'}
              </button>
              <p class="saved" role="status">
                {skuId ? (unsaved ? 'Unsaved changes.' : 'Saved to My labels.') : ''}
              </p>
            {/if}
          </div>
        {/if}
      </div>
      {#if step === 'numbers'}
        <svg class="line" aria-hidden="true"><path d={line} /></svg>
      {/if}
    </form>
  {/if}
</main>

<style>
  /* In the header, before its last button. */
  .steps {
    position: absolute;
    z-index: 3;
    top: 0;
    right: calc(var(--gutter) + 68px);
    display: flex;
    align-items: center;
    height: var(--bar);
    --under: var(--red);
  }
  .step {
    position: relative;
    display: grid;
    grid-template: auto 1fr / minmax(0, 5fr) minmax(0, 7fr);
    min-height: calc(100vh - var(--bar));
  }
  .step.numbers {
    column-gap: 88px;
    padding: 0 var(--gutter);
  }
  h1 {
    max-width: 8.6em;
    padding: 24px 0 14px;
    font-size: clamp(44px, 4.4vw, 60px);
  }
  .stage {
    grid-area: 1 / 2 / 3 / 3;
  }
  .numbers .stage {
    position: sticky;
    top: 32px;
    align-self: start;
    max-width: 760px;
    margin-top: 32px;
  }
  .ask {
    padding-bottom: 40px;
  }
  .files .ask {
    padding-top: 10px;
  }
  /* The red reaches the edges of the window, under the header. */
  .print h1,
  .files h1,
  .print .ask,
  .files .ask {
    margin: 0 56px 0 var(--gutter);
  }
  .print .stage,
  .files .stage {
    position: sticky;
    top: 0;
    align-self: start;
    height: 100vh;
    margin-top: calc(-1 * var(--bar));
  }
  .line {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
    fill: none;
    stroke: var(--red);
    stroke-width: 1.5;
  }
  .rows {
    margin-top: 6px;
    border-top: 1px solid var(--ink);
  }
  details {
    border-top: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 52px;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::after {
    content: '+';
    font-size: 24px;
  }
  details[open] summary::after {
    content: '\2013';
  }
  details .hint {
    margin-top: 0;
  }
  .tick {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 44px;
    margin: 12px 0 6px;
    cursor: pointer;
  }
  .tick input {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: var(--ink);
  }
  .next {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 24px;
    padding-top: 22px;
  }
  .next .primary {
    flex: 1 0 100%;
  }
  .next .link {
    min-height: 44px;
  }
  .waiting,
  .waiting:hover {
    background: var(--paper);
    color: var(--mid);
    box-shadow: inset 0 0 0 1px #a19b97;
  }
  .saved {
    font-size: 15px;
    color: var(--mid);
  }
  .ways {
    margin-top: 12px;
  }
  .ways li {
    display: grid;
    gap: 16px;
    padding: 20px 0 24px;
    border-bottom: 1px solid var(--ink);
  }
  .ways p {
    margin-top: 6px;
    font-size: 15px;
    color: var(--mid);
  }

  @media (min-width: 900px) and (max-height: 780px) {
    h1 {
      padding-top: 10px;
      font-size: 44px;
    }
  }
  @media (max-width: 1199px) {
    .step.numbers {
      column-gap: 72px;
    }
    .print h1,
    .files h1,
    .print .ask,
    .files .ask {
      margin-right: 36px;
    }
  }
  /* On a phone: the title, the statement, then the questions, with the way on at the bottom. */
  @media (max-width: 899px) {
    .steps {
      right: calc(var(--gutter) + 38px);
    }
    .step,
    .step.numbers {
      display: flex;
      flex-direction: column;
      min-height: calc(100svh - var(--bar));
    }
    .step.numbers {
      padding-right: calc(var(--gutter) + 16px);
    }
    h1,
    .print h1,
    .files h1 {
      max-width: none;
      margin-right: var(--gutter);
      padding: 8px 0 16px;
      font-size: 33px;
      line-height: 1.06;
    }
    .numbers h1 {
      margin-right: 0;
    }
    .numbers .stage,
    .print .stage,
    .files .stage {
      position: static;
      align-self: stretch;
      width: auto;
      max-width: none;
      height: auto;
      margin: 0;
    }
    .ask {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding-bottom: 0;
    }
    .print .ask,
    .files .ask {
      margin-right: var(--gutter);
    }
    .next {
      position: sticky;
      z-index: 2;
      bottom: 0;
      gap: 0 24px;
      margin: auto 0 0;
      padding: 12px 0 calc(14px + env(safe-area-inset-bottom, 0px));
      background: var(--paper);
    }
    .numbers .next {
      margin-right: -16px;
    }
    .print .next {
      flex-wrap: nowrap;
    }
    .print .next .primary {
      flex: 1;
      order: 2;
    }
    .print .next .secondary {
      min-height: 60px;
    }
    /* The files have their own buttons above; these stay out of their way. */
    .files .next {
      position: static;
      gap: 12px;
    }
  }
</style>
