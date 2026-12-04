(() => {
  "use strict";

  // Система кастомизации значков Diamond для реферальной программы
  window.IwtxzReferralSystem = window.IwtxzReferralSystem || {};

  // Варианты интенсивности свечения значка
  const glowStyles = [
    { id: 'soft', label: 'Мягкое свечение', cssClass: 'glow-soft' },
    { id: 'medium', label: 'Среднее свечение', cssClass: 'glow-medium' },
    { id: 'intense', label: 'Интенсивное свечение', cssClass: 'glow-intense' }
  ];

  // Варианты скорости анимации свечения
  const glowSpeeds = [
    { id: 'slow', label: 'Медленное', cssClass: 'glow-slow' },
    { id: 'normal', label: 'Нормальное', cssClass: 'glow-normal' },
    { id: 'fast', label: 'Быстрое', cssClass: 'glow-fast' }
  ];

  // Доступные положения значка на странице
  const badgePositions = [
    { id: 'hidden', label: 'Скрыт', description: 'Значок не видно' },
    { id: 'name', label: 'На имени', description: 'Рядом с именем профиля' },
    { id: 'sidebar', label: 'На боку', description: 'В боковой колонке' },
    { id: 'custom', label: 'Пользовательское', description: 'Собственное место' }
  ];

  // Форматирует цвет в HEX формат (#RRGGBB)
  function formatColor(value) {
    const hex = String(value || '#ffffff').toLowerCase();
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : '#ffffff';
  }

  // Преобразует HEX цвет в RGB компоненты
  function colorToRgb(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return { r, g, b };
  }

  // Генерирует CSS свойства для свечения на основе цвета и интенсивности
  function getGlowCSS(color, intensity) {
    const { r, g, b } = colorToRgb(color);
    // Базовый размер размытия для разных интенсивностей
    const baseBlur = { soft: 15, medium: 25, intense: 40 }[intensity] || 25;
    // Базовая непрозрачность для разных интенсивностей
    const baseOpacity = { soft: 0.4, medium: 0.6, intense: 0.8 }[intensity] || 0.6;
    
    return {
      boxShadow: `0 0 ${baseBlur}px rgba(${r}, ${g}, ${b}, ${baseOpacity}), 0 0 ${baseBlur * 1.5}px rgba(${r}, ${g}, ${b}, ${baseOpacity * 0.5})`,
      textShadow: `0 0 ${baseBlur * 0.5}px rgba(${r}, ${g}, ${b}, ${baseOpacity})`
    };
  }

  function createBadgeElement(badgeData = {}) {
    const badge = document.createElement('div');
    badge.className = 'iwtxz-diamond-badge';
    badge.dataset.position = badgeData.position || 'hidden';
    badge.dataset.glowIntensity = badgeData.glow_intensity || 'medium';
    badge.dataset.glowSpeed = badgeData.glow_speed || 'normal';
    
    const color = formatColor(badgeData.glow_color);
    const { r, g, b } = colorToRgb(color);
    
    badge.style.setProperty('--diamond-color', color);
    badge.style.setProperty('--diamond-r', String(r));
    badge.style.setProperty('--diamond-g', String(g));
    badge.style.setProperty('--diamond-b', String(b));
    badge.style.setProperty('--glow-speed', badgeData.glow_speed === 'slow' ? '3s' : badgeData.glow_speed === 'fast' ? '1.5s' : '2.5s');
    
    const glowStyle = getGlowCSS(color, badgeData.glow_intensity || 'medium');
    Object.assign(badge.style, glowStyle);
    
    badge.innerHTML = `
      <svg class="diamond-icon" viewBox="0 0 24 24" aria-hidden="true" width="20" height="20">
        <path fill="currentColor" d="M12 2l5 7h-10l5-7zm0 20l5-7h-10l5 7zm6-9l5-7h-10l5 7zm-12 0l5-7h10l-5 7z" opacity="0.8"/>
        <path stroke="currentColor" stroke-width="1" fill="none" d="M12 2l5 7m0 4l5 7m-10 0l-5 7m0-4l-5-7m10 4l5-7m-10 0l-5 7"/>
      </svg>
      <span class="badge-label">Diamond</span>
    `;
    
    return badge;
  }

  function createReferralPanel() {
    const panel = document.createElement('div');
    panel.className = 'referral-panel';
    panel.innerHTML = `
      <div class="referral-section">
        <h3 class="referral-title">🔗 Реферальная система</h3>
        
        <div class="referral-link-section">
          <h4>Ваша реферальная ссылка</h4>
          <div class="referral-input-group">
            <input class="referral-link-input" id="referralLinkInput" type="text" readonly placeholder="Загружаю ссылку...">
            <button class="referral-copy-btn" id="referralCopyBtn" type="button" aria-label="Скопировать ссылку">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1 0-2 1-2 2v14h2V3h12V1zm3 4H8c-1 0-2 1-2 2v14c0 1 1 2 2 2h11c1 0 2-1 2-2V7c0-1-1-2-2-2zm0 16H8V7h11v14z"/></svg>
            </button>
            <button class="referral-refresh-btn" id="referralRefreshBtn" type="button" aria-label="Создать новую ссылку">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13c0 3.3 2.7 6 6 6 1.4 0 2.7-.5 3.8-1.3l1.4 1.4c-1.4 1.1-3.2 1.9-5.2 1.9-4.4 0-8-3.6-8-8h-3l4-4 4 4H5zm14-6c0-3.3-2.7-6-6-6-1.4 0-2.7.5-3.8 1.3l-1.4-1.4c1.4-1.1 3.2-1.9 5.2-1.9 4.4 0 8 3.6 8 8h3l-4 4-4-4h3z"/></svg>
            </button>
          </div>
          <p class="referral-hint">Поделитесь этой ссылкой с друзьями. Когда они зарегистрируются и заполнят профиль, вы получите значок Diamond!</p>
        </div>

        <div class="referral-invites-section">
          <h4>Приглашённые пользователи</h4>
          <div class="referral-invites-list" id="referralInvitesList">
            <p class="referral-empty">Пока никто не зарегистрировался по вашей ссылке</p>
          </div>
        </div>

        <div class="referral-badges-section">
          <h4>Ваши заработанные значки Diamond</h4>
          <div class="referral-badges-list" id="referralBadgesList">
            <p class="referral-empty">У вас ещё нет значков Diamond</p>
          </div>
        </div>
      </div>

      <div class="badge-customizer">
        <h3 class="referral-title">✨ Настройка значка</h3>
        
        <div class="customizer-section">
          <label class="customizer-label">Цвет свечения</label>
          <div class="color-picker-group">
            <input class="color-picker" id="badgeColorPicker" type="color" value="#ffffff">
            <input class="color-text" id="badgeColorText" type="text" placeholder="#ffffff" maxlength="7">
          </div>
        </div>

        <div class="customizer-section">
          <label class="customizer-label">Интенсивность свечения</label>
          <div class="glow-options">
            ${glowStyles.map(style => `
              <label class="option-label">
                <input type="radio" name="glowIntensity" value="${style.id}" data-class="${style.cssClass}">
                <span>${style.label}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="customizer-section">
          <label class="customizer-label">Скорость анимации</label>
          <div class="speed-options">
            ${glowSpeeds.map(speed => `
              <label class="option-label">
                <input type="radio" name="glowSpeed" value="${speed.id}" data-class="${speed.cssClass}">
                <span>${speed.label}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="customizer-section">
          <label class="customizer-label">Расположение значка</label>
          <div class="position-options">
            ${badgePositions.map(pos => `
              <label class="position-label">
                <input type="radio" name="badgePosition" value="${pos.id}">
                <span class="position-name">${pos.label}</span>
                <span class="position-desc">${pos.description}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="badge-preview">
          <div class="preview-label">Предпросмотр</div>
          <div class="preview-container" id="badgePreview">
            <!-- Badge preview will be rendered here -->
          </div>
        </div>

        <button class="save-badge-settings" id="saveBadgeSettingsBtn" type="button">Сохранить настройки</button>
      </div>
    `;

    return panel;
  }

  function setupEventListeners(panel, context = {}) {
    const colorPicker = panel.querySelector('#badgeColorPicker');
    const colorText = panel.querySelector('#badgeColorText');
    const glowIntensityInputs = panel.querySelectorAll('input[name="glowIntensity"]');
    const glowSpeedInputs = panel.querySelectorAll('input[name="glowSpeed"]');
    const badgePositionInputs = panel.querySelectorAll('input[name="badgePosition"]');
    const previewContainer = panel.querySelector('#badgePreview');
    const saveBadgeBtn = panel.querySelector('#saveBadgeSettingsBtn');

    // Load saved settings
    const loadSettings = () => {
      const settings = context.badgeSettings || {};
      colorPicker.value = formatColor(settings.glow_color);
      colorText.value = formatColor(settings.glow_color);
      
      const intensity = settings.glow_intensity || 'medium';
      const speed = settings.glow_speed || 'normal';
      const position = settings.position || 'hidden';
      
      panel.querySelector(`input[value="${intensity}"][name="glowIntensity"]`)?.setAttribute('checked', 'checked');
      panel.querySelector(`input[value="${speed}"][name="glowSpeed"]`)?.setAttribute('checked', 'checked');
      panel.querySelector(`input[value="${position}"][name="badgePosition"]`)?.setAttribute('checked', 'checked');
      
      updatePreview();
    };

    const updatePreview = () => {
      previewContainer.innerHTML = '';
      const badgeData = {
        glow_color: formatColor(colorPicker.value),
        glow_intensity: Array.from(glowIntensityInputs).find(i => i.checked)?.value || 'medium',
        glow_speed: Array.from(glowSpeedInputs).find(i => i.checked)?.value || 'normal',
        position: Array.from(badgePositionInputs).find(i => i.checked)?.value || 'hidden'
      };
      const badge = createBadgeElement(badgeData);
      previewContainer.appendChild(badge);
    };

    colorPicker.addEventListener('change', (e) => {
      colorText.value = formatColor(e.target.value);
      updatePreview();
    });

    colorText.addEventListener('change', (e) => {
      const color = formatColor(e.target.value);
      colorText.value = color;
      colorPicker.value = color;
      updatePreview();
    });

    glowIntensityInputs.forEach(input => {
      input.addEventListener('change', updatePreview);
    });

    glowSpeedInputs.forEach(input => {
      input.addEventListener('change', updatePreview);
    });

    badgePositionInputs.forEach(input => {
      input.addEventListener('change', updatePreview);
    });

    saveBadgeBtn.addEventListener('click', async () => {
      const badgeData = {
        glow_color: formatColor(colorPicker.value),
        glow_intensity: Array.from(glowIntensityInputs).find(i => i.checked)?.value || 'medium',
        glow_speed: Array.from(glowSpeedInputs).find(i => i.checked)?.value || 'normal',
        position: Array.from(badgePositionInputs).find(i => i.checked)?.value || 'hidden'
      };

      if (context.onSaveBadge) {
        await context.onSaveBadge(badgeData);
      }
    });

    loadSettings();
  }

  function setupReferralLinkManagement(panel, context = {}) {
    const linkInput = panel.querySelector('#referralLinkInput');
    const copyBtn = panel.querySelector('#referralCopyBtn');
    const refreshBtn = panel.querySelector('#referralRefreshBtn');
    const invitesList = panel.querySelector('#referralInvitesList');
    const badgesList = panel.querySelector('#referralBadgesList');

    const loadReferralLink = async () => {
      if (context.onLoadReferralLink) {
        const link = await context.onLoadReferralLink();
        if (link) {
          linkInput.value = link;
        }
      }
    };

    const loadInvites = async () => {
      if (context.onLoadInvites) {
        const invites = await context.onLoadInvites();
        if (invites && invites.length > 0) {
          invitesList.innerHTML = invites.map(invite => `
            <div class="invite-item">
              <span class="invite-username">${invite.username || 'Пользователь'}</span>
              <span class="invite-status ${invite.profile_completed_at ? 'completed' : 'registered'}">
                ${invite.profile_completed_at ? '✓ Профиль заполнен' : '⏳ Регистрация'}
              </span>
            </div>
          `).join('');
        }
      }
    };

    const loadBadges = async () => {
      if (context.onLoadBadges) {
        const badges = await context.onLoadBadges();
        if (badges && badges.length > 0) {
          badgesList.innerHTML = badges.map((badge, idx) => `
            <div class="badge-item">
              ${createBadgeElement(badge).outerHTML}
              <div class="badge-info">
                <span class="badge-from">От: ${badge.earned_from_username || 'пользователя'}</span>
                <span class="badge-date">${new Date(badge.created_at).toLocaleDateString('ru-RU')}</span>
              </div>
            </div>
          `).join('');
        }
      }
    };

    copyBtn.addEventListener('click', async () => {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(linkInput.value);
          const originalText = copyBtn.innerHTML;
          copyBtn.innerHTML = '✓';
          setTimeout(() => {
            copyBtn.innerHTML = originalText;
          }, 2000);
        } catch (err) {
          console.error('Failed to copy:', err);
        }
      }
    });

    refreshBtn.addEventListener('click', async () => {
      if (context.onCreateReferralLink) {
        refreshBtn.disabled = true;
        try {
          const newLink = await context.onCreateReferralLink();
          if (newLink) {
            linkInput.value = newLink;
            await loadInvites();
          }
        } finally {
          refreshBtn.disabled = false;
        }
      }
    });

    loadReferralLink();
    loadInvites();
    loadBadges();
  }

  window.IwtxzReferralSystem.createPanel = createReferralPanel;
  window.IwtxzReferralSystem.setupEventListeners = setupEventListeners;
  window.IwtxzReferralSystem.setupReferralLinkManagement = setupReferralLinkManagement;
  window.IwtxzReferralSystem.createBadgeElement = createBadgeElement;
  window.IwtxzReferralSystem.formatColor = formatColor;
  window.IwtxzReferralSystem.getGlowCSS = getGlowCSS;

})();
