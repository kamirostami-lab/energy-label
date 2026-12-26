let { config, example, price, selling, onchoose } = $props();
// All six are drawn at one scale.
const SPACE = { halfWidth: 56, height: 300 };
const intro = $derived.by(() => {
    const from = new Date(`${config.complianceDate}T00:00:00Z`).toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
    return (`Alcoholic drinks packaged from ${from} must carry this statement in Australia and New Zealand. ` +
        'Enter three numbers about your drink. Energy Panel draws the statement in the format the ' +
        'Food Standards Code sets, ready for your printer.');
});
function choose(event, id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return; // a new tab
    event.preventDefault();
    onchoose(id);
}
export {};
