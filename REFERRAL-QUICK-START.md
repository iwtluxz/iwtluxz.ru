# Быстрый Старт - Система Рефералов

## 📋 Что было добавлено

Система рефералов включает в себя:

### 1. **Базовые файлы**
- `referral-system.sql` - SQL схема и функции для БД
- `referral-system.js` - UI компоненты и логика интерфейса
- `referral-system.css` - Стили для значков и панели
- `referral-backend.js` - Взаимодействие с Supabase API
- `referral-auth.js` - Обработка регистрации через рефералы
- `REFERRAL-SYSTEM.md` - Полная документация

### 2. **Обновлены файлы**
- `profile.html` - Добавлены ссылки на скрипты и CSS

## 🚀 Развёртывание

### Шаг 1: Запустить миграцию БД

1. Откройте [Supabase Console](https://app.supabase.com)
2. Выберите ваш проект
3. Перейдите в **SQL Editor**
4. Создайте новый запрос
5. Скопируйте содержимое `supabase/referral-system.sql`
6. Запустите запрос

**Результат**: Должны создаться 3 таблицы и несколько RPC функций

### Шаг 2: Проверить инициализацию

```bash
# Проверить в SQL Editor, что таблицы созданы:
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('referral_links', 'referral_registrations', 'earned_badges');
```

### Шаг 3: Интегрировать в профиль

В файле, где вы инициализируете профиль (обычно `profile-settings.js` или `profile.js`), добавьте:

```javascript
// После загрузки профиля пользователя
async function initializeReferralSystem() {
  if (!window.IwtxzReferralSystem || !window.IwtxzReferralBackend) {
    console.warn('Referral system not loaded');
    return;
  }

  // Создать панель
  const panel = window.IwtxzReferralSystem.createPanel();
  
  // Настроить слушатели кастомизации
  window.IwtxzReferralSystem.setupEventListeners(panel, {
    badgeSettings: (await window.IwtxzReferralBackend.getEarnedBadges())[0],
    onSaveBadge: async (settings) => {
      const success = await window.IwtxzReferralBackend.updateBadgeSettings(settings);
      if (success) {
        showNotification('Настройки значка сохранены!');
      }
    }
  });

  // Настроить управление рефералами
  window.IwtxzReferralSystem.setupReferralLinkManagement(panel, {
    onLoadReferralLink: () => window.IwtxzReferralBackend.getReferralLink(),
    onCreateReferralLink: () => window.IwtxzReferralBackend.createReferralLink(),
    onLoadInvites: () => window.IwtxzReferralBackend.getInvitedUsers(),
    onLoadBadges: () => window.IwtxzReferralBackend.getEarnedBadges()
  });

  // Добавить в DOM, например на вкладку
  const settingsTab = document.querySelector('[data-tab="settings"]');
  if (settingsTab) {
    settingsTab.appendChild(panel);
  }
}

// Вызвать после загрузки
initializeReferralSystem();
```

## 🔗 Как работают реферальные ссылки

### Для пользователя A (Реферер)
1. Открывает свой профиль
2. Переходит на вкладку "Реферальная система"
3. Копирует ссылку вида: `https://iwtxz.su/?ref=abc12345`
4. Делится с друзьями

### Для пользователя B (Приглашённый)
1. Кликает на реферальную ссылку
2. Перенаправляется на страницу с `?ref=abc12345` в URL
3. Регистрируется на платформе
4. Заполняет свой профиль
5. При сохранении профиля:
   - Система отмечает его профиль как завершённый
   - Пользователю A выдаётся значок Diamond

## ✨ Кастомизация Значков Diamond

После получения значка пользователь может:

1. **Выбрать цвет** свечения (любой HEX-цвет: #ff00ff, #00ff00, и т.д.)
2. **Выбрать интенсивность**:
   - Мягкое (soft) - нежное свечение
   - Среднее (medium) - стандартное свечение
   - Интенсивное (intense) - яркое свечение
3. **Выбрать скорость анимации**:
   - Медленная (slow) - 3.5 секунды
   - Нормальная (normal) - 2.5 секунды
   - Быстрая (fast) - 1.5 секунды
4. **Выбрать расположение**:
   - Скрыт (hidden) - значок не видно
   - На имени (name) - рядом с никнеймом
   - На боку (sidebar) - в боковой колонке
   - Пользовательское (custom) - собственное место

## 🧪 Тестирование

### Локальное тестирование

```javascript
// В консоли браузера:

// 1. Получить реферальную ссылку
const link = await window.IwtxzReferralBackend.getReferralLink();
console.log('Ваша ссылка:', link);

// 2. Получить список приглашённых
const invites = await window.IwtxzReferralBackend.getInvitedUsers();
console.log('Приглашённые:', invites);

// 3. Получить заработанные значки
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
console.log('Значки:', badges);

// 4. Обновить настройки значка
const success = await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: '#ff00ff',
  glow_intensity: 'intense',
  glow_speed: 'fast',
  position: 'name'
});
console.log('Сохранено:', success);
```

## 🔐 Безопасность

### Защиты, которые уже есть

- ✅ Row Level Security (RLS) на всех таблицах
- ✅ Коды рефералов генерируются криптографически безопасным способом
- ✅ Каждый пользователь может зарегистрироваться только один раз
- ✅ Значки выдаются только при завершённом профиле
- ✅ Пользователь может редактировать только свои значки

### Что нужно дополнительно

Убедитесь, что в вашем `profile-settings.js` или месте сохранения профиля есть вызов:

```javascript
// При опубликовании профиля
await window.IwtxzReferralBackend.markProfileAsCompleted();
```

## 📱 Примеры URL-адресов

```
# Регистрация через реферальную ссылку
https://iwtxz.su/?ref=abc12345

# После регистрации URL очищается
https://iwtxz.su/

# На странице профиля
https://iwtxz.su/profile.html?u=username
```

## 🐛 Решение проблем

### Проблема: Реферальная система не загружается

**Решение**: Убедитесь, что скрипты загружены в правильном порядке:
```html
<script src="backend-client.js" defer></script>
<script src="referral-system.js" defer></script>
<script src="referral-backend.js" defer></script>
<script src="referral-auth.js" defer></script>
```

### Проблема: Значки не отображаются

**Решение**: Проверьте, что CSS загружен:
```html
<link rel="stylesheet" href="referral-system.css">
```

### Проблема: Ошибка при сохранении значка

**Решение**: Убедитесь, что:
1. Вы авторизованы
2. У вас есть значки Diamond (выданные за приглашений)
3. Цвет указан в формате HEX (#RRGGBB)

## 📞 Поддержка

При возникновении проблем:
1. Откройте консоль браузера (F12)
2. Посмотрите на ошибки
3. Проверьте, что все скрипты загружены
4. Проверьте RLS политики в Supabase SQL Editor

## 🎯 Следующие шаги

После развёртывания рекомендуется:

1. Протестировать полный флоу регистрации
2. Добавить отслеживание аналитики (сколько человек использует рефералы)
3. Возможно добавить интеграцию с Discord для уведомлений
4. Рассмотреть систему достижений/уровней на основе рефералов
