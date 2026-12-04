(() => {
  'use strict';

  // Отображение значков Diamond на профиле
  document.addEventListener('DOMContentLoaded', initReferralBadgesDisplay);
  if (document.readyState !== 'loading') initReferralBadgesDisplay();

  async function initReferralBadgesDisplay() {
    // Ожидаем пока profile data будет загружена
    await waitForProfileData();
    
    const profileBadges = document.getElementById('profileBadges');
    if (!profileBadges || !window.IwtxzReferralSystem) return;

    try {
      // Получаем юзернейм из URL
      const username = getProfileUsername();
      if (!username) return;

      // Загружаем значки пользователя
      const badges = await loadUserBadges(username);
      
      if (badges && badges.length > 0) {
        // Добавляем значки на страницу
        badges.forEach(badge => {
          const badgeElement = window.IwtxzReferralSystem.createBadgeElement(badge);
          profileBadges.appendChild(badgeElement);
        });
        
        profileBadges.hidden = false;
      }

    } catch (error) {
      console.error('Ошибка загрузки значков рефералов:', error);
    }
  }

  function getProfileUsername() {
    // Пытаемся получить юзернейм из URL
    const path = window.location.pathname;
    const match = path.match(/^\/([a-zA-Z0-9_-]+)\/?$/);
    if (match) return match[1];
    
    // Или из localStorage если это предпросмотр
    try {
      const draft = JSON.parse(localStorage.getItem('iwtxz:profile:draft') || '{}');
      return draft.username || null;
    } catch {
      return null;
    }
  }

  async function loadUserBadges(username) {
    try {
      const response = await fetch(`/api/builder/referral/user-badges?username=${encodeURIComponent(username)}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) return [];
      const data = await response.json();
      return data?.badges || [];
    } catch (error) {
      console.error('Ошибка загрузки значков пользователя:', error);
      return [];
    }
  }

  async function waitForProfileData() {
    // Ждём пока window.profile будет доступен
    return new Promise(resolve => {
      const checkProfile = () => {
        if (window.profile || document.querySelector('[data-profile-loaded]')) {
          resolve();
        } else {
          requestAnimationFrame(checkProfile);
        }
      };
      checkProfile();
      // Максимум 10 секунд ожидания
      setTimeout(resolve, 10000);
    });
  }

})();
