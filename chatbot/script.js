const API_URL = "http://localhost:3000/chat";

// State
let conversationHistory = [];
let chatSessions = [];
let currentSessionId = null;
let isLoading = false;

// ── DOM helpers ──────────────────────────────────────
const messagesEl = () => document.getElementById("messages");
const welcomeEl = () => document.getElementById("welcome-screen");
const inputEl = () => document.getElementById("user-input");
const sendBtn = () => document.getElementById("send-btn");

// ── Sidebar ──────────────────────────────────────────
function toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("open");
}

// ── New chat ──────────────────────────────────────────
function newChat() {
    conversationHistory = [];
    currentSessionId = Date.now().toString();
    messagesEl().innerHTML = "";
    welcomeEl().style.display = "flex";
    inputEl().value = "";
    autoResize(inputEl());
    document.querySelectorAll(".history-item").forEach(i => i.classList.remove("active"));
}

// ── Suggestion buttons ────────────────────────────────
function sendSuggestion(text) {
    inputEl().value = text;
    sendMessage();
}

// ── Auto-resize textarea ──────────────────────────────
function autoResize(el) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
}

// ── Send on Enter (Shift+Enter = new line) ────────────
function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
}

// ── Render a message bubble ───────────────────────────
function appendMessage(role, text) {
    const welcome = welcomeEl();
    if (welcome) welcome.style.display = "none";

    const container = messagesEl();
    const div = document.createElement("div");
    div.className = `message ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "user" ? "🎓" : "⚙️";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    if (role === "bot") {
        // Basic markdown: code blocks and inline code
        bubble.innerHTML = formatMessage(text);
    } else {
        bubble.textContent = text;
    }

    div.appendChild(avatar);
    div.appendChild(bubble);
    container.appendChild(div);

    // Scroll to bottom
    container.parentElement.scrollTo({ top: container.parentElement.scrollHeight, behavior: "smooth" });

    return div;
}

// ── Simple text formatter ─────────────────────────────
function formatMessage(text) {
    // Code blocks (```...```)
    text = text.replace(/```([\s\S]*?)```/g, (_, code) => {
        return `<pre><code>${escapeHtml(code.trim())}</code></pre>`;
    });
    // Inline code (`...`)
    text = text.replace(/`([^`]+)`/g, (_, code) => `<code>${escapeHtml(code)}</code>`);
    // Bold (**text**)
    text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    // Preserve newlines
    text = text.replace(/\n/g, "<br>");
    return text;
}

function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Typing indicator ──────────────────────────────────
function showTyping() {
    const container = messagesEl();
    const div = document.createElement("div");
    div.className = "message bot";
    div.id = "typing-indicator";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "⚙️";

    const bubble = document.createElement("div");
    bubble.className = "bubble typing-bubble";
    bubble.innerHTML = `<div class="dot"></div><div class="dot"></div><div class="dot"></div>`;

    div.appendChild(avatar);
    div.appendChild(bubble);
    container.appendChild(div);
    container.parentElement.scrollTo({ top: container.parentElement.scrollHeight, behavior: "smooth" });
}

function removeTyping() {
    const el = document.getElementById("typing-indicator");
    if (el) el.remove();
}

// ── Save to history sidebar ───────────────────────────
function saveToHistory(userText) {
    if (!currentSessionId) currentSessionId = Date.now().toString();

    const historyContainer = document.getElementById("chat-history");
    const existing = document.getElementById(`session-${currentSessionId}`);

    if (!existing) {
        const item = document.createElement("div");
        item.className = "history-item active";
        item.id = `session-${currentSessionId}`;
        item.textContent = userText.slice(0, 40) + (userText.length > 40 ? "…" : "");
        item.onclick = () => {
            document.querySelectorAll(".history-item").forEach(i => i.classList.remove("active"));
            item.classList.add("active");
        };
        historyContainer.prepend(item);
    }

    // Mark this as active
    document.querySelectorAll(".history-item").forEach(i => i.classList.remove("active"));
    const current = document.getElementById(`session-${currentSessionId}`);
    if (current) current.classList.add("active");
}

// ── MAIN SEND FUNCTION ────────────────────────────────
async function sendMessage() {
    const input = inputEl();
    const text = input.value.trim();

    if (!text || isLoading) return;

    isLoading = true;
    sendBtn().disabled = true;
    input.value = "";
    autoResize(input);

    // Add to UI and history
    appendMessage("user", text);
    saveToHistory(text);

    conversationHistory.push({ role: "user", text });

    showTyping();

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: text,
                history: conversationHistory.slice(-20), // send last 20 turns max
            }),
        });

        const data = await response.json();
        removeTyping();

        if (data.reply) {
            appendMessage("bot", data.reply);
            conversationHistory.push({ role: "model", text: data.reply });
        } else {
            appendMessage("bot", data.error || "Something went wrong. Please try again.");
        }

    } catch (err) {
        removeTyping();
        appendMessage("bot", "❌ Could not reach the server. Make sure the backend is running at http://localhost:3000");
        console.error(err);
    } finally {
        isLoading = false;
        sendBtn().disabled = false;
        input.focus();
    }
}

// ── Init ──────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    currentSessionId = Date.now().toString();
    inputEl().focus();
});