import type { Finding, StatementValues } from '@energy-panel/panel';
import { describe, expect, it } from 'vitest';
import type { FormState } from './request';
import { checks, firstGap, gaps, stepFromHash, stepOf, stillToEnter } from './steps';

const form = (values: Partial<FormState> = {}): FormState => ({
  beverage: 'wine',
  abv: '13.5',
  packageMl: '750',
  serving: '100',
  servingCustom: '',
  servings: '',
  kj: '330',
  cal: '',
  area: '',
  nip: false,
  standardised: '',
  width: '50',
  widthCustom: '',
  colour: 'black',
  units: 'kj',
  packageWord: 'bottle',
  packageWordCustom: '',
  ...values,
});

const values = (totalStandardDrinks: string | null) =>
  ({ display: { totalStandardDrinks } }) as unknown as StatementValues;
const texts = (list: ReturnType<typeof checks>) => list.map((item) => `${item.kind}: ${item.text}`);

describe('gaps', () => {
  it('finds nothing in a finished label', () => {
    expect(firstGap(form(), 0.5)).toBeNull();
  });

  it('names the fields that are empty or cannot be right', () => {
    expect(gaps('numbers', form({ abv: '', packageMl: '0' }))).toEqual(['abv', 'package_ml']);
    expect(gaps('numbers', form({ abv: '101' }))).toEqual(['abv']);
    expect(gaps('numbers', form({ packageWord: 'custom' }))).toEqual(['package_word']);
    expect(gaps('numbers', form({ serving: 'custom', kj: 'abc' }))).toEqual([
      'serving_ml',
      'kj_per_100ml',
    ]);
    expect(firstGap(form({ width: 'custom' }))).toBe('print');
  });

  it('asks below the threshold whether the Code names the drink', () => {
    expect(gaps('numbers', form({ abv: '0.4' }), 0.5)).toEqual(['standardised_beverage']);
    expect(gaps('numbers', form({ abv: '0.4', standardised: 'yes' }), 0.5)).toEqual([]);
    expect(gaps('numbers', form({ abv: '0.5' }), 0.5)).toEqual([]);
  });
});

describe('steps', () => {
  it('reads the step from the address, under its present or its earlier name', () => {
    expect(stepFromHash('#print')).toBe('print');
    expect(stepFromHash('#serving')).toBe('numbers');
    expect(stepFromHash('#panel')).toBe('print');
    expect(stepFromHash('')).toBeNull();
    expect(stepFromHash('#token=abc')).toBeNull();
  });

  it('says what is still to enter, on one line', () => {
    expect(stillToEnter(form())).toBeNull();
    expect(stillToEnter(form({ kj: '' }))).toBe('Still to enter: energy');
    expect(stillToEnter(form({ kj: '', abv: '' }))).toBe('2 numbers still to enter');
    expect(stillToEnter(form({ kj: '', packageWord: 'custom' }))).toBe('2 answers still to enter');
    expect(stillToEnter(form({ abv: '0.4' }), 0.5)).toBe('One question still to answer');
  });

  it('sends every finding to a step', () => {
    expect(stepOf('kj_per_100ml')).toBe('numbers');
    expect(stepOf('width_mm')).toBe('print');
    expect(stepOf(undefined)).toBe('numbers');
  });
});

describe('checks', () => {
  const missing: Finding = {
    code: 'KJ_MISSING',
    severity: 'block',
    message: 'Enter the average energy.',
    field: 'kj_per_100ml',
  };

  it('lists what is still to enter once, in one line', () => {
    const list = checks(form({ abv: '', kj: '' }), { warnings: [missing], values: null });
    expect(texts(list)).toEqual(['missing: Still to enter: alcohol and energy.']);
  });

  it('says when the statement is complete, and what else the label needs', () => {
    expect(texts(checks(form(), { warnings: [], values: values('8.0') }))).toEqual([
      'done: The statement is complete.',
      'done: Also print “8.0 standard drinks” on the label, outside this statement.',
    ]);
    expect(texts(checks(form(), { warnings: [], values: values('1.0') }))[1]).toContain(
      '“1.0 standard drink”',
    );
    expect(checks(form(), { warnings: [], values: values(null) })[1]?.kind).toBe('note');
  });

  it('keeps warnings beside a complete statement, and holds it back for a block', () => {
    const warning: Finding = { code: 'ENERGY_BELOW_ALCOHOL', severity: 'warning', message: 'Low.' };
    expect(texts(checks(form(), { warnings: [warning], values: values('8.0') }))).toEqual([
      'done: The statement is complete.',
      'look: Low.',
      'done: Also print “8.0 standard drinks” on the label, outside this statement.',
    ]);
    const block: Finding = { code: 'TEXT_OVERFLOW', severity: 'block', message: 'Too long.' };
    expect(texts(checks(form(), { warnings: [block], values: values('8.0') }))).toEqual([
      'stop: Too long.',
    ]);
  });

  it('is empty before the server has answered', () => {
    expect(checks(form(), null)).toEqual([]);
  });
});
