import { parseNumber } from './request';
export const STEPS = [
    { id: 'drink', label: 'Drink' },
    { id: 'serving', label: 'Serving' },
    { id: 'panel', label: 'Panel' },
    { id: 'files', label: 'Files' },
];
/** The step that asks for each field. */
const STEP_OF = {
    abv: 'drink',
    standardised_beverage: 'drink',
    package_ml: 'drink',
    package_word: 'drink',
    package_surface_area_cm2: 'drink',
    nip_displayed: 'drink',
    serving_ml: 'serving',
    servings: 'serving',
    kj_per_100ml: 'serving',
    cal_per_100ml: 'serving',
    energy_units: 'serving',
    width_mm: 'panel',
    colour: 'panel',
    producer: 'files',
    sku: 'files',
};
/** The input to focus for a field, where its id differs from the field's name. */
const INPUT_OF = {
    package_ml: 'package-ml',
    package_word: 'package-word-custom',
    package_surface_area_cm2: 'area',
    serving_ml: 'serving-custom',
    kj_per_100ml: 'kj',
    width_mm: 'width-custom',
};
/** The radio group to focus instead, for a field chosen from a few. */
const GROUP_OF = {
    standardised_beverage: 'standardised',
    package_word: 'package-word',
    serving_ml: 'serving',
    width_mm: 'width',
};
export const stepOf = (field) => (field && STEP_OF[field]) ?? 'drink';
/** Moves the focus to where a field is entered or chosen, on the step that is showing. */
export function focusField(field) {
    const group = `input[name="${GROUP_OF[field] ?? field}"]`;
    const target = document.getElementById(INPUT_OF[field] ?? field) ??
        document.querySelector(`${group}:checked`) ??
        document.querySelector(group);
    target?.focus();
}
/** The step an address names after its #, or null for the first screen. */
export function stepFromHash(hash) {
    return STEPS.find((step) => `#${step.id}` === hash)?.id ?? null;
}
/** The number typed or chosen for the serving, in mL. */
export const servingOf = (form) => parseNumber(form.serving === 'custom' ? form.servingCustom : form.serving);
/** The number typed or chosen for the panel width, in mm. */
export const widthOf = (form) => parseNumber(form.width === 'custom' ? form.widthCustom : form.width);
export const packageWordOf = (form) => (form.packageWord === 'custom' ? form.packageWordCustom : form.packageWord).trim();
const positive = (value) => value !== null && value > 0;
/**
 * Required fields of a step that cannot be right as they stand, in screen order. Answered from the
 * form alone, so a step can be left without waiting for the server, which checks everything again.
 * Below `minAbvPercent` the drink step also asks whether the Code names the drink.
 */
export function gaps(step, form, minAbvPercent = 0) {
    const abv = parseNumber(form.abv);
    const unanswered = abv !== null && abv < minAbvPercent && form.standardised === '';
    switch (step) {
        case 'drink':
            return [
                ...(abv !== null && abv >= 0 && abv <= 100 ? [] : ['abv']),
                ...(unanswered ? ['standardised_beverage'] : []),
                ...(positive(parseNumber(form.packageMl)) ? [] : ['package_ml']),
                ...(packageWordOf(form) !== '' ? [] : ['package_word']),
            ];
        case 'serving':
            return [
                ...(positive(servingOf(form)) ? [] : ['serving_ml']),
                ...(positive(parseNumber(form.kj)) ? [] : ['kj_per_100ml']),
            ];
        case 'panel':
            return positive(widthOf(form)) ? [] : ['width_mm'];
        case 'files':
            return [];
    }
}
/** The first step before the files with something left to enter, or null when there is none. */
export const firstGap = (form, minAbvPercent = 0) => STEPS.find((step) => gaps(step.id, form, minAbvPercent).length > 0)?.id ?? null;
/** "750 mL", and "30 L" for a keg. */
export const volume = (ml) => (ml >= 5000 ? `${ml / 1000} L` : `${ml} mL`);
/** What a finished step holds, under its name. */
export function summary(step, form, drink) {
    if (gaps(step, form).length > 0)
        return step === 'drink' ? drink : '';
    switch (step) {
        case 'drink':
            return `${drink}, ${volume(parseNumber(form.packageMl))}`;
        case 'serving':
            return `${servingOf(form)} mL`;
        case 'panel':
            return `${widthOf(form)} mm`;
        case 'files':
            return '';
    }
}
const NAMES = {
    abv: 'alcohol',
    standardised_beverage: 'whether the Code names this drink',
    package_ml: 'volume',
    package_word: 'the word for the container',
    serving_ml: 'serving size',
    kj_per_100ml: 'energy',
    width_mm: 'width',
};
const andList = (items) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
/** The list beside the drawing: what is missing, what to look at, and what is finished. */
export function checks(form, statement, minAbvPercent = 0) {
    if (!statement)
        return [];
    const missing = STEPS.flatMap((step) => gaps(step.id, form, minAbvPercent));
    const list = [];
    if (missing.length > 0) {
        list.push({
            kind: 'missing',
            text: `Still to enter: ${andList(missing.map((field) => NAMES[field] ?? field))}.`,
        });
    }
    for (const finding of statement.warnings) {
        // Named above in fewer words; and the number of servings stands beside the drawing.
        if (finding.severity === 'block' && finding.field && missing.includes(finding.field))
            continue;
        if (finding.code === 'SERVINGS_NOT_WHOLE')
            continue;
        list.push({
            kind: { block: 'stop', warning: 'look', note: 'note' }[finding.severity],
            text: finding.message,
        });
    }
    if (missing.length === 0 && statement.values && !list.some((item) => item.kind === 'stop')) {
        const drinks = statement.values.display.totalStandardDrinks;
        list.unshift({ kind: 'done', text: 'The statement is complete.' });
        list.push(drinks === null
            ? {
                kind: 'note',
                text: 'At this strength the label needs no number of standard drinks for the package.',
            }
            : {
                kind: 'done',
                text: `Also print “${drinks} standard ${Number(drinks) === 1 ? 'drink' : 'drinks'}” on the label, outside this statement.`,
            });
    }
    return list;
}
