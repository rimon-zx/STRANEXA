
// =========================================
// STRANEXA V9 - COMPLETE FRONTEND
// Reply UI + Delete + Copy + Reaction + Voice
// All previous features preserved
// =========================================

const socket = io();

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const nextBtn = document.getElementById("nextBtn");
const closeBtn = document.getElementById("closeBtn");

const messages = document.getElementById("chatMessages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

const voiceBtn = document.getElementById("voiceBtn");
const voiceTimer = document.getElementById("voiceTimer");

const statusText = document.getElementById("statusText");
const statusDot = document.getElementById("statusDot");
const typingIndicator = document.getElementById("typingIndicator");
const onlineCount = document.getElementById("onlineCount");
const avatar = document.getElementById("avatar");

let connected = false;
let searching = false;
let typingTimer = null;
let currentState = "idle";
let messageCounter = 0;

const sentMessages = new Map();
const unreadMessages = new Set();
const reactionMessages = new Map();

const reactionValues = ["❤️", "😂", "😮", "😢", "👍"];

let activeMenu = null;
let replyTarget = null;


// =========================================
// VOICE VARIABLES
// =========================================

let mediaRecorder = null;
let audioStream = null;
let audioChunks = [];
let recordingTimer = null;
let recordingStart = 0;
let activePointer = null;
let voiceRoom = 0;
let requestingMic = false;
let micHeld = false;
let currentAudio = null;

const MAX_VOICE_SECONDS = 60;
const MAX_VOICE_SIZE = 5 * 1024 * 1024;


// =========================================
// DESIGN
// =========================================

const reactionStyle = document.createElement("style");

reactionStyle.textContent = `

.message {
    position: relative;
    touch-action: pan-y;
    overflow: visible !important;
    -webkit-touch-callout: none;
}

.reaction-menu {
    position: absolute;
    bottom: calc(100% + 8px);
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 170px;
    padding: 8px;
    background: #151b19;
    border: 1px solid #36594d;
    border-radius: 16px;
    box-shadow: 0 8px 25px #0009;
    animation: menuIn .18s ease;
}

@keyframes menuIn {
    from {
        opacity: 0;
        transform: translateY(6px) scale(.95);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

.sent .reaction-menu {
    right: 0;
}

.received .reaction-menu {
    left: 0;
}

.reaction-emojis {
    display: flex;
    gap: 2px;
    justify-content: space-between;
    padding-bottom: 6px;
    border-bottom: 1px solid #ffffff12;
}

.reaction-emojis button {
    border: none;
    background: transparent;
    cursor: pointer;
    font-size: 20px;
    padding: 4px;
    border-radius: 50%;
    transition: .2s;
}

.reaction-emojis button:hover {
    transform: scale(1.3);
    background: #ffffff12;
}

.message-action {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 9px 10px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #d7e9e0;
    text-align: left;
    font-size: 13px;
    cursor: pointer;
}

.message-action:hover {
    background: #ffffff10;
}

.message-action svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
}

.message-action.delete-action {
    color: #f87171;
}

.reaction-result {
    position: absolute;
    bottom: -11px;
    left: 0;
    font-size: 15px;
    cursor: pointer;
    z-index: 5;
    background: #18211e;
    border-radius: 20px;
    padding: 1px 4px;
}

/* REPLY PREVIEW ABOVE INPUT */

.reply-preview {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    margin-bottom: 8px;
    background: #10241c;
    border: 1px solid #24543e;
    border-left: 3px solid #10b981;
    border-radius: 10px;
    color: #d1fae5;
    animation: menuIn .2s ease;
}

.reply-preview-info {
    flex: 1;
    min-width: 0;
}

.reply-preview-title {
    font-size: 12px;
    font-weight: 600;
    color: #34d399;
    margin-bottom: 3px;
}

.reply-preview-text {
    font-size: 13px;
    color: #9db7aa;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.reply-close {
    border: none;
    background: transparent;
    color: #a5c4b5;
    font-size: 23px;
    cursor: pointer;
    padding: 0 5px;
}

.reply-close:hover {
    color: #fff;
}

/* REPLY INSIDE MESSAGE */

.reply-attribution {
    font-size: 12px;
    color: #aab5b0;
    margin-bottom: 6px;
    padding-left: 2px;
}

.reply-attribution strong {
    color: #d1d5db;
    font-weight: 600;
}

.quoted-message {
    padding: 7px 9px;
    margin-bottom: 7px;
    border-left: 3px solid #10b981;
    border-radius: 5px;
    background: #00000022;
    color: #a7c4b5;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
}

.quoted-message:hover {
    background: #ffffff10;
}

.quoted-message strong {
    display: block;
    color: #34d399;
    font-size: 11px;
    margin-bottom: 3px;
}

.message.deleted-message .message-content {
    color: #8c9b95;
    font-style: italic;
    font-size: 13px;
}

.message.deleted-message .message-status {
    display: none;
}

.message.highlight-message .message-content {
    box-shadow: 0 0 0 2px #10b981;
}

.stranexa-toast {
    position: fixed;
    bottom: 90px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 9999;
    padding: 10px 18px;
    border: 1px solid #285441;
    border-radius: 30px;
    background: #14241d;
    color: #d1fae5;
    font-size: 13px;
    box-shadow: 0 5px 20px #0008;
    animation: toastIn .2s ease;
}

@keyframes toastIn {
    from {
        opacity: 0;
        transform: translate(-50%, 8px);
    }
    to {
        opacity: 1;
        transform: translate(-50%, 0);
    }
}

#voiceBtn {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
}

#voiceBtn.recording {
    background: #ef4444 !important;
    color: white !important;
    transform: scale(1.12);
    box-shadow: 0 0 15px #ef444480;
}

#voiceTimer {
    color: #ef4444;
    font-size: 12px;
    font-weight: bold;
}

.voice-bubble .message-content {
    min-width: 240px;
}

.voice-message {
    display: flex !important;
    align-items: center;
    gap: 9px;
    min-width: 215px;
    touch-action: manipulation;
}

.voice-play-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border: none;
    border-radius: 50%;
    background: #10b981;
    color: #07130f;
    cursor: pointer;
    touch-action: manipulation;
}

.voice-play-btn:active {
    transform: scale(.93);
}

.voice-play-btn svg {
    width: 22px;
    height: 22px;
    pointer-events: none;
}

.voice-waveform {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 2px;
    height: 38px;
    min-width: 100px;
    cursor: pointer;
    touch-action: manipulation;
}

.voice-waveform span {
    width: 3px;
    flex: 1;
    max-width: 4px;
    border-radius: 5px;
    background: #759187;
    pointer-events: none;
}

.voice-waveform span.played {
    background: #10b981;
}

.voice-duration {
    flex-shrink: 0;
    font-size: 11px;
    color: #a8bdb5;
    min-width: 35px;
    text-align: right;
}

.voice-audio-error {
    color: #f87171;
    font-size: 11px;
    margin-top: 5px;
}

.voice-audio-error:empty {
    display: none;
}
.reply-preview[hidden] {
    display: none !important;
}
`;


document.head.appendChild(reactionStyle);


// =========================================
// ICONS
// =========================================

const actionIcons = {

    reply: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v3"/></svg>`,

    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>`,

    delete: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V3h6v3"/><path d="M10 11v5M14 11v5"/></svg>`
};


// =========================================
// REPLY PREVIEW
// =========================================

const replyPreview = document.createElement("div");

replyPreview.className = "reply-preview";
replyPreview.hidden = true;

const replyInfo = document.createElement("div");

replyInfo.className = "reply-preview-info";

const replyTitle = document.createElement("div");

replyTitle.className = "reply-preview-title";

const replyText = document.createElement("div");

replyText.className = "reply-preview-text";

const replyClose = document.createElement("button");

replyClose.type = "button";
replyClose.className = "reply-close";
replyClose.textContent = "×";
replyClose.title = "Cancel reply";

replyInfo.appendChild(replyTitle);
replyInfo.appendChild(replyText);

replyPreview.appendChild(replyInfo);
replyPreview.appendChild(replyClose);

messageForm.parentNode.insertBefore(
    replyPreview,
    messageForm
);

replyClose.addEventListener("click", clearReply);

function setReply(id) {

    const div = reactionMessages.get(id);

    if (!div || div.dataset.deleted === "true") return;

    replyTarget = {

        id: id,

        text: div.dataset.messageText,

        type: div.dataset.messageType
    };

    replyTitle.textContent =
        div.classList.contains("sent")
            ? "Replying to yourself"
            : "Replying to Stranger";

    replyText.textContent =
        replyTarget.type === "voice"
            ? "Voice message"
            : replyTarget.text;

    replyPreview.hidden = false;

    closeReactionMenu();

    messageInput.focus();
}

function clearReply() {

    replyTarget = null;

    replyPreview.hidden = true;

    replyText.textContent = "";
}


// =========================================
// TOAST
// =========================================

let toastTimer = null;

function showToast(text) {

    const old = document.querySelector(".stranexa-toast");

    if (old) old.remove();

    clearTimeout(toastTimer);

    const toast = document.createElement("div");

    toast.className = "stranexa-toast";

    toast.textContent = text;

    document.body.appendChild(toast);

    toastTimer = setTimeout(() => {

        toast.remove();

    }, 2200);
}


// =========================================
// ONLINE COUNT
// =========================================

socket.on("onlineCount", count => {
    onlineCount.textContent = count;
});


// =========================================
// STATUS
// =========================================

function updateStatus(text, state = "idle") {

    currentState = state;

    statusText.textContent = text;

    statusDot.className = "status-dot";

    avatar.classList.remove("connected");

    if (state === "searching") {
        statusDot.classList.add("searching");
    }

    if (state === "connected") {
        statusDot.classList.add("connected");
        avatar.classList.add("connected");
    }
}


// =========================================
// CHAT CONTROL
// =========================================

function enableChat() {

    messageInput.disabled = false;
    sendBtn.disabled = false;
    voiceBtn.disabled = false;
}

function disableChat() {

    voiceRoom++;

    cancelVoiceRecording();

    clearReply();

    messageInput.disabled = true;
    sendBtn.disabled = true;
    voiceBtn.disabled = true;

    messageInput.value = "";
}

function hideTyping() {
    typingIndicator.classList.remove("active");
}

function showTyping() {
    typingIndicator.classList.add("active");
}


// =========================================
// START CHAT
// =========================================

startBtn.addEventListener("click", () => {

    if (!socket.connected) {

        updateStatus("Connecting to server...", "searching");

        return;
    }

    if (connected) {

        messageInput.focus();

        document.querySelector(".chat-panel")
            .scrollIntoView({ behavior: "smooth" });

        return;
    }

    if (searching) return;

    findStranger();

    document.querySelector(".chat-panel")
        .scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
});


// =========================================
// FIND STRANGER
// =========================================

function findStranger() {

    if (!socket.connected || searching) return;

    connected = false;
    searching = true;

    clearTimeout(typingTimer);

    sentMessages.clear();
    unreadMessages.clear();
    reactionMessages.clear();

    closeReactionMenu();

    disableChat();
    hideTyping();

    messages.innerHTML = "";

    updateStatus("Searching...", "searching");

    addSystemMessage("Looking for a stranger...");

    socket.emit("findStranger");
}

socket.on("waiting", () => {

    searching = true;
    connected = false;

    disableChat();

    updateStatus("Waiting for someone...", "searching");
});

socket.on("strangerFound", () => {

    searching = false;
    connected = true;

    enableChat();
    hideTyping();

    updateStatus("Connected", "connected");

    addSystemMessage(
        "You're connected to a stranger. Say hello!"
    );

    messageInput.focus();
});


// =========================================
// SYSTEM MESSAGE
// =========================================

function addSystemMessage(text) {

    const div = document.createElement("div");

    div.className = "system-message";
    div.textContent = text;

    messages.appendChild(div);

    scrollToBottom();
}


// =========================================
// MESSAGE ID
// =========================================

function generateMessageId() {

    messageCounter++;

    return `${socket.id}-${Date.now()}-${messageCounter}`;
}


// =========================================
// ADD MESSAGE
// =========================================

function addMessage(
    text,
    type,
    id = null,
    reply = null
) {

    const div = document.createElement("div");

    div.className = `message ${type}`;

    div.dataset.messageText = text;
    div.dataset.messageType = "text";
    div.dataset.deleted = "false";

    const content = document.createElement("div");

    content.className = "message-content";

    // =====================================
    // REPLY ATTRIBUTION + QUOTED MESSAGE
    // =====================================

    if (reply && typeof reply.id === "string") {

        const original = reactionMessages.get(reply.id);

        const originalSender = original
            ? (original.classList.contains("sent") ? "You" : "Stranger")
            : (type === "sent" ? "Stranger" : "You");

        // REPLY ATTRIBUTION

        const attribution = document.createElement("div");

        attribution.className = "reply-attribution";

        const attributionText = document.createElement("span");

        attributionText.textContent =
            type === "sent"
                ? `You replied to — ${originalSender}`
                : `Stranger replied to — ${originalSender}`;

        attribution.appendChild(attributionText);

        content.appendChild(attribution);

        // QUOTED MESSAGE

        const quote = document.createElement("div");

        quote.className = "quoted-message";

        const quoteTitle = document.createElement("strong");

        quoteTitle.textContent = originalSender;

        const quoteText = document.createElement("span");

        quoteText.textContent =
            reply.type === "voice"
                ? "Voice message"
                : reply.text;

        quote.appendChild(quoteTitle);
        quote.appendChild(quoteText);

        quote.dataset.replyId = reply.id;

        quote.addEventListener("click", event => {

            event.stopPropagation();

            const target =
                reactionMessages.get(reply.id);

            if (!target) return;

            target.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            target.classList.add("highlight-message");

            setTimeout(() => {

                target.classList.remove("highlight-message");

            }, 1400);
        });

        content.appendChild(quote);
    }

    const textNode = document.createElement("span");

    textNode.className = "message-text";

    textNode.textContent = text;

    content.appendChild(textNode);

    const time = document.createElement("span");

    time.className = "message-time";

    time.textContent = new Date().toLocaleTimeString(
        [],
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );

    div.appendChild(content);
    div.appendChild(time);

    div.addEventListener("click", event => {

        if (event.target.closest(
            ".voice-message, .reaction-menu, .reaction-result, .quoted-message"
        )) return;

        div.classList.toggle("show-time");

        scrollToBottom();
    });

    if (type === "sent" && id) {

        const status = document.createElement("span");

        status.className = "message-status";
        status.dataset.status = "pending";
        status.title = "Sending";

        div.appendChild(status);

        sentMessages.set(id, status);
    }

    if (id) {
        setupReaction(div, id);
    }

    messages.appendChild(div);

    scrollToBottom();

    return div;
}


// =========================================
// MESSAGE ACTION MENU
// =========================================

function closeReactionMenu() {

    if (activeMenu) {

        activeMenu.remove();

        activeMenu = null;
    }
}

function createActionButton(
    label,
    icon,
    callback,
    extraClass = ""
) {

    const button = document.createElement("button");

    button.type = "button";

    button.className = `message-action ${extraClass}`;

    button.innerHTML = icon;

    const text = document.createElement("span");

    text.textContent = label;

    button.appendChild(text);

    button.addEventListener("pointerdown", event => {

        event.stopPropagation();
    });

    button.addEventListener("click", event => {

        event.preventDefault();
        event.stopPropagation();

        callback();
    });

    return button;
}

function openMessageMenu(div, id) {

    if (div.dataset.deleted === "true") return;

    closeReactionMenu();

    const menu = document.createElement("div");

    menu.className = "reaction-menu";

    const emojis = document.createElement("div");

    emojis.className = "reaction-emojis";

    reactionValues.forEach(emoji => {

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = emoji;

        button.addEventListener("pointerdown", event => {

            event.stopPropagation();
        });

        button.addEventListener("click", event => {

            event.preventDefault();
            event.stopPropagation();

            socket.emit("messageReaction", {

                id: id,
                emoji: emoji
            });

            closeReactionMenu();
        });

        emojis.appendChild(button);
    });

    menu.appendChild(emojis);

    // REPLY

    menu.appendChild(

        createActionButton(
            "Reply",
            actionIcons.reply,
            () => setReply(id)
        )
    );

    // COPY TEXT ONLY

    if (div.dataset.messageType === "text") {

        menu.appendChild(

            createActionButton(
                "Copy",
                actionIcons.copy,
                () => copyMessage(id)
            )
        );
    }

    // DELETE OWN MESSAGE ONLY

    if (div.classList.contains("sent")) {

        menu.appendChild(

            createActionButton(
                "Delete for everyone",
                actionIcons.delete,
                () => deleteMessage(id),
                "delete-action"
            )
        );
    }

    div.appendChild(menu);

    activeMenu = menu;
}

function setupReaction(div, id) {

    reactionMessages.set(id, div);

    let timer = null;
    let held = false;
    let startX = 0;
    let startY = 0;

    function cancelPress() {

        clearTimeout(timer);

        timer = null;
    }

    div.addEventListener("pointerdown", event => {

        if (div.dataset.deleted === "true") return;

        if (event.target.closest(
            ".reaction-menu, .reaction-result, .voice-play-btn, .voice-waveform, .quoted-message"
        )) return;

        if (
            event.pointerType === "mouse" &&
            event.button !== 0
        ) return;

        cancelPress();

        held = false;

        startX = event.clientX;
        startY = event.clientY;

        timer = setTimeout(() => {

            held = true;

            openMessageMenu(div, id);

        }, 500);
    });

    div.addEventListener("pointermove", event => {

        const movedX = Math.abs(event.clientX - startX);
        const movedY = Math.abs(event.clientY - startY);

        if (movedX > 10 || movedY > 10) {
            cancelPress();
        }
    });

    div.addEventListener("pointerup", cancelPress);

    div.addEventListener("pointercancel", cancelPress);

    div.addEventListener("pointerleave", cancelPress);

    div.addEventListener("contextmenu", event => {

        if (event.target.closest(
            ".voice-play-btn, .voice-waveform"
        )) return;

        event.preventDefault();
    });

    div.addEventListener("click", event => {

        if (event.target.closest(
            ".reaction-menu, .reaction-result, .voice-play-btn, .voice-waveform, .quoted-message"
        )) return;

        if (held) {

            event.preventDefault();
            event.stopImmediatePropagation();

            held = false;
        }

    }, true);
}


// =========================================
// COPY MESSAGE
// =========================================

async function copyMessage(id) {

    const div = reactionMessages.get(id);

    if (
        !div ||
        div.dataset.deleted === "true" ||
        div.dataset.messageType !== "text"
    ) return;

    const text = div.dataset.messageText;

    try {

        if (
            navigator.clipboard &&
            navigator.clipboard.writeText
        ) {

            await navigator.clipboard.writeText(text);

        } else {

            const textarea = document.createElement("textarea");

            textarea.value = text;

            textarea.style.position = "fixed";
            textarea.style.opacity = "0";

            document.body.appendChild(textarea);

            textarea.select();

            const copied = document.execCommand("copy");

            textarea.remove();

            if (!copied) {
                throw new Error("Copy failed");
            }
        }

        showToast("Message copied");

    } catch (error) {

        console.error("Copy error:", error);

        showToast("Could not copy message");
    }

    closeReactionMenu();
}


// =========================================
// DELETE MESSAGE
// =========================================

function deleteMessage(id) {

    const div = reactionMessages.get(id);

    if (
        !connected ||
        !socket.connected ||
        !div ||
        !div.classList.contains("sent") ||
        div.dataset.deleted === "true"
    ) return;

    socket.emit("deleteMessage", id);

    closeReactionMenu();
}

socket.on("messageDeleted", data => {

    if (!data || typeof data.id !== "string") return;

    const div = reactionMessages.get(data.id);

    if (!div) return;

    div.dataset.deleted = "true";

    div.dataset.messageText = "";

    div.classList.add("deleted-message");

    const content = div.querySelector(".message-content");

    content.textContent = "This message was deleted.";

    const reaction = div.querySelector(".reaction-result");

    if (reaction) reaction.remove();

    const status = div.querySelector(".message-status");

    if (status) status.remove();

    sentMessages.delete(data.id);

    unreadMessages.delete(data.id);

    if (
        replyTarget &&
        replyTarget.id === data.id
    ) {

        clearReply();
    }

    document.querySelectorAll(".quoted-message").forEach(quote => {

        if (quote.dataset.replyId === data.id) {

            const text = quote.querySelector("span");

            if (text) {

                text.textContent = "This message was deleted.";
            }
        }
    });

    closeReactionMenu();

    scrollToBottom();
});


// =========================================
// REACTION
// =========================================

function showReaction(id, emoji) {

    const div = reactionMessages.get(id);

    if (
        !div ||
        div.dataset.deleted === "true"
    ) return;

    let result = div.querySelector(".reaction-result");

    if (!result) {

        result = document.createElement("span");

        result.className = "reaction-result";

        div.appendChild(result);
    }

    result.textContent = emoji || "";

    result.style.display = emoji
        ? "block"
        : "none";
}

socket.on("messageReaction", data => {

    if (!data || !data.id) return;

    showReaction(data.id, data.emoji);
});

document.addEventListener("pointerdown", event => {

    if (
        activeMenu &&
        !event.target.closest(".reaction-menu")
    ) {

        closeReactionMenu();
    }
});


// =========================================
// MESSAGE STATUS
// =========================================

function updateMessageStatus(id, state) {

    const status = sentMessages.get(id);

    if (!status) return;

    const levels = {

        pending: 0,
        sent: 1,
        delivered: 2,
        seen: 3
    };

    if (
        levels[state] === undefined ||
        levels[state] < levels[status.dataset.status]
    ) return;

    status.dataset.status = state;

    status.classList.remove(
        "sent-status",
        "delivered",
        "seen"
    );

    if (state === "sent") {

        status.classList.add("sent-status");
        status.title = "Sent";
    }

    if (state === "delivered") {

        status.classList.add("delivered");
        status.title = "Delivered";
    }

    if (state === "seen") {

        status.classList.add("seen");
        status.title = "Seen";
    }
}


// =========================================
// SEND TEXT + REPLY
// =========================================

messageForm.addEventListener("submit", event => {

    event.preventDefault();

    if (!connected || !socket.connected) return;

    const text = messageInput.value.trim();

    if (!text) return;

    const id = generateMessageId();

    const reply = replyTarget
        ? { ...replyTarget }
        : null;

    addMessage(
        text,
        "sent",
        id,
        reply
    );

    socket.emit("sendMessage", {

        id: id,
        text: text,
        reply: reply
    });

    clearReply();

    messageInput.value = "";

    clearTimeout(typingTimer);

    socket.emit("typing", false);

    messageInput.focus();
});


// =========================================
// RECEIVE TEXT + REPLY
// =========================================

socket.on("receiveMessage", message => {

    if (!connected) return;

    if (
        !message ||
        typeof message.text !== "string" ||
        typeof message.id !== "string"
    ) return;

    hideTyping();

    addMessage(

        message.text,
        "received",
        message.id,
        message.reply || null
    );

    socket.emit("messageDelivered", message.id);

    unreadMessages.add(message.id);

    markMessagesSeen();
});


// =========================================
// VOICE TIME
// =========================================

function formatVoiceTime(seconds) {

    seconds = Math.max(0, Math.floor(seconds));

    const minutes = Math.floor(seconds / 60);

    const remaining = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remaining).padStart(2, "0")
    );
}


