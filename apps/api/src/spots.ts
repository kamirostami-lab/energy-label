// Where the entered values stand on the statement, so that the page can point from a field to the
// place its number prints; and the parts of an unfinished statement that are already known.
import {
  FONT,
  computeValues,
  measureText,
  type StatementInputs,
  type StatementPlan,
} from '@energy-panel/panel';
import type { EnergyStatementRules } from '@energy-panel/rules';

/** The box of a printed value in per cent of the image: its sides, and the line under it. */
export interface Spot {
  left: number;
  right: number;
  bottom: number;
}

/** The value each field ends up as. The alcohol content prints as the standard drinks. */
export type Spots = Partial<Record<'abv' | 'package_ml' | 'serving_ml' | 'kj_per_100ml', Spot>>;

/** No-break spaces hold phrases together on the panel; a search reads them as plain ones. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

export function valueSpots(plan: StatementPlan, rules: EnergyStatementRules): Spots {
  const { layout, content, result } = plan;
  if (!layout || !content || !result.values) return {};
  const { display } = result.values;
  const runs = layout.texts;

  const spot = (run: (typeof runs)[number] | undefined, from: number, to: number) => {
    if (!run || from < 0) return undefined;
    const upTo = (end: number) => run.x + measureText(FONT, run.text.slice(0, end), run.sizeMm);
    return {
      left: (upTo(from) / layout.width) * 100,
      right: (upTo(to) / layout.width) * 100,
      bottom: ((run.baseline + run.sizeMm * 0.2) / layout.height) * 100,
    };
  };
  /** The first line that ends a phrase of the statement with `value`. */
  const find = (value: string, matches: (text: string) => boolean) => {
    const run = runs.find((r) => matches(plain(r.text)));
    const from = run ? plain(run.text).lastIndexOf(value) : -1;
    return spot(run, from, from + value.length);
  };

  const servings = display.servingsPerPackage;
  const serving = `${display.servingSizeMl} ${rules.values.serving_size_unit}`;
  const drinks = /\(.*\)$/.exec(content.info[1] ?? '')?.[0] ?? '';
  const energy = runs.filter((r) => r.text.includes(rules.values.energy_units.required))[1];
  const found = {
    package_ml: find(servings, (text) => text.endsWith(servings)),
    serving_ml: find(serving, (text) => text.includes(serving)),
    abv: find(drinks, (text) => drinks !== '' && text.includes(drinks)),
    kj_per_100ml: spot(energy, 0, content.per100ml.kj.length),
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value)) as Spots;
}

/** What an unfinished statement can already say. Null where a number is still missing. */
export interface PartialLines {
  /** "7.5" */
  servings: string | null;
  /** "1.1 standard drinks" */
  standardDrinks: string | null;
}

const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** The same calculation as the finished statement; a missing number only blanks its own line. */
export function partialLines(inputs: StatementInputs, rules: EnergyStatementRules): PartialLines {
  const { package_ml, serving_ml, abv, servings } = inputs;
  const v = rules.values;
  const { display } = computeValues(
    {
      ...inputs,
      abv: positive(abv) ? abv : 1,
      package_ml: positive(package_ml) ? package_ml : 1,
      serving_ml: positive(serving_ml) ? serving_ml : 1,
      servings: positive(servings) ? servings : null,
      kj_per_100ml: 1,
    },
    {
      width_mm: 50,
      colour: 'black',
      energy_units: 'kj',
      package_word: v.package_word.default,
      significant_figures: 1,
    },
    rules,
  );
  const drinks = display.standardDrinksPerServing;
  const words = v.standard_drinks_words;
  return {
    servings:
      positive(servings) || (positive(package_ml) && positive(serving_ml))
        ? display.servingsPerPackage
        : null,
    standardDrinks:
      positive(abv) && abv <= 100 && positive(serving_ml)
        ? `${drinks} ${drinks === '1' ? words.singular : words.plural}`
        : null,
  };
}
