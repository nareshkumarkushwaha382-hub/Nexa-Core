
import { supabase } from '../supabase-config.js';
import { escapeHTML } from './ui.js';

let incomingChannel = null;
let currentUserId = null;
let activeRecipient = null;

let renderedIds = new Set();
let messageStore = new Map();

// Initialize chat and realtime listener
export function initChat(userId) {
    currentUserId = userId;

    if (incomingChannel) {
        supabase.removeChannel(incomingChannel);
    }

    incomingChannel = supabase
        .channel(`inbox_${userId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'chat_messages',
                filter: `receiver_id=eq.${userId}`
            },
            (payload) => {
                const message = payload.new;

                if (
                    activeRecipient &&
                    message.sender_id === activeRecipient.id
                ) {
                    appendMessageToDOM(message);
                    scrollToBottom();
                }
            }
        )
        .subscribe((status) => {
            console.log('Nexa chat realtime:', status);
        });
}

// Open a conversation
export async function openChat(senderId, recipient) {
    currentUserId = senderId;
    activeRecipient = recipient;

    renderedIds = new Set();
    messageStore = new Map();

    document.getElementById('no-chat-selected')
        ?.classList.add('hidden');

    document.getElementById('active-chat-container')
        ?.classList.remove('hidden');

    document.querySelector('.app-layout')
        ?.classList.add('chat-open');

    const headerName =
        document.getElementById('chat-header-name');

    const headerUsername =
        document.getElementById('chat-header-username');

    if (headerName) {
        headerName.textContent =
            recipient.display_name || 'User';
    }

    if (headerUsername) {
        headerUsername.textContent =
            '@' + (recipient.username || '');
    }

    await loadMessages(recipient);

    document.getElementById('message-input')?.focus();
}

// Load messages from the correct table
async function loadMessages(recipient) {
    const container =
        document.getElementById('messages-container');

    if (!container) return;

    container.innerHTML =
        '<p class="loading-text">Loading history...</p>';

    const me = currentUserId;

    try {
        const { data: messages, error } = await supabase
            .from('chat_messages')
            .select('*')
            .or(
                `and(sender_id.eq.${me},receiver_id.eq.${recipient.id}),and(sender_id.eq.${recipient.id},receiver_id.eq.${me})`
            )
            .order('created_at', { ascending: true })
            .limit(500);

        if (error) throw error;

        // Prevent an older request from replacing a newer chat
        if (
            !activeRecipient ||
            activeRecipient.id !== recipient.id
        ) {
            return;
        }

        // Preserve realtime messages received during loading
        (messages || []).forEach(msg => {
            storeMessage(msg);
        });

        renderMessages();
        scrollToBottom();

    } catch (err) {
        console.error('Error loading messages:', err);

        if (
            activeRecipient &&
            activeRecipient.id === recipient.id
        ) {
            container.innerHTML =
                '<p class="error-text">Failed to load chat history.</p>';
        }
    }
}

// Store messages and prevent duplicates
function storeMessage(msg) {
    if (msg.id == null) return;

    const id = String(msg.id);

    if (renderedIds.has(id)) return;

    renderedIds.add(id);
    messageStore.set(id, msg);
}

// Render messages in chronological order
function renderMessages() {
    const container =
        document.getElementById('messages-container');

    if (!container) return;

    const messages = Array.from(messageStore.values());

    messages.sort((a, b) =>
        new Date(a.created_at) - new Date(b.created_at)
    );

    container.innerHTML = '';

    if (!messages.length) {
        container.innerHTML =
            '<p class="empty-text">No messages yet. Say hello!</p>';
        return;
    }

    messages.forEach(msg => {
        const isMe = msg.sender_id === currentUserId;

        const msgDiv = document.createElement('div');

        msgDiv.className =
            `message-bubble ${isMe ? 'sent' : 'received'}`;

        const time = new Date(msg.created_at)
            .toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
            });

        msgDiv.innerHTML = `
            <p>${escapeHTML(msg.content || '')}</p>
            <span class="timestamp">${escapeHTML(time)}</span>
        `;

        container.appendChild(msgDiv);
    });
}

// Add incoming or newly sent message
function appendMessageToDOM(msg) {
    if (
        !activeRecipient ||
        !(
            (msg.sender_id === currentUserId &&
             msg.receiver_id === activeRecipient.id) ||
            (msg.sender_id === activeRecipient.id &&
             msg.receiver_id === currentUserId)
        )
    ) {
        return;
    }

    storeMessage(msg);
    renderMessages();
}

// Send a message
document.getElementById('message-form')
    ?.addEventListener('submit', async (e) => {

        e.preventDefault();

        const input =
            document.getElementById('message-input');

        if (!input) return;

        const content = input.value.trim();

        if (
            !content ||
            !activeRecipient ||
            !currentUserId
        ) {
            return;
        }

        const senderId = currentUserId;
        const recipientId = activeRecipient.id;

        input.value = '';

        try {
            const { data, error } = await supabase
                .from('chat_messages')
                .insert({
                    sender_id: senderId,
                    receiver_id: recipientId,
                    content: content
                })
                .select()
                .single();

            if (error) throw error;

            // Only display in the same conversation
            if (
                currentUserId === senderId &&
                activeRecipient?.id === recipientId
            ) {
                appendMessageToDOM(data);
                scrollToBottom();
            }

        } catch (err) {
            console.error('Error sending message:', err);

            if (input.value.trim() === '') {
                input.value = content;
            }

            alert('Failed to send message. Please try again.');
        }
    });

// Mobile back button
document.getElementById('chat-back-btn')
    ?.addEventListener('click', () => {
        document.querySelector('.app-layout')
            ?.classList.remove('chat-open');
    });

// Scroll to latest message
function scrollToBottom() {
    const container =
        document.getElementById('messages-container');

    if (container) {
        container.scrollTop = container.scrollHeight;
    }
}
