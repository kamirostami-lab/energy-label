<!-- Where the customer is: the four steps by name, each finished one with what it holds. -->
<script lang="ts">
  import { STEPS, type StepId } from '$lib/steps';

  interface Props {
    current: StepId;
    /** What each step holds so far, or an empty string. */
    held: Readonly<Record<StepId, string>>;
    onopen: (step: StepId) => void;
  }
  let { current, held, onopen }: Props = $props();

  const at = $derived(STEPS.findIndex((step) => step.id === current));
  /** The furthest step opened: later ones hold only what they start with, so they stay bare. */
  let reached = $state(0);
  $effect(() => {
    if (at > reached) reached = at;
  });

  function open(event: MouseEvent, step: StepId) {
    event.preventDefault();
    onopen(step);
  }
</script>

<nav aria-label="Steps">
  <ol>
    {#each STEPS as step, i (step.id)}
      <li>
        <a
          href="#{step.id}"
          class:on={i === at}
          class:done={i < at}
          aria-current={i === at ? 'step' : undefined}
          onclick={(event) => open(event, step.id)}
        >
          {i + 1}
          {step.label}
          <small>{i <= Math.max(at, reached) ? held[step.id] : ''}</small>
        </a>
      </li>
    {/each}
  </ol>
</nav>

<style>
  ol {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  a {
    display: block;
    min-height: 44px;
    padding-top: 12px;
    border-top: 3px solid var(--line);
    font-size: 16px;
    line-height: 1.35;
    text-decoration: none;
    color: var(--muted);
  }
  a.done {
    border-color: var(--band-alt);
  }
  a.on {
    border-color: var(--drink);
    font-weight: 500;
    color: var(--drink);
  }
  small {
    display: block;
    min-height: 20px;
    font-size: 14px;
    font-weight: 400;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (max-width: 760px) {
    a {
      font-size: var(--note);
    }
    small {
      display: none;
    }
  }
</style>
