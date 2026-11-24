(() => {
  const form = document.querySelector('#assistantForm');
  if (!form) return;

  const messagesElement = document.querySelector('#assistantMessages');
  const promptElement = document.querySelector('#assistantPrompt');
  const statusElement = document.querySelector('#assistantStatus');
  const submitButton = document.querySelector('#assistantSubmit');
  const config = window.CLUB_INTEREST_CONFIG || {};
  const conversation = [];

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
    } catch {
      return '';
    }
  }

  function setStatus(message, kind) {
    statusElement.textContent = message;
    statusElement.dataset.kind = kind || '';
  }

  function renderConversation() {
    messagesElement.innerHTML = conversation.map(message => {
      const sources = message.role === 'assistant' && message.sources
        ? message.sources.map(source => {
          const url = safeUrl(source.url);
          return url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.name)} ↗</a>` : '';
        }).filter(Boolean).join(' · ')
        : '';
      return `<div class="assistantMessage ${message.role}">${escapeHtml(message.content)}${sources ? `<div class="assistantSources">${sources}</div>` : ''}</div>`;
    }).join('');
    messagesElement.scrollTop = messagesElement.scrollHeight;
  }

  async function ask(messages, context) {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl || '') ||
        typeof config.supabaseAnonKey !== 'string' || config.supabaseAnonKey.length <= 20) {
      throw new Error('The assistant is not configured yet. Please try again later.');
    }

    const response = await fetch(`${config.supabaseUrl}/functions/v1/club-assistant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${config.supabaseAnonKey}`
      },
      body: JSON.stringify({ messages, context })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The assistant could not answer right now. Please try again.');
    if (typeof result.answer !== 'string' || !result.answer.trim()) {
      throw new Error('The assistant returned an empty answer. Please try again.');
    }
    return result.answer.trim();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const prompt = promptElement.value.trim();
    if (!prompt) return;
    if (prompt.length > 1200) {
      setStatus('Keep your question under 1,200 characters.', 'error');
      return;
    }
    if (typeof window.getClubMatchAssistantContext !== 'function') {
      setStatus('Club recommendations are still loading. Please try again shortly.', 'error');
      return;
    }
    const contextQuery = [...conversation.slice(-6).map(message => message.content), prompt].join(' ');
    const context = window.getClubMatchAssistantContext(contextQuery);
    if (!context) {
      setStatus('The club catalog is not available yet. Please try again shortly.', 'error');
      return;
    }

    const userMessage = { role: 'user', content: prompt };
    const requestMessages = [...conversation.slice(-6), userMessage];
    submitButton.disabled = true;
    promptElement.disabled = true;
    setStatus('Thinking…');
    conversation.push(userMessage);
    renderConversation();

    try {
      const answer = await ask(requestMessages, context);
      conversation.push({
        role: 'assistant',
        content: answer,
        sources: [...context.clubs, ...context.events]
      });
      while (conversation.length > 8) conversation.shift();
      promptElement.value = '';
      renderConversation();
      setStatus('');
    } catch (error) {
      const failedQuestion = conversation.pop();
      renderConversation();
      promptElement.value = failedQuestion.content;
      setStatus(error.message, 'error');
    } finally {
      submitButton.disabled = false;
      promptElement.disabled = false;
      promptElement.focus();
    }
  });
})();
