import { tick } from 'svelte';
import { api } from '$lib/account';
let email = $state('');
let sending = $state(false);
let sentTo = $state(null);
let minutes = $state(15);
let fieldError = $state(null);
let error = $state(null);
let input = $state(null);
let sentHeading = $state(null);
async function requestLink(event) {
    event.preventDefault();
    fieldError = null;
    error = null;
    if (email.trim() === '') {
        fieldError = 'Enter your email address.';
        input?.focus();
        return;
    }
    sending = true;
    try {
        const res = await api('auth/request', {
            method: 'POST',
            body: { email },
        });
        if (res.ok) {
            sentTo = email.trim();
            minutes = res.data?.expiresInMinutes ?? minutes;
            await tick();
            sentHeading?.focus();
        }
        else if (res.data?.error === 'invalid_email') {
            fieldError = res.data.message ?? 'Enter a valid email address.';
            input?.focus();
        }
        else {
            error = res.data?.message ?? 'The sign-in link could not be sent. Try again.';
        }
    }
    catch {
        error = 'The sign-in link could not be sent. Check your connection and try again.';
    }
    finally {
        sending = false;
    }
}
