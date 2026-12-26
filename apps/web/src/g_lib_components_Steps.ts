export {};
  import { STEPS, type StepId } from '$lib/steps';

  interface Props {
    current: StepId;
    /** What each step holds so far, or an empty string. */
    held: Readonly<Record<StepId, string>>;
    onopen: (step: StepId) => void;
  }
  let { current, held, onopen }: Props = $props();

  const at = $derived(STEPS.findIndex((step) => step.id === current));

  function open(event: MouseEvent, step: StepId) {
    event.preventDefault();
    onopen(step);
  }
