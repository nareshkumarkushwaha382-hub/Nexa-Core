
import { supabase } from '../supabase-config.js';
import { showView } from './ui.js';
import { initHome } from './home.js';

const profileForm = document.getElementById('profile-form');
const displayNameInput = document.getElementById('display-name-input');
const bioInput = document.getElementById('bio-input');

let isSaving = false;

profileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (isSaving) return;

    const displayName = displayNameInput.value.trim();
    const bio = bioInput.value.trim();

    if (!displayName) {
        alert('Display name is required.');
        return;
    }

    isSaving = true;

    const submitButton = profileForm.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
        const {
            data: { session },
            error: sessionError
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!session) throw new Error('No active session. Please sign in again.');

        const { data, error: updateError } = await supabase
            .from('profiles')
            .update({
                display_name: displayName,
                bio
            })
            .eq('id', session.user.id)
            .select('id')
            .maybeSingle();

        if (updateError) throw updateError;
        if (!data) throw new Error('Profile was not updated. Check your profile permissions.');

        showView('home');
        await initHome(session.user.id);

    } catch (err) {
        console.error('Error updating profile:', err);
        alert('Failed to update profile: ' + err.message);

    } finally {
        isSaving = false;
        if (submitButton) submitButton.disabled = false;
    }
});
