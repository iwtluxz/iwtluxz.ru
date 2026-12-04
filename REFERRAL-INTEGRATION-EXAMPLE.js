// REFERRAL-INTEGRATION-EXAMPLE.js
// Пример полной интеграции системы рефералов в существующий код профиля

(() => {
  "use strict";

  // ============================================================
  // 1. ОБРАБОТКА РЕФЕРАЛЬНОГО КОДА ПРИ РЕГИСТРАЦИИ
  // ============================================================
  
  async function handleRegistrationWithReferral(email, password, username, referralCode) {
    // Сохранить реферальный код, если он есть
    if (referralCode) {
      window.IwtxzReferralAuth?.storeReferralCode(referralCode);
    }

    // Выполнить стандартную регистрацию
    const user = await registerUser(email, password, username);

    if (user) {
      // Применить реферал после регистрации
      await window.IwtxzReferralAuth?.applyReferralAfterRegistration();
      
      // Показать приветственное окно
      window.IwtxzReferralAuth?.showReferralCompletionPrompt(username);

      return user;
    }

    return null;
  }

  // Вызов при регистрации:
  // const referralCode = new URL(window.location).searchParams.get('ref');
  // await handleRegistrationWithReferral(email, password, username, referralCode);

  // ============================================================
  // 2. ИНИЦИАЛИЗАЦИЯ РЕФЕРАЛЬНОЙ ПАНЕЛИ
  // ============================================================

  async function initializeReferralPanel() {
    if (!window.IwtxzReferralSystem || !window.IwtxzReferralBackend) {
      console.warn('Referral system not available');
      return null;
    }

    try {
      // Создать основную панель
      const panel = window.IwtxzReferralSystem.createPanel();

      // Загрузить текущие настройки значка
      const badges = await window.IwtxzReferralBackend.getEarnedBadges();
      const currentBadge = badges?.[0];

      // Настроить слушатели для кастомизации
      window.IwtxzReferralSystem.setupEventListeners(panel, {
        badgeSettings: currentBadge,
        
        onSaveBadge: async (settings) => {
          try {
            const success = await window.IwtxzReferralBackend.updateBadgeSettings(settings);
            
            if (success) {
              // Показать уведомление об успехе
              showNotification('✓ Настройки значка сохранены!', 'success');
              
              // Обновить превью на странице профиля
              updateProfileBadgeDisplay(settings);
            } else {
              showNotification('✗ Ошибка при сохранении', 'error');
            }
            
            return success;
          } catch (err) {
            console.error('Error saving badge settings:', err);
            showNotification('✗ Ошибка: ' + err.message, 'error');
            return false;
          }
        }
      });

      // Настроить управление реферальными ссылками и приглашениями
      window.IwtxzReferralSystem.setupReferralLinkManagement(panel, {
        onLoadReferralLink: async () => {
          try {
            return await window.IwtxzReferralBackend.getReferralLink();
          } catch (err) {
            console.error('Error loading referral link:', err);
            return null;
          }
        },

        onCreateReferralLink: async () => {
          try {
            return await window.IwtxzReferralBackend.createReferralLink();
          } catch (err) {
            console.error('Error creating referral link:', err);
            showNotification('✗ Ошибка при создании ссылки', 'error');
            return null;
          }
        },

        onLoadInvites: async () => {
          try {
            return await window.IwtxzReferralBackend.getInvitedUsers();
          } catch (err) {
            console.error('Error loading invites:', err);
            return [];
          }
        },

        onLoadBadges: async () => {
          try {
            return await window.IwtxzReferralBackend.getEarnedBadges();
          } catch (err) {
            console.error('Error loading badges:', err);
            return [];
          }
        }
      });

      return panel;
    } catch (err) {
      console.error('Error initializing referral panel:', err);
      return null;
    }
  }

  // ============================================================
  // 3. ДОБАВЛЕНИЕ ПАНЕЛИ НА СТРАНИЦУ
  // ============================================================

  async function addReferralPanelToPage() {
    // Вариант A: Добавить на вкладку "Параметры" или "Настройки"
    const panel = await initializeReferralPanel();
    
    if (!panel) {
      console.error('Failed to create referral panel');
      return;
    }

    // Если у вас есть система вкладок:
    const settingsTabContent = document.querySelector('[data-tab-panel="settings"]');
    if (settingsTabContent) {
      settingsTabContent.appendChild(panel);
      return;
    }

    // Вариант B: Добавить в контейнер по ID
    const container = document.getElementById('referral-system-container');
    if (container) {
      container.appendChild(panel);
      return;
    }

    // Вариант C: Добавить после основного контента профиля
    const profile = document.querySelector('.profile');
    if (profile) {
      const section = document.createElement('section');
      section.className = 'referral-system-section';
      section.appendChild(panel);
      profile.after(section);
      return;
    }

    console.warn('Could not find appropriate place for referral panel');
  }

  // ============================================================
  // 4. ОТМЕТИТЬ ПРОФИЛЬ КАК ЗАВЕРШЁННЫЙ
  // ============================================================

  async function markProfileAsComplete() {
    try {
      const success = await window.IwtxzReferralBackend?.markProfileAsCompleted();
      
      if (success) {
        console.log('Profile marked as completed, badge awarded to referrer');
      }
      
      return success;
    } catch (err) {
      console.error('Error marking profile as completed:', err);
      return false;
    }
  }

  // Вызов в функции сохранения профиля:
  // await markProfileAsComplete();

  // ============================================================
  // 5. ОТОБРАЖЕНИЕ ЗНАЧКОВ НА ПРОФИЛЕ
  // ============================================================

  async function displayProfileBadges() {
    if (!window.IwtxzReferralSystem || !window.IwtxzReferralBackend) {
      return;
    }

    try {
      const badges = await window.IwtxzReferralBackend.getEarnedBadges();

      if (!badges || badges.length === 0) {
        return; // Нет значков для отображения
      }

      // Для каждого значка, который не скрыт
      badges.forEach((badge, index) => {
        if (badge.position === 'hidden') {
          return; // Пропустить скрытые значки
        }

        // Создать элемент значка
        const badgeElement = window.IwtxzReferralSystem.createBadgeElement(badge);

        // Расположить значок в зависимости от типа позиции
        switch (badge.position) {
          case 'name':
            // Добавить рядом с именем профиля
            const nameElement = document.querySelector('.profile-name, h1[id="profileName"]');
            if (nameElement) {
              nameElement.after(badgeElement);
            }
            break;

          case 'sidebar':
            // Добавить в боковую колонку
            const sidebar = document.querySelector('.profile-sidebar, .profile-info-sidebar');
            if (sidebar) {
              sidebar.appendChild(badgeElement);
            } else {
              // Если боковой нет, добавить после описания
              const description = document.querySelector('.profile-description, p[id="profileDescription"]');
              if (description) {
                description.after(badgeElement);
              }
            }
            break;

          case 'custom':
            // Позиционировать в пользовательское место
            badgeElement.style.position = 'fixed';
            badgeElement.style.left = `${badge.position_x || 0}px`;
            badgeElement.style.top = `${badge.position_y || 0}px`;
            badgeElement.style.zIndex = '100';
            document.body.appendChild(badgeElement);
            break;
        }
      });
    } catch (err) {
      console.error('Error displaying profile badges:', err);
    }
  }

  // ============================================================
  // 6. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  // ============================================================

  function showNotification(message, type = 'info') {
    // Используйте вашу систему уведомлений
    const toast = document.createElement('div');
    toast.className = `notification notification-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      padding: 1rem 1.5rem;
      background: ${type === 'success' ? '#48bb78' : type === 'error' ? '#f56565' : '#4299e1'};
      color: white;
      border-radius: 8px;
      z-index: 10000;
      animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  function updateProfileBadgeDisplay(badgeSettings) {
    // Обновить отображение значка на странице профиля
    const badge = document.querySelector('.iwtxz-diamond-badge');
    if (badge) {
      badge.dataset.position = badgeSettings.position;
      badge.dataset.glowIntensity = badgeSettings.glow_intensity;
      badge.dataset.glowSpeed = badgeSettings.glow_speed;
      badge.style.setProperty('--diamond-color', badgeSettings.glow_color);
    }
  }

  // ============================================================
  // 7. ЭКСПОРТ ФУНКЦИЙ
  // ============================================================

  window.IwtxzReferralIntegration = {
    handleRegistrationWithReferral,
    initializeReferralPanel,
    addReferralPanelToPage,
    markProfileAsComplete,
    displayProfileBadges,
    showNotification,
    updateProfileBadgeDisplay
  };

  console.log('Referral integration ready. Use window.IwtxzReferralIntegration');

})();

// ============================================================
// ПРИМЕРЫ ИСПОЛЬЗОВАНИЯ
// ============================================================

/*

// Пример 1: Инициализация при загрузке профиля
document.addEventListener('DOMContentLoaded', async () => {
  await window.IwtxzReferralIntegration?.addReferralPanelToPage();
  await window.IwtxzReferralIntegration?.displayProfileBadges();
});

// Пример 2: Обработка регистрации
async function onUserRegistered(email, password, username) {
  const referralCode = new URL(window.location).searchParams.get('ref');
  
  const user = await window.IwtxzReferralIntegration?.handleRegistrationWithReferral(
    email,
    password,
    username,
    referralCode
  );

  if (user) {
    // Перенаправить на профиль
    window.location.href = '/profile.html?u=' + username;
  }
}

// Пример 3: Сохранение профиля
async function saveProfile(settings) {
  // Выполнить сохранение профиля
  const success = await publishProfile(settings);

  if (success) {
    // Отметить профиль как завершённый
    await window.IwtxzReferralIntegration?.markProfileAsComplete();
    
    // Обновить отображение значков
    await window.IwtxzReferralIntegration?.displayProfileBadges();
  }
}

// Пример 4: Вывести информацию о рефералах в консоль
async function debugReferrals() {
  const link = await window.IwtxzReferralBackend?.getReferralLink();
  const invites = await window.IwtxzReferralBackend?.getInvitedUsers();
  const badges = await window.IwtxzReferralBackend?.getEarnedBadges();

  console.log('Referral Link:', link);
  console.log('Invited Users:', invites);
  console.log('Earned Badges:', badges);
}

// Пример 5: Обновить цвет значка динамически
async function changeFirstBadgeColor(hexColor) {
  const badges = await window.IwtxzReferralBackend?.getEarnedBadges();
  
  if (badges && badges.length > 0) {
    const firstBadge = badges[0];
    
    const success = await window.IwtxzReferralBackend?.updateBadgeSettings({
      ...firstBadge,
      glow_color: hexColor
    });

    if (success) {
      window.IwtxzReferralIntegration?.showNotification(
        `Цвет значка изменён на ${hexColor}`,
        'success'
      );
    }
  }
}

*/