// =========================================
// RECORDING UI
// =========================================

function updateVoiceTimer() {

    const elapsed =
        (Date.now() - recordingStart) / 1000;

    voiceTimer.textContent = formatVoiceTime(elapsed);

    if (elapsed >= MAX_VOICE_SECONDS) {

        stopVoiceRecording(true);
    }
}

function resetVoiceUI() {

    clearInterval(recordingTimer);

    recordingTimer = null;

    voiceBtn.classList.remove("recording");

    voiceTimer.hidden = true;

    voiceTimer.textContent = "00:00";

    activePointer = null;
    micHeld = false;
}

function stopMicrophone(stream) {

    if (!stream) return;

    stream.getTracks().forEach(track => {

        track.stop();
    });
}


// =========================================
// START VOICE RECORDING
// =========================================

async function startVoiceRecording() {

    if (
        !connected ||
        !socket.connected ||
        requestingMic ||
        mediaRecorder
    ) return;

    if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia ||
        typeof MediaRecorder === "undefined"
    ) {

        addSystemMessage(
            "Microphone requires localhost or HTTPS."
        );

        resetVoiceUI();

        return;
    }

    requestingMic = true;

    const roomAtStart = voiceRoom;

    let stream = null;

    try {

        stream = await navigator.mediaDevices.getUserMedia({

            audio: {

                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        });

        if (
            !connected ||
            !socket.connected ||
            roomAtStart !== voiceRoom ||
            !micHeld
        ) {

            stopMicrophone(stream);

            if (
                connected &&
                roomAtStart === voiceRoom
            ) {

                addSystemMessage(
                    "Microphone ready. Hold the mic again to record."
                );
            }

            return;
        }

        const formats = [

            "audio/webm;codecs=opus",
            "audio/ogg;codecs=opus",
            "audio/mp4",
            "audio/webm"
        ];

        const supportedType = formats.find(type =>

            MediaRecorder.isTypeSupported(type)
        );

        const recorder = supportedType

            ? new MediaRecorder(stream, {

                mimeType: supportedType,
                audioBitsPerSecond: 64000
            })

            : new MediaRecorder(stream);

        const chunks = [];

        mediaRecorder = recorder;
        audioStream = stream;
        audioChunks = chunks;

        recorder.voiceCancel = false;
        recorder.voiceDuration = 0;
        recorder.voiceRoom = roomAtStart;

        let finished = false;

        recorder.addEventListener("dataavailable", event => {

            if (
                event.data &&
                event.data.size > 0
            ) {

                chunks.push(event.data);

                console.log(

                    "Voice chunk:",
                    event.data.size,
                    "bytes"
                );
            }
        });

        recorder.addEventListener("error", event => {

            recorder.voiceCancel = true;

            console.error("Recorder error:", event);

            addSystemMessage("Voice recording failed.");

            if (recorder.state !== "inactive") {

                recorder.stop();
            }
        });

        recorder.addEventListener("stop", async () => {

            if (finished) return;

            finished = true;

            stopMicrophone(stream);

            if (mediaRecorder === recorder) {

                mediaRecorder = null;
                audioStream = null;
                audioChunks = [];

                resetVoiceUI();
            }

            if (
                recorder.voiceCancel ||
                roomAtStart !== voiceRoom ||
                !connected ||
                !socket.connected
            ) return;

            const duration = recorder.voiceDuration;

            if (duration < 0.5) {

                addSystemMessage(
                    "Voice too short. Hold the mic longer."
                );

                return;
            }

            const mimeType =

                recorder.mimeType ||
                supportedType ||
                "audio/webm";

            const blob = new Blob(chunks, {

                type: mimeType
            });

            console.log(

                "Final voice size:",
                blob.size,
                "bytes",
                "Duration:",
                duration,
                "Type:",
                mimeType
            );

            if (blob.size < 1000) {

                addSystemMessage(
                    `Recording failed: only ${blob.size} bytes. Try again.`
                );

                return;
            }

            if (blob.size > MAX_VOICE_SIZE) {

                addSystemMessage(
                    "Voice message is too large."
                );

                return;
            }

            try {

                const audioBuffer =
                    await blob.arrayBuffer();

                if (
                    roomAtStart !== voiceRoom ||
                    !connected ||
                    !socket.connected
                ) return;

                const id = generateMessageId();

                addVoiceMessage(

                    blob,
                    "sent",
                    id,
                    duration
                );

                socket.emit("sendVoice", {

                    id: id,
                    audio: audioBuffer,
                    duration: duration,
                    mimeType: mimeType
                });

                console.log(

                    "Voice sent:",
                    audioBuffer.byteLength,
                    "bytes"
                );

            } catch (error) {

                console.error(
                    "Voice processing error:",
                    error
                );

                addSystemMessage(
                    "Could not process voice message."
                );
            }
        });

        recorder.start(250);

        recordingStart = Date.now();

        voiceBtn.classList.add("recording");

        voiceTimer.hidden = false;

        voiceTimer.textContent = "00:00";

        recordingTimer = setInterval(

            updateVoiceTimer,
            100
        );

        console.log(

            "Voice recording started:",
            recorder.mimeType
        );

    } catch (error) {

        stopMicrophone(stream);

        console.error("Microphone error:", error);

        if (
            error.name === "NotAllowedError" ||
            error.name === "SecurityError"
        ) {

            addSystemMessage(
                "Microphone permission denied. Allow microphone in browser settings."
            );

        } else if (error.name === "NotFoundError") {

            addSystemMessage(
                "No microphone found."
            );

        } else {

            addSystemMessage(
                "Microphone error: " + error.message
            );
        }

        resetVoiceUI();

    } finally {

        requestingMic = false;
    }
}


