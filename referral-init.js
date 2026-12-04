(() => {
  'use strict';

  // Инициализация реферальной системы на странице редактора
  document.addEventListener('DOMContentLoaded', initReferralSystem);
  if (document.readyState !== 'loading') initReferralSystem();

  async function initReferralSystem() {
    // Проверяем наличие необходимых элементов
    const referralContent = document.getElementById('referralContent');
    if (!referralContent || !window.IwtxzReferralSystem) return;

    try {
      // Проверяем авторизацию пользователя
      const response = await fetch('/api/builder/auth/account', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });

      if (!response.ok) return;
      
      const account = await response.json();
      if (!account?.user?.username) return;

      // Создаём реферальную панель
      const panel = window.IwtxzReferralSystem.createPanel();
      referralContent.innerHTML = '';
      referralContent.appendChild(panel);

      // Настраиваем обработчики событий для значка
      const ctx = {
        badgeSettings: {},
        onSaveBadge: saveBadgeSettings,
        onLoadReferralLink: loadReferralLink,
        onCreateReferralLink: createNewReferralLink,
        onLoadInvites: loadInvites,
        onLoadBadges: loadBadges
      };

      window.IwtxzReferralSystem.setupEventListeners(panel, ctx);
      window.IwtxzReferralSystem.setupReferralLinkManagement(panel, ctx);

    } catch (error) {
      console.error('Ошибка инициализации реферальной системы:', error);
    }
  }

  async function loadReferralLink() {
    try {
      const response = await fetch('/api/builder/referral/link', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) return null;
      const data = await response.json();
      return data?.referral_link || null;
    } catch (error) {
      console.error('Ошибка загрузки реферальной ссылки:', error);
      return null;
    }
  }

  async function createNewReferralLink() {
    try {
      const response = await fetch('/api/builder/referral/link', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) return null;
      const data = await response.json();
      return data?.referral_link || null;
    } catch (error) {
      console.error('Ошибка создания новой реферальной ссылки:', error);
      return null;
    }
  }

  async function loadInvites() {
    try {
      const response = await fetch('/api/builder/referral/invites', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) return [];
      const data = await response.json();
      return data?.invites || [];
    } catch (error) {
      console.error('Ошибка загрузки приглашённых:', error);
      return [];
    }
  }

  async function loadBadges() {
    try {
      const response = await fetch('/api/builder/referral/badges', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) return [];
      const data = await response.json();
      return data?.badges || [];
    } catch (error) {
      console.error('Ошибка загрузки значков:', error);
      return [];
    }
  }

  async function saveBadgeSettings(badgeData) {
    try {
      const response = await fetch('/api/builder/referral/badge-settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(badgeData)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Ошибка сохранения');
      }
      
      // Показываем уведомление об успехе
      const toast = document.getElementById('toast');
      if (toast) {
        toast.textContent = '✓ Настройки значка сохранены';
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 3000);
      }
      
      return true;
    } catch (error) {
      console.error('Ошибка сохранения настроек значка:', error);
      
      // Показываем уведомление об ошибке
      const toast = document.getElementById('toast');
      if (toast) {
        toast.textContent = '✗ ' + error.message;
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 3000);
      }
      
      return false;
    }
  }

})();
