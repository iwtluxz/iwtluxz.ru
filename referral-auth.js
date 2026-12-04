(() => {
  "use strict";

  window.IwtxzReferralAuth = window.IwtxzReferralAuth || {};

  // Parse referral code from URL
  function getReferralCodeFromURL() {
    const params = new URLSearchParams(window.location.search);
    return params.get('ref') || localStorage.getItem('iwtxz:referral:code');
  }

  // Store referral code during registration flow
  function storeReferralCode(code) {
    if (code && /^[a-z0-9]{8,16}$/.test(code)) {
      localStorage.setItem('iwtxz:referral:code', code);
      return true;
    }
    return false;
  }

  // Clear stored referral code
  function clearStoredReferralCode() {
    localStorage.removeItem('iwtxz:referral:code');
  }

  // Apply referral after successful registration
  async function applyReferralAfterRegistration() {
    try {
      const code = getReferralCodeFromURL() || localStorage.getItem('iwtxz:referral:code');
      
      if (!code) return false;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const registered = await window.IwtxzReferralBackend?.registerViaReferral(code);
      
      if (registered) {
        clearStoredReferralCode();
        
        // Clean up URL
        if (window.location.search.includes('ref=')) {
          const url = new URL(window.location);
          url.searchParams.delete('ref');
          window.history.replaceState({}, document.title, url.toString());
        }
      }

      return registered || false;
    } catch (err) {
      console.error('Error applying referral:', err);
      return false;
    }
  }

  // Show referral prompt during profile completion
  function showReferralCompletionPrompt(username) {
    const existing = document.querySelector('[data-role="referral-completion-prompt"]');
    if (existing) return;

    const prompt = document.createElement('div');
    prompt.setAttribute('data-role', 'referral-completion-prompt');
    prompt.className = 'referral-completion-prompt';
    prompt.innerHTML = `
      <div class="referral-prompt-content">
        <div class="referral-prompt-icon">✨</div>
        <h2>Профиль заполнен!</h2>
        <p>Спасибо за регистрацию. Теперь вы можете приглашать друзей и зарабатывать значки Diamond!</p>
        <div class="referral-prompt-actions">
          <button class="referral-prompt-btn primary" data-action="go-to-referrals">
            Перейти к рефералам
          </button>
          <button class="referral-prompt-btn secondary" data-action="close-prompt">
            Закрыть
          </button>
        </div>
      </div>
    `;

    prompt.querySelector('[data-action="go-to-referrals"]').addEventListener('click', () => {
      if (window.IwtxzProfileCustomization?.showTab) {
        window.IwtxzProfileCustomization.showTab('referral');
      }
      prompt.remove();
    });

    prompt.querySelector('[data-action="close-prompt"]').addEventListener('click', () => {
      prompt.remove();
    });

    document.body.appendChild(prompt);

    setTimeout(() => prompt.classList.add('show'), 50);
  }

  window.IwtxzReferralAuth.getReferralCodeFromURL = getReferralCodeFromURL;
  window.IwtxzReferralAuth.storeReferralCode = storeReferralCode;
  window.IwtxzReferralAuth.clearStoredReferralCode = clearStoredReferralCode;
  window.IwtxzReferralAuth.applyReferralAfterRegistration = applyReferralAfterRegistration;
  window.IwtxzReferralAuth.showReferralCompletionPrompt = showReferralCompletionPrompt;

})();