// =========================================
// STOP RECORDING
// =========================================

function stopVoiceRecording(send = true) {

    const recorder = mediaRecorder;

    if (!recorder) {

        micHeld = false;

        return;
    }

    if (recorder.state === "inactive") {

        return;
    }

    recorder.voiceDuration = Math.min(

        MAX_VOICE_SECONDS,

        (Date.now() - recordingStart) / 1000
    );

    recorder.voiceCancel = !send;

    clearInterval(recordingTimer);

    recordingTimer = null;

    voiceBtn.classList.remove("recording");

    voiceTimer.hidden = true;

    micHeld = false;

    try {

        recorder.stop();

    } catch (error) {

        console.error("Recording stop error:", error);

        stopMicrophone(audioStream);

        mediaRecorder = null;
        audioStream = null;

        resetVoiceUI();
    }
}

function cancelVoiceRecording() {

    micHeld = false;

    if (mediaRecorder) {

        stopVoiceRecording(false);

    } else {

        resetVoiceUI();
    }
}


// =========================================
// MIC HOLD TO RECORD
// =========================================

voiceBtn.addEventListener("pointerdown", event => {

    if (
        voiceBtn.disabled ||
        !connected ||
        !socket.connected
    ) return;

    if (
        event.pointerType === "mouse" &&
        event.button !== 0
    ) return;

    if (
        activePointer !== null ||
        requestingMic ||
        mediaRecorder
    ) return;

    event.preventDefault();

    activePointer = event.pointerId;

    micHeld = true;

    try {

        voiceBtn.setPointerCapture(event.pointerId);

    } catch (error) {

        console.log(error);
    }

    startVoiceRecording();
});

