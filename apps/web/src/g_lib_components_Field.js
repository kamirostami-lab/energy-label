let { id, label, value = $bindable(), unit = '', text = false, messages = [], messagesId = `${id}-msg`, children, ...rest } = $props();
const wrong = $derived(messages.some((message) => message.severity === 'block'));
const described = $derived([unit && `${id}-unit`, children && `${id}-hint`, messagesId].filter(Boolean).join(' '));
export {};
