(() => {
  const form = document.querySelector('#clubInterestForm');
  if (!form) return;

  const status = document.querySelector('#clubInterestStatus');
  const submitButton = document.querySelector('#clubInterestSubmit');
  const config = window.CLUB_INTEREST_CONFIG || {};
  const params = new URLSearchParams(window.location.search);
  const confirmationToken = params.get('club-interest-verify');
  const unsubscribeToken = params.get('club-interest-unsubscribe');
  const removalToken = params.get('club-interest-remove');

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind || '';
  }

  function configured() {
    return typeof config.supabaseUrl === 'string' &&
      typeof config.supabaseAnonKey === 'string' &&
      /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl) &&
      config.supabaseAnonKey.length > 20;
  }

  async function invoke(payload) {
    if (!configured()) {
      throw new Error('Interest submissions are not configured yet. Please try again later.');
    }

    const response = await fetch(`${config.supabaseUrl}/functions/v1/club-interest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${config.supabaseAnonKey}`
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The request could not be completed. Please try again.');
    return result;
  }

  function clearActionToken() {
    params.delete('club-interest-verify');
    params.delete('club-interest-unsubscribe');
    params.delete('club-interest-remove');
    const search = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`);
  }

  if (confirmationToken) {
    clearActionToken();
    setStatus('Confirming your email and recording your interests…');
    invoke({ action: 'verify', token: confirmationToken })
      .then(result => setStatus(result.message || 'Your email is confirmed and your interests were recorded.', 'success'))
      .catch(error => setStatus(error.message, 'error'));
    document.querySelector('[data-view="club-interest"]').click();
  } else if (unsubscribeToken) {
    clearActionToken();
    setStatus('Removing your interest…');
    invoke({ action: 'unsubscribe', token: unsubscribeToken })
      .then(result => setStatus(result.message || 'Your interest has been removed.', 'success'))
      .catch(error => setStatus(error.message, 'error'));
    document.querySelector('[data-view="club-interest"]').click();
  } else if (removalToken) {
    clearActionToken();
    setStatus('Removing your submitted interests…');
    invoke({ action: 'remove', token: removalToken })
      .then(result => setStatus(result.message || 'Your submitted interests have been removed.', 'success'))
      .catch(error => setStatus(error.message, 'error'));
    document.querySelector('[data-view="club-interest"]').click();
  } else if (!configured()) {
    setStatus('Interest submissions are not configured yet. Please try again later.', 'error');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const email = document.querySelector('#clubInterestEmail').value.trim().toLowerCase();
    const interests = document.querySelector('#clubInterestTopics').value
      .split(/[,\n]/)
      .map(value => value.trim())
      .filter(Boolean);
    if (!interests.length || interests.length > 8 || interests.some(value => value.length > 80)) {
      setStatus('Enter between 1 and 8 interests, each no longer than 80 characters.', 'error');
      return;
    }

    submitButton.disabled = true;
    setStatus('Sending a confirmation email…');
    try {
      const result = await invoke({
        action: 'submit',
        email,
        interests,
        consent: document.querySelector('#clubInterestConsent').checked,
        website: document.querySelector('#clubInterestWebsite').value
      });
      form.reset();
      setStatus(result.message || 'Check your email for a confirmation link. Your interests count after confirmation.', 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      submitButton.disabled = false;
    }
  });
})();