voiceBtn.addEventListener("pointerup", event => {

    if (
        event.pointerId !== activePointer
    ) return;

    event.preventDefault();

    activePointer = null;

    micHeld = false;

    stopVoiceRecording(true);
});

voiceBtn.addEventListener("pointercancel", event => {

    if (
        event.pointerId !== activePointer
    ) return;

    activePointer = null;

    micHeld = false;

    stopVoiceRecording(false);
});

voiceBtn.addEventListener("contextmenu", event => {

    event.preventDefault();
});


// =========================================
// VOICE PLAYER
// =========================================

function addVoiceMessage(

    blob,
    type,
    id,
    duration

) {

    const div = addMessage(

        "",
        type,
        id
    );

    div.classList.add("voice-bubble");

    div.dataset.messageType = "voice";

    div.dataset.messageText = "Voice message";

    const content = div.querySelector(".message-content");

    const voice = document.createElement("div");

    voice.className = "voice-message";

    const playBtn = document.createElement("button");

    playBtn.type = "button";

    playBtn.className = "voice-play-btn";

    const playIcon = `

        <svg viewBox="0 0 24 24" fill="currentColor">

            <path d="M8 5v14l11-7z"/>

        </svg>
    `;

    const pauseIcon = `

        <svg viewBox="0 0 24 24" fill="currentColor">

            <path d="M6 5h4v14H6z"/>

            <path d="M14 5h4v14h-4z"/>

        </svg>
    `;

    playBtn.innerHTML = playIcon;

    playBtn.setAttribute("aria-label", "Play voice");

    const waveform = document.createElement("div");

    waveform.className = "voice-waveform";

    const bars = [];

    for (let i = 0; i < 28; i++) {

        const bar = document.createElement("span");

        const height = Math.round(

            8 +

            Math.abs(

                Math.sin(i * 1.7) *
                Math.cos(i * 0.8)

            ) * 24
        );

        bar.style.height = height + "px";

        waveform.appendChild(bar);

        bars.push(bar);
    }

    const durationText = document.createElement("span");

    durationText.className = "voice-duration";

    durationText.textContent =
        formatVoiceTime(duration);

    const audio = document.createElement("audio");

    const audioURL = URL.createObjectURL(blob);

    audio.preload = "metadata";

    audio.hidden = true;

    audio.volume = 1;

    audio.src = audioURL;

    const errorText = document.createElement("div");

    errorText.className = "voice-audio-error";

    voice.appendChild(playBtn);

    voice.appendChild(waveform);

    voice.appendChild(durationText);

    voice.appendChild(audio);

    content.appendChild(voice);

    content.appendChild(errorText);

    playBtn.addEventListener("click", async event => {

        event.preventDefault();

        event.stopPropagation();

        if (!audio.paused) {

            audio.pause();

            return;
        }

        try {

            if (
                currentAudio &&
                currentAudio !== audio
            ) {

                currentAudio.pause();
            }

            currentAudio = audio;

            errorText.textContent = "";

            if (audio.ended) {

                audio.currentTime = 0;
            }

            await audio.play();

        } catch (error) {

            console.error(
                "Voice playback error:",
                error
            );

            if (error.name !== "AbortError") {

                errorText.textContent =
                    "Audio could not play.";
            }
        }
    });

    audio.addEventListener("play", () => {

        playBtn.innerHTML = pauseIcon;

        playBtn.setAttribute(
            "aria-label",
            "Pause voice"
        );

        errorText.textContent = "";
    });

    audio.addEventListener("pause", () => {

        playBtn.innerHTML = playIcon;

        playBtn.setAttribute(
            "aria-label",
            "Play voice"
        );
    });

    audio.addEventListener("timeupdate", () => {

        const total =

            Number.isFinite(audio.duration) &&
            audio.duration > 0

                ? audio.duration

                : duration;

        const progress = Math.max(

            0,

            Math.min(

                1,
                audio.currentTime / total
            )
        );

        bars.forEach((bar, index) => {

            bar.classList.toggle(

                "played",

                index < progress * bars.length
            );
        });

        durationText.textContent = formatVoiceTime(

            Math.max(

                0,
                total - audio.currentTime
            )
        );
    });

    waveform.addEventListener("click", event => {

        event.preventDefault();

        event.stopPropagation();

        const total =

            Number.isFinite(audio.duration) &&
            audio.duration > 0

                ? audio.duration

                : duration;

        const rect =
            waveform.getBoundingClientRect();

        if (!rect.width) return;

        const position = Math.max(

            0,

            Math.min(

                1,

                (event.clientX - rect.left) /
                rect.width
            )
        );

        try {

            audio.currentTime = position * total;

        } catch (error) {

            console.log("Voice seek error:", error);
        }
    });

    audio.addEventListener("ended", () => {

        playBtn.innerHTML = playIcon;

        bars.forEach(bar => {

            bar.classList.remove("played");
        });

        durationText.textContent =
            formatVoiceTime(duration);
    });

    audio.addEventListener("error", () => {

        console.error(

            "Audio file error:",
            audio.error,
            "Size:",
            blob.size,
            "Type:",
            blob.type
        );

        errorText.textContent =
            "Audio format or playback error.";
    });

    const observer = new MutationObserver(() => {

        if (!div.isConnected) {

            audio.pause();

            if (currentAudio === audio) {

                currentAudio = null;
            }

            audio.removeAttribute("src");

            URL.revokeObjectURL(audioURL);

            observer.disconnect();
        }
    });

    observer.observe(messages, {

        childList: true,

        subtree: true
    });

    scrollToBottom();

    return div;
}


