
import { supabase } from '../supabase-config.js';
import { openChat, initChat } from './chat.js';

let currentUserId = null;
let searchBound = false;
let searchTimer = null;

export async function initHome(userId) {
    currentUserId = userId;
    initChat(userId);
    await loadConversations();
    setupSearch();
}

// Fetch users through our secure database function
async function searchProfiles(query = '') {
    const { data, error } = await supabase.rpc(
        'search_profiles',
        { search_query: query }
    );

    if (error) throw error;
    return data || [];
}

// Load available users
async function loadConversations() {
    const listContainer = document.getElementById('conversations-list');
    if (!listContainer) return;

    listContainer.innerHTML =
        '<p class="loading-text">Loading chats...</p>';

    try {
        const users = await searchProfiles('');
        renderConversationList(users);
    } catch (err) {
        console.error('Error loading users:', err);
        listContainer.innerHTML =
            '<p class="error-text">Failed to load users.</p>';
    }
}

// Render user list
function renderConversationList(users) {
    const listContainer = document.getElementById('conversations-list');
    if (!listContainer) return;

    listContainer.innerHTML = '';

    if (!users.length) {
        listContainer.innerHTML =
            '<p class="empty-text">No users found. Try another search.</p>';
        return;
    }

    users.forEach(user => {
        const item = document.createElement('div');
        item.className = 'conversation-item';

        const avatar = document.createElement('div');
        avatar.className = 'avatar-placeholder';

        if (user.avatar_url) {
            const img = document.createElement('img');
            img.src = user.avatar_url;
            img.alt = '';
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';

            img.onerror = () => {
                img.remove();
                avatar.textContent =
                    (user.display_name || user.username || 'U')
                    .charAt(0).toUpperCase();
            };

            avatar.appendChild(img);
        } else {
            avatar.textContent =
                (user.display_name || user.username || 'U')
                .charAt(0).toUpperCase();
        }

        const info = document.createElement('div');
        info.className = 'conv-info';

        const name = document.createElement('h4');
        name.textContent = user.display_name || 'Unnamed';

        const handle = document.createElement('span');
        handle.textContent = '@' + (user.username || '');

        info.append(name, handle);
        item.append(avatar, info);

        item.addEventListener('click', () => {
            openChat(currentUserId, user);
        });

        listContainer.appendChild(item);
    });
}

// Setup username and display name search
function setupSearch() {
    if (searchBound) return;

    const searchInput =
        document.getElementById('user-search-input');

    if (!searchInput) return;

    searchBound = true;

    searchInput.addEventListener('input', event => {
        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {
            runSearch(event.target.value);
        }, 300);
    });
}

// Search through secure Supabase RPC
async function runSearch(raw) {
    const query = raw.trim();

    if (!query) {
        await loadConversations();
        return;
    }

    const listContainer =
        document.getElementById('conversations-list');

    if (!listContainer) return;

    listContainer.innerHTML =
        '<p class="loading-text">Searching users...</p>';

    try {
        const users = await searchProfiles(query);
        renderConversationList(users);
    } catch (err) {
        console.error('Search error:', err);

        listContainer.innerHTML =
            '<p class="error-text">Search failed. Please try again.</p>';
    }
}
