(() => {
  const form = document.querySelector('#clubInterestForm');
  if (!form) return;

  const status = document.querySelector('#clubInterestStatus');

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind || '';
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const interests = document.querySelector('#clubInterestTopics').value
      .split(/[,\n]/)
      .map(value => value.trim())
      .filter(Boolean);
    if (!interests.length || interests.length > 8 || interests.some(value => value.length > 80)) {
      setStatus('Enter between 1 and 8 interests, each no longer than 80 characters.', 'error');
      return;
    }

    form.reset();
    setStatus('Demo complete. No email was sent, and nothing was saved or shared.', 'success');
  });
})();