// =========================================
// RECEIVE VOICE
// =========================================

socket.on("receiveVoice", voice => {

    if (!connected) return;

    if (
        !voice ||
        typeof voice.id !== "string" ||
        !voice.audio ||
        typeof voice.duration !== "number" ||
        !Number.isFinite(voice.duration) ||
        voice.duration <= 0 ||
        typeof voice.mimeType !== "string"
    ) return;

    try {

        let audioData = voice.audio;

        if (
            audioData.type === "Buffer" &&
            Array.isArray(audioData.data)
        ) {

            audioData =
                new Uint8Array(audioData.data);

        } else if (Array.isArray(audioData)) {

            audioData =
                new Uint8Array(audioData);
        }

        const blob = new Blob([audioData], {

            type: voice.mimeType
        });

        console.log(

            "Received voice:",
            blob.size,
            "bytes",
            blob.type
        );

        if (
            blob.size < 1000 ||
            blob.size > MAX_VOICE_SIZE
        ) {

            addSystemMessage(
                "Received invalid voice data."
            );

            return;
        }

        hideTyping();

        addVoiceMessage(

            blob,
            "received",
            voice.id,
            voice.duration
        );

        socket.emit(

            "messageDelivered",
            voice.id
        );

        unreadMessages.add(voice.id);

        markMessagesSeen();

    } catch (error) {

        console.error(

            "Received voice error:",
            error
        );

        addSystemMessage(
            "Could not open received voice message."
        );
    }
});


