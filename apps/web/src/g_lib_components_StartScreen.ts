export {};
  import type { GeneratorConfig, GeneratorExample } from '@energy-panel/api/config';
  import type { BeverageTypeId } from '@energy-panel/panel';
  import { DRINKS, vesselFor } from '$lib/drinks';
  import Arrow from '$lib/components/Arrow.svelte';
  import Vessel from '$lib/components/Vessel.svelte';

  interface Props {
    config: GeneratorConfig;
    example: GeneratorExample;
    /** The price of one label's files, such as "A$12". */
    price: string;
    /** Payments are switched on. Null until the server has answered. */
    selling: boolean | null;
    onchoose: (id: BeverageTypeId) => void;
  }
  let { config, example, price, selling, onchoose }: Props = $props();

  // All six are drawn at one scale.
  const SPACE = { halfWidth: 56, height: 300 };
  const intro = $derived.by(() => {
    const from = new Date(`${config.complianceDate}T00:00:00Z`).toLocaleDateString('en-AU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return (
      `Alcoholic drinks packaged from ${from} must carry this statement in Australia and New Zealand. ` +
      'Enter three numbers about your drink. Energy Panel draws the statement in the format the ' +
      'Food Standards Code sets, ready for your printer.'
    );
  });

  function choose(event: MouseEvent, id: BeverageTypeId) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // a new tab
    event.preventDefault();
    onchoose(id);
  }
