/**
 * chat-widget.js — AI chat widget for contractor sites
 *
 * Config is injected by the page via window.ChatConfig before this script loads:
 *   window.ChatConfig = {
 *     clientId, workerUrl, primaryColor, accentColor, businessName, calendlyUrl
 *   }
 */

(function () {
  const cfg = window.ChatConfig || {};
  const PRIMARY = cfg.primaryColor || '#0f62fe';
  const ACCENT = cfg.accentColor || '#ff7a00';
  const BUSINESS = cfg.businessName || 'Us';
  const WORKER_URL = cfg.workerUrl || '';
  const CLIENT_ID = cfg.clientId || '';
  const CALENDLY_URL = cfg.calendlyUrl || '';

  const messages = []; // { role: 'user'|'assistant', content: string }

  // ── Styles ────────────────────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    #cw-btn {
      position: fixed; bottom: 24px; right: 24px; z-index: 9999;
      width: 58px; height: 58px; border-radius: 50%;
      background: ${ACCENT}; color: white; border: none;
      cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,0.18);
      display: flex; align-items: center; justify-content: center;
      font-size: 26px; transition: transform 0.2s;
    }
    #cw-btn:hover { transform: scale(1.08); }

    #cw-panel {
      position: fixed; bottom: 96px; right: 24px; z-index: 9999;
      width: 340px; max-height: 520px;
      background: white; border-radius: 20px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.16);
      display: flex; flex-direction: column;
      overflow: hidden; border: 1px solid #e2e8f0;
      transition: opacity 0.2s, transform 0.2s;
    }
    #cw-panel.cw-hidden { opacity: 0; pointer-events: none; transform: translateY(12px); }

    #cw-header {
      background: ${PRIMARY}; color: white;
      padding: 16px 18px; display: flex; align-items: center;
      justify-content: space-between; flex-shrink: 0;
    }
    #cw-header-info { display: flex; align-items: center; gap: 10px; }
    #cw-avatar {
      width: 36px; height: 36px; border-radius: 50%;
      background: rgba(255,255,255,0.25);
      display: flex; align-items: center; justify-content: center; font-size: 18px;
    }
    #cw-header h4 { margin: 0; font-size: 15px; font-family: inherit; }
    #cw-header p { margin: 0; font-size: 12px; opacity: 0.82; }
    #cw-close { background: none; border: none; color: white; cursor: pointer; font-size: 20px; line-height: 1; padding: 0; }

    #cw-messages {
      flex: 1; overflow-y: auto; padding: 16px;
      display: flex; flex-direction: column; gap: 10px;
      font-family: Inter, ui-sans-serif, system-ui, sans-serif;
    }
    .cw-msg { max-width: 82%; font-size: 14px; line-height: 1.5; padding: 10px 14px; border-radius: 16px; }
    .cw-msg-bot { background: #f1f5f9; color: #1e293b; align-self: flex-start; border-bottom-left-radius: 4px; }
    .cw-msg-user { background: ${PRIMARY}; color: white; align-self: flex-end; border-bottom-right-radius: 4px; }
    .cw-typing { display: flex; gap: 4px; align-items: center; padding: 12px 14px; }
    .cw-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; animation: cw-bounce 1.2s infinite; }
    .cw-dot:nth-child(2) { animation-delay: 0.2s; }
    .cw-dot:nth-child(3) { animation-delay: 0.4s; }
    @keyframes cw-bounce { 0%,80%,100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }

    #cw-footer { padding: 12px; border-top: 1px solid #e2e8f0; display: flex; gap: 8px; flex-shrink: 0; }
    #cw-input {
      flex: 1; border: 1px solid #e2e8f0; border-radius: 999px;
      padding: 10px 14px; font: inherit; font-size: 14px;
      outline: none; background: #f8fafc;
    }
    #cw-input:focus { border-color: ${PRIMARY}; }
    #cw-send {
      width: 38px; height: 38px; border-radius: 50%;
      background: ${PRIMARY}; color: white; border: none;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; font-size: 16px;
    }
    #cw-send:disabled { opacity: 0.5; cursor: default; }

    @media (max-width: 400px) {
      #cw-panel { width: calc(100vw - 32px); right: 16px; }
    }
  `;
  document.head.appendChild(style);

  // ── HTML ──────────────────────────────────────────────────────────────────
  document.body.insertAdjacentHTML('beforeend', `
    <button id="cw-btn" aria-label="Chat with us">💬</button>
    <div id="cw-panel" class="cw-hidden" role="dialog" aria-label="Chat">
      <div id="cw-header">
        <div id="cw-header-info">
          <div id="cw-avatar">❄</div>
          <div>
            <h4>${BUSINESS}</h4>
            <p>Typically replies instantly</p>
          </div>
        </div>
        <button id="cw-close" aria-label="Close chat">✕</button>
      </div>
      <div id="cw-messages"></div>
      <div id="cw-footer">
        <input id="cw-input" type="text" placeholder="Ask a question..." autocomplete="off" />
        <button id="cw-send" aria-label="Send">➤</button>
      </div>
    </div>
  `);

  // ── Elements ──────────────────────────────────────────────────────────────
  const panel = document.getElementById('cw-panel');
  const btn = document.getElementById('cw-btn');
  const closeBtn = document.getElementById('cw-close');
  const msgContainer = document.getElementById('cw-messages');
  const input = document.getElementById('cw-input');
  const sendBtn = document.getElementById('cw-send');

  let isOpen = false;
  let hasGreeted = false;

  // ── Helpers ───────────────────────────────────────────────────────────────
  function togglePanel() {
    isOpen = !isOpen;
    panel.classList.toggle('cw-hidden', !isOpen);
    btn.textContent = isOpen ? '✕' : '💬';
    if (isOpen && !hasGreeted) {
      hasGreeted = true;
      addMessage('bot', `Hi! I'm the virtual assistant for ${BUSINESS}. How can I help you today?`);
    }
    if (isOpen) input.focus();
  }

  function addMessage(role, text) {
    const el = document.createElement('div');
    el.className = `cw-msg ${role === 'bot' ? 'cw-msg-bot' : 'cw-msg-user'}`;
    el.textContent = text;
    msgContainer.appendChild(el);
    msgContainer.scrollTop = msgContainer.scrollHeight;
    return el;
  }

  function showTyping() {
    const el = document.createElement('div');
    el.className = 'cw-msg cw-msg-bot cw-typing';
    el.id = 'cw-typing';
    el.innerHTML = '<div class="cw-dot"></div><div class="cw-dot"></div><div class="cw-dot"></div>';
    msgContainer.appendChild(el);
    msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  function hideTyping() {
    document.getElementById('cw-typing')?.remove();
  }

  function openCalendly() {
    if (window.Calendly && CALENDLY_URL) {
      Calendly.initPopupWidget({ url: CALENDLY_URL });
    } else if (CALENDLY_URL) {
      window.open(CALENDLY_URL, '_blank');
    }
  }

  // ── Send message ──────────────────────────────────────────────────────────
  async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    sendBtn.disabled = true;
    addMessage('user', text);
    messages.push({ role: 'user', content: text });

    showTyping();

    try {
      const res = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: CLIENT_ID, messages }),
      });

      const data = await res.json();
      hideTyping();

      const reply = data.reply || "Sorry, something went wrong. Please call us directly.";
      addMessage('bot', reply);
      messages.push({ role: 'assistant', content: reply });

      if (data.action === 'book') {
        setTimeout(openCalendly, 800);
      }
    } catch {
      hideTyping();
      addMessage('bot', "Sorry, I'm having trouble connecting. Please call us directly.");
    }

    sendBtn.disabled = false;
    input.focus();
  }

  // ── Events ────────────────────────────────────────────────────────────────
  btn.addEventListener('click', togglePanel);
  closeBtn.addEventListener('click', togglePanel);
  sendBtn.addEventListener('click', sendMessage);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') sendMessage();
  });
})();
