// What the page on screen tells the frame around it: whether a label is being made, when the steps
// stand where the navigation otherwise does, and whether the header stands on the red.
export const frame = $state<{ making: boolean; onRed: boolean }>({ making: false, onRed: false });
