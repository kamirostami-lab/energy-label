// The three steps of making a label: what each one asks for, what is still missing, and the short
// list of checks. Kept free of Svelte so it can be tested.
import type { Finding, StatementValues } from '@energy-panel/panel';
import { parseNumber, type FormState } from './request';

export const STEPS = [
  { id: 'numbers', label: 'Numbers' },
  { id: 'print', label: 'Print' },
  { id: 'files', label: 'Files' },
] as const;

export type StepId = (typeof STEPS)[number]['id'];
export type Field = NonNullable<Finding['field']> | 'producer' | 'sku';

/** The step that asks for each field. */
const STEP_OF: Readonly<Partial<Record<Field, StepId>>> = {
  abv: 'numbers',
  package_ml: 'numbers',
  serving_ml: 'numbers',
  servings: 'numbers',
  kj_per_100ml: 'numbers',
  cal_per_100ml: 'numbers',
  package_word: 'numbers',
  standardised_beverage: 'numbers',
  package_surface_area_cm2: 'numbers',
  nip_displayed: 'numbers',
  width_mm: 'print',
  colour: 'print',
  energy_units: 'print',
  producer: 'files',
  sku: 'files',
};

/** The input to focus for a field, where its id differs from the field's name. */
const INPUT_OF: Readonly<Partial<Record<Field, string>>> = {
  package_ml: 'package-ml',
  package_word: 'package-word-custom',
  package_surface_area_cm2: 'area',
  serving_ml: 'serving-ml',
  kj_per_100ml: 'kj',
  width_mm: 'width-custom',
};

/** The radio group to focus instead, for a field chosen from a few. */
const GROUP_OF: Readonly<Partial<Record<Field, string>>> = {
  standardised_beverage: 'standardised',
  package_word: 'package-word',
  width_mm: 'width',
};

export const stepOf = (field: Field | undefined): StepId => (field && STEP_OF[field]) ?? 'numbers';

/** Moves the focus to where a field is entered or chosen, on the step that is showing. */
export function focusField(field: Field): void {
  const group = `input[name="${GROUP_OF[field] ?? field}"]`;
  const target =
    document.getElementById(INPUT_OF[field] ?? field) ??
    document.querySelector<HTMLElement>(`${group}:checked`) ??
    document.querySelector<HTMLElement>(group);
  target?.focus();
}

/** The names the steps had before 27 December 2026, which bookmarks can still hold. */
const EARLIER: Readonly<Record<string, StepId>> = {
  '#drink': 'numbers',
  '#serving': 'numbers',
  '#panel': 'print',
};

/** The step an address names after its #, or null for the first screen. */
export function stepFromHash(hash: string): StepId | null {
  return STEPS.find((step) => `#${step.id}` === hash)?.id ?? EARLIER[hash] ?? null;
}

/** The number typed or chosen for the serving, in mL. */
export const servingOf = (form: FormState) =>
  parseNumber(form.serving === 'custom' ? form.servingCustom : form.serving);

/** The number typed or chosen for the panel width, in mm. */
export const widthOf = (form: FormState) =>
  parseNumber(form.width === 'custom' ? form.widthCustom : form.width);

export const packageWordOf = (form: FormState) =>
  (form.packageWord === 'custom' ? form.packageWordCustom : form.packageWord).trim();

const positive = (value: number | null) => value !== null && value > 0;

/**
 * Required fields of a step that cannot be right as they stand, in screen order. Answered from the
 * form alone, so a step can be left without waiting for the server, which checks everything again.
 * Below `minAbvPercent` the first step also asks whether the Code names the drink.
 */
