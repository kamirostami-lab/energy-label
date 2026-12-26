// What the page on screen tells the frame around it: whose colours to wear, and whether a label is
// being made. While one is, a phone shows the step's own buttons where the navigation stands.
import type { BeverageTypeId } from '@energy-panel/panel';

export const frame = $state<{ drink: BeverageTypeId; making: boolean }>({
  drink: 'wine',
  making: false,
});
