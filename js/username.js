
import { supabase } from '../supabase-config.js';
import { showView } from './ui.js';

const usernameForm = document.getElementById('username-form');
const usernameInput = document.getElementById('username-input');

let isSaving = false;

usernameForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (isSaving) return;

    const username = usernameInput.value.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        alert('Username must be 3–24 characters: letters, numbers, underscores only.');
        return;
    }

    isSaving = true;

    const submitButton = usernameForm.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
        const {
            data: { session },
            error: sessionError
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!session) throw new Error('No active session. Please sign in again.');

        const { data: available, error: checkError } = await supabase
            .rpc('check_username_available', {
                requested_username: username
            });

        if (checkError) throw checkError;

        if (!available) {
            alert('This username is already taken. Please choose another one.');
            return;
        }

        const { error: updateError } = await supabase
            .from('profiles')
            .update({ username })
            .eq('id', session.user.id);

        if (updateError) {
            if (updateError.code === '23505') {
                alert('This username is already taken. Please choose another one.');
                return;
            }
            throw updateError;
        }

        showView('profile');

    } catch (err) {
        console.error('Username save error:', err);
        alert('Failed to save username: ' + err.message);

    } finally {
        isSaving = false;
        if (submitButton) submitButton.disabled = false;
    }
});