// =========================================
// VOICE ERROR
// =========================================

socket.on("voiceError", data => {

    if (data && data.id) {

        const status =
            sentMessages.get(data.id);

        if (status) {

            status.title = "Voice sending failed";

            status.style.background = "#ef4444";
        }
    }

    addSystemMessage(
        "Server rejected the voice message."
    );
});


// =========================================
// MESSAGE SEEN
// =========================================

function markMessagesSeen() {

    if (
        !connected ||
        !socket.connected ||
        document.visibilityState !== "visible" ||
        !document.hasFocus()
    ) return;

    unreadMessages.forEach(id => {

        socket.emit("messageSeen", id);
    });

    unreadMessages.clear();
}

socket.on("messageStatus", data => {

    if (!data) return;

    updateMessageStatus(

        data.id,
        data.status
    );
});


// =========================================
// USER TYPING
// =========================================

messageInput.addEventListener("input", () => {

    if (!connected) return;

    clearTimeout(typingTimer);

    if (!messageInput.value.trim()) {

        socket.emit("typing", false);

        return;
    }

    socket.emit("typing", true);

    typingTimer = setTimeout(() => {

        socket.emit("typing", false);

    }, 1000);
});

socket.on("typing", isTyping => {

    if (!connected) {

        hideTyping();

        return;
    }

    if (isTyping) {

        showTyping();

    } else {

        hideTyping();
    }
});


