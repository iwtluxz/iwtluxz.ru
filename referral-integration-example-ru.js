/*
 * Пример интеграции реферальной системы в существующее приложение профиля
 * 
 * Этот файл показывает, как правильно инициализировать и использовать
 * реферальную систему в контексте полного профильного приложения.
 */

(() => {
  "use strict";

  // ============================================================================
  // 1. ИНИЦИАЛИЗАЦИЯ СИСТЕМЫ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
  // ============================================================================

  async function initializeReferralSystem() {
    console.log('Инициализация реферальной системы...');

    // Убедиться, что все необходимые модули загружены
    if (!window.IwtxzReferralBackend || !window.IwtxzReferralAuth) {
      console.error('Реферальные модули не загружены. Проверьте порядок скриптов в HTML.');
      return;
    }

    // Если пользователь пришёл по реферальной ссылке - сохранить код
    const referralCode = window.IwtxzReferralAuth.getReferralCodeFromURL();
    if (referralCode) {
      window.IwtxzReferralAuth.storeReferralCode(referralCode);
      console.log('Реферальный код сохранён:', referralCode);
    }

    // Дождаться загрузки Supabase и аутентификации
    await waitForSupabaseAuth();

    // Получить текущего пользователя
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // Если это новый пользователь - применить реферальную ссылку
      if (isNewUser(user)) {
        const registered = await window.IwtxzReferralAuth.applyReferralAfterRegistration();
        console.log('Реферальная регистрация применена:', registered);
      }

      // Загрузить и показать значки Diamond
      await loadAndDisplayBadges();

      // Загрузить информацию о рефералах
      await loadReferralInfo();

      // Настроить слушатели обновления профиля
      setupProfileCompletionListener();
    }

    console.log('Реферальная система инициализирована');
  }

  // ============================================================================
  // 2. ЗАГРУЗКА И ОТОБРАЖЕНИЕ ЗНАЧКОВ DIAMOND
  // ============================================================================

  async function loadAndDisplayBadges() {
    try {
      // Получить список заработанных значков
      const badges = await window.IwtxzReferralBackend.getEarnedBadges();

      if (badges.length === 0) {
        console.log('У пользователя нет значков Diamond');
        return;
      }

      console.log(`Загружено ${badges.length} значков Diamond`);

      // Показать значки в интерфейсе профиля
      badges.forEach(badge => {
        displayBadge(badge);
      });

      // Обновить счётчик значков
      updateBadgeCounter(badges.length);
    } catch (err) {
      console.error('Ошибка загрузки значков:', err);
    }
  }

  // Показать значок в указанном месте профиля
  function displayBadge(badge) {
    const position = badge.position;

    if (position === 'hidden') {
      return; // Значок скрыт
    }

    // Создать элемент значка
    const badgeElement = window.IwtxzReferralSystem?.createBadgeElement?.(badge);

    if (!badgeElement) {
      console.warn('Не удалось создать элемент значка');
      return;
    }

    // Поместить значок в соответствующее место
    if (position === 'name') {
      // Рядом с именем профиля
      const usernameElement = document.querySelector('[data-role="profile-username"]');
      if (usernameElement) {
        usernameElement.appendChild(badgeElement);
      }
    } else if (position === 'sidebar') {
      // В боковой колонке
      const sidebarElement = document.querySelector('[data-role="profile-sidebar"]');
      if (sidebarElement) {
        sidebarElement.appendChild(badgeElement);
      }
    } else if (position === 'custom') {
      // На пользовательском месте
      badgeElement.style.position = 'fixed';
      badgeElement.style.left = `${badge.position_x || 0}px`;
      badgeElement.style.top = `${badge.position_y || 0}px`;
      document.body.appendChild(badgeElement);
    }
  }

  // Обновить счётчик значков в интерфейсе
  function updateBadgeCounter(count) {
    const counter = document.querySelector('[data-role="badge-counter"]');
    if (counter) {
      counter.textContent = count;
      counter.style.display = count > 0 ? 'inline-block' : 'none';
    }
  }

  // ============================================================================
  // 3. ЗАГРУЗКА ИНФОРМАЦИИ О РЕФЕРАЛАХ
  // ============================================================================

  async function loadReferralInfo() {
    try {
      // Получить реферальную ссылку пользователя
      const referralLink = await window.IwtxzReferralBackend.getReferralLink();

      if (!referralLink) {
        console.error('Не удалось получить реферальную ссылку');
        return;
      }

      console.log('Реферальная ссылка загружена');

      // Показать ссылку в интерфейсе
      displayReferralLink(referralLink);

      // Получить список приглашённых пользователей
      const invitedUsers = await window.IwtxzReferralBackend.getInvitedUsers();
      console.log(`Приглашено пользователей: ${invitedUsers.length}`);

      // Показать список в интерфейсе
      displayInvitedUsers(invitedUsers);
    } catch (err) {
      console.error('Ошибка загрузки информации о рефералах:', err);
    }
  }

  // Показать реферальную ссылку в интерфейсе
  function displayReferralLink(link) {
    const linkInput = document.querySelector('[data-role="referral-link-input"]');
    if (linkInput) {
      linkInput.value = link;
    }

    // Настроить кнопку копирования
    const copyBtn = document.querySelector('[data-role="referral-copy-btn"]');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(link);
        copyBtn.textContent = 'Скопировано!';
        setTimeout(() => {
          copyBtn.textContent = 'Копировать ссылку';
        }, 2000);
      });
    }
  }

  // Показать список приглашённых пользователей
  function displayInvitedUsers(users) {
    const container = document.querySelector('[data-role="invited-users-list"]');
    if (!container) return;

    if (users.length === 0) {
      container.innerHTML = '<p class="no-users">Вы ещё никого не приглашали</p>';
      return;
    }

    // Создать таблицу с пользователями
    const html = users.map(user => `
      <div class="invited-user-row">
        <div class="user-info">
          <div class="user-name">${escapeHTML(user.username)}</div>
          <div class="user-date">
            Зарегистрирован: ${formatDate(user.registered_at)}
          </div>
          ${user.profile_completed_at ? `
            <div class="user-completion">
              Профиль завершён: ${formatDate(user.profile_completed_at)}
            </div>
          ` : `
            <div class="user-pending">
              Ожидание завершения профиля...
            </div>
          `}
        </div>
        <div class="user-status">
          ${user.profile_completed_at 
            ? '<span class="badge-awarded">✓ Значок выдан</span>'
            : '<span class="badge-pending">⏳ Ожидание</span>'
          }
        </div>
      </div>
    `).join('');

    container.innerHTML = html;
  }

  // ============================================================================
  // 4. ОБРАБОТКА ЗАВЕРШЕНИЯ ПРОФИЛЯ
  // ============================================================================

  function setupProfileCompletionListener() {
    // Слушать событие завершения профиля из других частей приложения
    document.addEventListener('profile:completed', async () => {
      console.log('Событие завершения профиля получено');

      // Отметить профиль как завершённый в реферальной системе
      const marked = await window.IwtxzReferralBackend.markProfileAsCompleted();

      if (marked) {
        console.log('Профиль отмечен как завершённый, значок выдан');
        
        // Показать поздравительное окно
        const { data: { user } } = await supabase.auth.getUser();
        window.IwtxzReferralAuth.showReferralCompletionPrompt?.(user?.user_metadata?.username);

        // Перезагрузить значки и информацию о рефералах
        setTimeout(() => {
          loadAndDisplayBadges();
          loadReferralInfo();
        }, 1000);
      }
    });

    // Также следить за автоматическим завершением профиля
    if (window.IwtxzProfileCustomization?.onProfilePublished) {
      window.IwtxzProfileCustomization.onProfilePublished(() => {
        document.dispatchEvent(new Event('profile:completed'));
      });
    }
  }

  // ============================================================================
  // 5. УТИЛИТАРНЫЕ ФУНКЦИИ
  // ============================================================================

  // Дождаться загрузки Supabase и аутентификации
  async function waitForSupabaseAuth() {
    for (let i = 0; i < 50; i++) {
      if (window.supabase?.auth) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Supabase не инициализирован');
  }

  // Проверить, является ли пользователь новым
  function isNewUser(user) {
    // Если пользователь только что создан (меньше 1 минуты назад)
    const createdAt = new Date(user.created_at);
    const now = new Date();
    return (now - createdAt) < 60000;
  }

  // Экранировать HTML специальные символы
  function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Форматировать дату в читаемый формат
  function formatDate(isoDate) {
    const date = new Date(isoDate);
    return new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  // ============================================================================
  // 6. ИНИЦИАЛИЗАЦИЯ ПРИ ГОТОВНОСТИ ДОКУМЕНТА
  // ============================================================================

  // Дождаться полной загрузки страницы
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeReferralSystem);
  } else {
    initializeReferralSystem();
  }

  // Экспортировать функции для использования в других частях приложения
  window.IwtxzReferralIntegration = {
    initializeReferralSystem,
    loadAndDisplayBadges,
    displayBadge,
    loadReferralInfo,
    updateBadgeCounter
  };

})();
