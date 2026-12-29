// What the generator screen needs from the rules file and the product settings. The web app reads
// this on the server when it builds the page, so the browser never loads the rules loader.
import {
  BEVERAGE_TYPES,
  PACKAGE_WORD_MAX_LENGTH,
  PRESET_WIDTHS_MM,
  WIDTH_LIMITS_MM,
  type BeverageType,
} from '@energy-panel/panel/settings';
import {
  describePanel,
  encodeGreyPng,
  planStatement,
  rasterizePanel,
  type StatementInputs,
} from '@energy-panel/panel';
import type { EnergyStatementRules } from '@energy-panel/rules';
import { base64 } from './crypto.ts';

export interface GeneratorConfig {
  rulesVersion: string;
  complianceDate: string;
  /** Below this ABV only standardised alcoholic beverages need the statement. */
  minAbvPercent: number;
  standardisedBeverages: readonly string[];
  packageWords: { default: string; alternatives: readonly string[]; customAllowed: boolean };
  packageWordMaxLength: number;
  /** A package with less surface than this can go without the statement. */
  smallPackageCm2: number | null;
  presetWidthsMm: readonly number[];
  widthLimitsMm: { min: number; max: number };
  beverageTypes: readonly BeverageType[];
  /** The FSANZ alcohol energy content calculator, where producers get kJ per 100 mL. */
  calculatorUrl: string | null;
  /** Words of the prescribed format, for the empty statement shown before values are entered. */
  wording: {
    title: string;
    /** "Servings per {package}" */
    servingsPer: string;
    servingSize: string;
    headings: string[];
    energy: string;
    /** "mL" and "kJ" */
    units: { serving: string; energy: string };
  };
}

/** The finished statement on the first screen: a fixed example, as an image. */
export interface GeneratorExample {
  /** Base64. */
  png: string;
  widthMm: number;
  heightMm: number;
  description: string;
  /**
   * Where its four values stand, in per cent of the image, for the page that explains them: the
   * servings, the serving size, the energy per serving and the energy per 100 mL.
   */
  values: Array<{ x: number; y: number }>;
}

export function generatorConfig(rules: EnergyStatementRules): GeneratorConfig {
  const v = rules.values;
  return {
    rulesVersion: rules.version,
    complianceDate: v.compliance_date,
    minAbvPercent: v.min_abv_percent,
    standardisedBeverages: v.standardised_alcoholic_beverages,
    packageWords: {
      default: v.package_word.default,
      alternatives: v.package_word.alternatives,
      customAllowed: v.package_word.custom_allowed,
    },
    packageWordMaxLength: PACKAGE_WORD_MAX_LENGTH,
    smallPackageCm2:
      v.exemptions.find((e) => e.code === 'small_package')?.max_surface_area_cm2 ?? null,
    presetWidthsMm: PRESET_WIDTHS_MM,
    widthLimitsMm: WIDTH_LIMITS_MM,
    beverageTypes: BEVERAGE_TYPES,
    calculatorUrl: rules.file.sources.fsanz_energy_calculator?.url ?? null,
    wording: {
      title: v.title_text,
      servingsPer: v.labels.servings_per_package,
      servingSize: v.labels.serving_size,
      headings: [v.column_headings.per_serving, v.column_headings.per_100ml],
      energy: v.labels.energy,
      units: { serving: v.serving_size_unit, energy: v.energy_units.required },
    },
  };
}

const EXAMPLE: StatementInputs = {
  abv: 13.5,
  package_ml: 750,
  serving_ml: 100,
  kj_per_100ml: 330,
};
/** Sharp at twice the size the first screen shows it on a computer. */
const EXAMPLE_PX_PER_MM = 24;

/**
 * The example statement: a 750 mL bottle of wine. It carries no PREVIEW mark because its values
 * are fixed here and it is pixels, so it cannot stand in for anyone's own artwork.
 */
export function generatorExample(rules: EnergyStatementRules): GeneratorExample {
  const plan = planStatement(EXAMPLE, { width_mm: 50, package_word: 'bottle' }, rules);
  if (!plan.layout || !plan.content) throw new Error('The example statement could not be drawn.');
  const { width, height, texts } = plan.layout;
  const image = rasterizePanel(plan.layout, 'black', EXAMPLE_PX_PER_MM, { mark: false });
  const energy = texts.filter((t) => t.text.includes(rules.values.energy_units.required));
  const values = [texts[1], texts[2], energy[0], energy[1]].flatMap((t) =>
    t ? [{ x: (t.x / width) * 100, y: ((t.baseline - t.sizeMm * 0.35) / height) * 100 }] : [],
  );
  return {
    png: base64(encodeGreyPng(image, EXAMPLE_PX_PER_MM)),
    widthMm: width,
    heightMm: height,
    description: describePanel(plan.content),
    values,
  };
}