// =========================================
// STRANGER DISCONNECTED
// =========================================

socket.on("strangerLeft", () => {

    connected = false;

    searching = false;

    clearTimeout(typingTimer);

    unreadMessages.clear();

    closeReactionMenu();

    disableChat();

    hideTyping();

    updateStatus("Stranger disconnected");

    addSystemMessage(
        "The stranger has left the conversation."
    );
});


// =========================================
// NEXT STRANGER
// =========================================

nextBtn.addEventListener("click", () => {

    if (!socket.connected) {

        updateStatus("Server disconnected");

        return;
    }

    clearTimeout(typingTimer);

    if (connected) {

        socket.emit("typing", false);
    }

    socket.emit("leaveChat");

    connected = false;

    searching = false;

    findStranger();
});


// =========================================
// STOP CHAT
// =========================================

stopBtn.addEventListener("click", () => {

    if (!connected && !searching) return;

    clearTimeout(typingTimer);

    socket.emit("leaveChat");

    connected = false;

    searching = false;

    unreadMessages.clear();

    closeReactionMenu();

    disableChat();

    hideTyping();

    updateStatus("Chat stopped");

    addSystemMessage(
        "You stopped the conversation."
    );
});


// =========================================
// CLOSE CHAT
// =========================================

closeBtn.addEventListener("click", () => {

    clearTimeout(typingTimer);

    socket.emit("leaveChat");

    connected = false;

    searching = false;

    sentMessages.clear();

    unreadMessages.clear();

    reactionMessages.clear();

    closeReactionMenu();

    disableChat();

    hideTyping();

    messages.innerHTML = "";

    updateStatus("Ready to explore");

    document.querySelector(".welcome-panel")

        .scrollIntoView({

            behavior: "smooth",

            block: "start"
        });
});


// =========================================
// AUTO SCROLL
// =========================================

function scrollToBottom() {

    messages.scrollTop = messages.scrollHeight;
}


// =========================================
// TAB FOCUS
// =========================================

document.addEventListener(

    "visibilitychange",

    markMessagesSeen
);

window.addEventListener(

    "focus",

    markMessagesSeen
);


// =========================================
// SERVER CONNECTION
// =========================================

socket.on("connect", () => {

    connected = false;

    searching = false;

    disableChat();

    hideTyping();

    updateStatus("Ready to explore");

    console.log(

        "Connected to STRANEXA V9 frontend"
    );
});

socket.on("disconnect", () => {

    connected = false;

    searching = false;

    clearTimeout(typingTimer);

    unreadMessages.clear();

    closeReactionMenu();

    disableChat();

    hideTyping();

    updateStatus("Server disconnected");

    onlineCount.textContent = "0";

    addSystemMessage(
        "Connection to server was lost."
    );
});


// =========================================
// INITIAL STATE
// =========================================

disableChat();

hideTyping();

updateStatus("Ready to explore");

console.log("STRANEXA V9 loaded successfully");
