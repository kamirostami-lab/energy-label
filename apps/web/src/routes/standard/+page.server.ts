// What the statement's lines mean, from the rules file, read at build time like the generator.
import { generatorConfig, generatorExample } from '@energy-panel/api/config';
import { loadFsanzEnergyStatementRules } from '@energy-panel/rules';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => {
  const rules = loadFsanzEnergyStatementRules();
  return { config: generatorConfig(rules), example: generatorExample(rules) };
};
