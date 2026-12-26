import { STEPS } from '$lib/steps';
let { current, held, onopen } = $props();
const at = $derived(STEPS.findIndex((step) => step.id === current));
function open(event, step) {
    event.preventDefault();
    onopen(step);
}
