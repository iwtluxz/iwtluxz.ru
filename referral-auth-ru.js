(() => {
  "use strict";

  // Модуль для обработки регистрации и аутентификации через реферальные ссылки
  window.IwtxzReferralAuth = window.IwtxzReferralAuth || {};

  // Получить код реферальной ссылки из URL параметров
  function getReferralCodeFromURL() {
    const params = new URLSearchParams(window.location.search);
    return params.get('ref') || localStorage.getItem('iwtxz:referral:code');
  }

  // Сохранить код реферальной ссылки в локальное хранилище
  function storeReferralCode(code) {
    if (code && /^[a-z0-9]{8,16}$/.test(code)) {
      localStorage.setItem('iwtxz:referral:code', code);
      return true;
    }
    return false;
  }

  // Очистить сохранённый код реферальной ссылки
  function clearStoredReferralCode() {
    localStorage.removeItem('iwtxz:referral:code');
  }

  // Применить реферальную регистрацию после успешной регистрации пользователя
  async function applyReferralAfterRegistration() {
    try {
      // Получить сохранённый код реферальной ссылки
      const code = getReferralCodeFromURL() || localStorage.getItem('iwtxz:referral:code');
      
      if (!code) return false;

      // Получить текущего пользователя
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Зарегистрировать пользователя как приглашённого по рефералу
      const registered = await window.IwtxzReferralBackend?.registerViaReferral(code);
      
      if (registered) {
        // Очистить сохранённый код
        clearStoredReferralCode();
        
        // Удалить параметр ref из URL
        if (window.location.search.includes('ref=')) {
          const url = new URL(window.location);
          url.searchParams.delete('ref');
          window.history.replaceState({}, document.title, url.toString());
        }
      }

      return registered || false;
    } catch (err) {
      console.error('Ошибка применения реферальной регистрации:', err);
      return false;
    }
  }

  // Показать модальное окно с поздравлением о заполнении профиля
  function showReferralCompletionPrompt(username) {
    // Не показывать, если уже есть такое окно
    const existing = document.querySelector('[data-role="referral-completion-prompt"]');
    if (existing) return;

    // Создать модальное окно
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

    // Обработчик перехода на вкладку рефералов
    prompt.querySelector('[data-action="go-to-referrals"]').addEventListener('click', () => {
      if (window.IwtxzProfileCustomization?.showTab) {
        window.IwtxzProfileCustomization.showTab('referral');
      }
      prompt.remove();
    });

    // Обработчик закрытия окна
    prompt.querySelector('[data-action="close-prompt"]').addEventListener('click', () => {
      prompt.remove();
    });

    // Добавить на страницу
    document.body.appendChild(prompt);

    // Запустить анимацию появления
    setTimeout(() => prompt.classList.add('show'), 50);
  }

  // Экспортировать функции в глобальное пространство
  window.IwtxzReferralAuth.getReferralCodeFromURL = getReferralCodeFromURL;
  window.IwtxzReferralAuth.storeReferralCode = storeReferralCode;
  window.IwtxzReferralAuth.clearStoredReferralCode = clearStoredReferralCode;
  window.IwtxzReferralAuth.applyReferralAfterRegistration = applyReferralAfterRegistration;
  window.IwtxzReferralAuth.showReferralCompletionPrompt = showReferralCompletionPrompt;

})();
