let { name, legend, options, value = $bindable(), onchange, icon, messages = [], messagesId = `${name}-msg`, children, } = $props();
function choose(next) {
    value = next;
    onchange?.(next);
}
export {};