export function gaps(step: StepId, form: FormState, minAbvPercent = 0): Field[] {
  const abv = parseNumber(form.abv);
  const unanswered = abv !== null && abv < minAbvPercent && form.standardised === '';
  switch (step) {
    case 'numbers':
      return [
        ...(abv !== null && abv >= 0 && abv <= 100 ? [] : ['abv' as const]),
        ...(positive(parseNumber(form.packageMl)) ? [] : ['package_ml' as const]),
        ...(positive(servingOf(form)) ? [] : ['serving_ml' as const]),
        ...(positive(parseNumber(form.kj)) ? [] : ['kj_per_100ml' as const]),
        ...(packageWordOf(form) !== '' ? [] : ['package_word' as const]),
        ...(unanswered ? ['standardised_beverage' as const] : []),
      ];
    case 'print':
      return positive(widthOf(form)) ? [] : ['width_mm'];
    case 'files':
      return [];
  }
}

/** The first step before the files with something left to enter, or null when there is none. */
export const firstGap = (form: FormState, minAbvPercent = 0): StepId | null =>
  STEPS.find((step) => gaps(step.id, form, minAbvPercent).length > 0)?.id ?? null;

/** "750 mL", and "30 L" for a keg. */
export const volume = (ml: number) => (ml >= 5000 ? `${ml / 1000} L` : `${ml} mL`);

const NAMES: Readonly<Partial<Record<Field, string>>> = {
  abv: 'alcohol',
  standardised_beverage: 'whether the Code names this drink',
  package_ml: 'volume',
  package_word: 'the word for the container',
  serving_ml: 'serving size',
  kj_per_100ml: 'energy',
  width_mm: 'width',
};

const NUMBERS: ReadonlySet<Field> = new Set(['abv', 'package_ml', 'serving_ml', 'kj_per_100ml']);

/** What the button of the first step says while something is missing, or null when nothing is. */
export function stillToEnter(form: FormState, minAbvPercent = 0): string | null {
  const missing = gaps('numbers', form, minAbvPercent);
  if (missing.length === 0) return null;
  if (missing.length > 1) {
    const numbers = missing.every((field) => NUMBERS.has(field));
    return `${missing.length} ${numbers ? 'numbers' : 'answers'} still to enter`;
  }
  return missing[0] === 'standardised_beverage'
    ? 'One question still to answer'
    : `Still to enter: ${NAMES[missing[0]!]}`;
}

const andList = (items: readonly string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export interface Check {
  /** done, still to enter, to correct before the files, worth a look, or for information. */
  kind: 'done' | 'missing' | 'stop' | 'look' | 'note';
  text: string;
}

/** The list of a step: what is missing, what to look at, and what is finished. */
export function checks(
  form: FormState,
  statement: { warnings: Finding[]; values: StatementValues | null } | null,
  minAbvPercent = 0,
): Check[] {
  if (!statement) return [];
  const missing = STEPS.flatMap((step) => gaps(step.id, form, minAbvPercent));
  const list: Check[] = [];
  if (missing.length > 0) {
    list.push({
      kind: 'missing',
      text: `Still to enter: ${andList(missing.map((field) => NAMES[field] ?? field))}.`,
    });
  }
  for (const finding of statement.warnings) {
    // Named above in fewer words; and the number of servings stands on the statement.
    if (finding.severity === 'block' && finding.field && missing.includes(finding.field)) continue;
    if (finding.code === 'SERVINGS_NOT_WHOLE') continue;
    list.push({
      kind: { block: 'stop', warning: 'look', note: 'note' }[finding.severity] as Check['kind'],
      text: finding.message,
    });
  }
  if (missing.length === 0 && statement.values && !list.some((item) => item.kind === 'stop')) {
    const drinks = statement.values.display.totalStandardDrinks;
    list.unshift({ kind: 'done', text: 'The statement is complete.' });
    list.push(
      drinks === null
        ? {
            kind: 'note',
            text: 'At this strength the label needs no number of standard drinks for the package.',
          }
        : {
            kind: 'done',
            text: `Also print “${drinks} standard ${Number(drinks) === 1 ? 'drink' : 'drinks'}” on the label, outside this statement.`,
          },
    );
  }
  return list;
}
