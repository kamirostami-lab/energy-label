let { exports } = $props();
function kind(item) {
    if (item.watermarked)
        return 'Free preview';
    return item.entitlement === 'subscription' ? 'Print-ready, on the plan' : 'Print-ready, bought';
}
export {};
