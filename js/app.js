
import { supabase } from '../supabase-config.js';
import { showView } from './ui.js';
import { signInWithGoogle } from './auth.js';
import { initHome } from './home.js';
import './username.js';
import './profile.js';
import './settings.js';
import './chat.js';

let activeUserId = null;
let isStarting = false;

document.getElementById('google-login-btn')
    ?.addEventListener('click', signInWithGoogle);

async function startApp() {
    if (isStarting) return;
    isStarting = true;

    try {
        showView('splash');

        const { data: { session }, error } = await supabase.auth.getSession();

console.log('OAuth session:', session);
console.log('Session error:', error);
console.log('Current URL:', window.location.href);

        if (error) throw error;

        if (!session) {
            activeUserId = null;
            showView('welcome');
            return;
        }

        const userId = session.user.id;
        activeUserId = userId;

        let { data: profile, error: profileErr } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();

        if (profileErr) throw profileErr;

        if (!profile) {
            const { data: newProf, error: insErr } = await supabase
                .from('profiles')
                .insert({ id: userId })
                .select()
                .single();

            if (insErr) throw insErr;
            profile = newProf;
        }

        if (!profile.username) {
            showView('username');
        } else if (!profile.display_name) {
            showView('profile');
        } else {
            showView('home');
            await initHome(userId);
        }

    } catch (err) {
        console.error('App start error:', err);
        activeUserId = null;
        showView('welcome');

    } finally {
        isStarting = false;
    }
}

startApp();

supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
        if (session.user.id !== activeUserId) {
            // Run outside the Supabase auth callback.
            setTimeout(() => startApp(), 0);
        }
    }

    if (event === 'SIGNED_OUT') {
        window.location.reload();
    }
});
