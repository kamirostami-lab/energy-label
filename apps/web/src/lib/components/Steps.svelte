<!-- Where the customer is: the three steps by name, in the header while a label is made. -->
<script lang="ts">
  import { STEPS, type StepId } from '$lib/steps';

  interface Props {
    current: StepId;
    onopen: (step: StepId) => void;
  }
  let { current, onopen }: Props = $props();

  function open(event: MouseEvent, step: StepId) {
    event.preventDefault();
    onopen(step);
  }
</script>

<nav aria-label="Steps">
  <ol>
    {#each STEPS as step (step.id)}
      <li>
        <a
          href="#{step.id}"
          aria-current={step.id === current ? 'step' : undefined}
          onclick={(event) => open(event, step.id)}
        >
          {step.label}
        </a>
      </li>
    {/each}
  </ol>
</nav>

<style>
  ol {
    display: flex;
    gap: 28px;
  }
  a {
    display: flex;
    align-items: center;
    height: 44px;
    font-size: 15px;
    text-decoration: none;
  }
  a[aria-current] {
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--under, currentColor);
    text-decoration-thickness: 3px;
    text-underline-offset: 6px;
  }
  @media (max-width: 899px) {
    ol {
      gap: 15px;
    }
    a {
      font-size: 14px;
    }
  }
</style>
