# 💎 Реферальная Система - Шпаргалка

Быстрая справка по API и использованию системы.

## 🚀 Быстрый Старт

```javascript
// Получить ссылку и показать её
const link = await window.IwtxzReferralBackend.getReferralLink();
console.log(link); // "https://iwtxz.su/?ref=abc12345"

// Получить список приглашённых
const users = await window.IwtxzReferralBackend.getInvitedUsers();

// Получить значки
const badges = await window.IwtxzReferralBackend.getEarnedBadges();

// Обновить значок
await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",
  glow_intensity: "intense",
  glow_speed: "fast",
  position: "name"
});
```

---

## 📡 Backend API

### getReferralLink()
```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
// Возвращает: "https://iwtxz.su/?ref=abc12345" или null
```

### createReferralLink()
```javascript
const link = await window.IwtxzReferralBackend.createReferralLink();
// Создаёт новую ссылку, если нет
// Возвращает: "https://iwtxz.su/?ref=abc12345" или null
```

### getInvitedUsers()
```javascript
const users = await window.IwtxzReferralBackend.getInvitedUsers();
// Возвращает:
// [{
//   id: "uuid",
//   username: "user",
//   registered_at: "2024-01-01T12:00:00Z",
//   profile_completed_at: "2024-01-02T12:00:00Z" или null
// }]
```

### getEarnedBadges()
```javascript
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
// Возвращает:
// [{
//   id: "uuid",
//   badge_type: "diamond",
//   glow_color: "#ffffff",
//   glow_intensity: "medium",
//   glow_speed: "normal",
//   position: "hidden",
//   position_x: 0,
//   position_y: 0,
//   earned_from_username: "user"
// }]
```

### updateBadgeSettings(settings)
```javascript
const success = await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",      // HEX цвет
  glow_intensity: "medium",    // soft, medium, intense
  glow_speed: "normal",        // slow, normal, fast
  position: "name",            // hidden, name, sidebar, custom
  position_x: 0,              // только для custom
  position_y: 0               // только для custom
});
// Возвращает: true или false
```

### markProfileAsCompleted()
```javascript
const success = await window.IwtxzReferralBackend.markProfileAsCompleted();
// Вызывать когда пользователь завершил профиль
// Возвращает: true если значок выдан, false если уже был
```

### registerViaReferral(code)
```javascript
const success = await window.IwtxzReferralBackend.registerViaReferral('abc12345');
// Вызывается при регистрации нового пользователя
// Возвращает: true если успешно, false если ошибка
```

### getProfileCompletion()
```javascript
const completed = await window.IwtxzReferralBackend.getProfileCompletion();
// Возвращает: true если профиль завершён, false если нет
```

---

## 🔐 Auth API

### getReferralCodeFromURL()
```javascript
const code = window.IwtxzReferralAuth.getReferralCodeFromURL();
// Получить код из параметра ?ref=
// Возвращает: "abc12345" или null
```

### storeReferralCode(code)
```javascript
const saved = window.IwtxzReferralAuth.storeReferralCode('abc12345');
// Сохранить код в localStorage
// Возвращает: true если успешно, false если ошибка
```

### clearStoredReferralCode()
```javascript
window.IwtxzReferralAuth.clearStoredReferralCode();
// Удалить сохранённый код
```

### applyReferralAfterRegistration()
```javascript
const applied = await window.IwtxzReferralAuth.applyReferralAfterRegistration();
// Применить рефераль после регистрации
// Возвращает: true если успешно, false если ошибка
```

### showReferralCompletionPrompt(username)
```javascript
window.IwtxzReferralAuth.showReferralCompletionPrompt('username');
// Показать модальное окно с поздравлением
```

---

## 🎨 UI API

### createPanel()
```javascript
const panel = window.IwtxzReferralSystem.createPanel();
// Создаёт всю панель рефералов (двухколонная)
// Возвращает: HTMLElement

// Добавить на страницу
document.getElementById('referral-container').appendChild(panel);
```

### createBadgeElement(badge)
```javascript
const badge = {
  glow_color: "#667eea",
  glow_intensity: "medium",
  glow_speed: "normal",
  position: "name"
};

const element = window.IwtxzReferralSystem.createBadgeElement(badge);
// Создаёт элемент значка Diamond
// Возвращает: HTMLElement
```

---

## 🔧 Integration API

### initializeReferralSystem()
```javascript
await window.IwtxzReferralIntegration.initializeReferralSystem();
// Инициализирует всю систему при загрузке
```

### loadAndDisplayBadges()
```javascript
await window.IwtxzReferralIntegration.loadAndDisplayBadges();
// Загружает и показывает все значки
```

### loadReferralInfo()
```javascript
await window.IwtxzReferralIntegration.loadReferralInfo();
// Загружает информацию о рефералах
```

### displayBadge(badge)
```javascript
window.IwtxzReferralIntegration.displayBadge({
  id: "uuid",
  position: "name",
  glow_color: "#667eea",
  ...
});
// Показывает один значок на странице
```

### updateBadgeCounter(count)
```javascript
window.IwtxzReferralIntegration.updateBadgeCounter(5);
// Обновляет счётчик значков в интерфейсе
```

---

## 🎯 Параметры

### Цвета (glow_color)
```
#ffffff - Белый
#667eea - Фиолетовый
#ff4b6e - Розовый
#00d4ff - Голубой
#00ff88 - Зелёный
#ff9500 - Оранжевый
#ffb81c - Жёлтый
#000000 - Чёрный
(любой HEX от #000000 до #FFFFFF)
```

### Интенсивность (glow_intensity)
```
soft    - Мягкое (40% opacity)
medium  - Среднее (60% opacity)
intense - Интенсивное (80% opacity)
```

### Скорость (glow_speed)
```
slow   - Медленно (3.5s)
normal - Нормально (2.5s)
fast   - Быстро (1.5s)
```

### Положение (position)
```
hidden  - Скрыто (видит только владелец)
name    - На имени (рядом с именем профиля)
sidebar - На боку (в боковой колонке)
custom  - Пользовательское (position_x, position_y)
```

---

## 📊 Объекты

### User Object
```javascript
{
  id: "uuid",
  username: "username",
  registered_at: "2024-01-15T12:30:00Z",
  profile_completed_at: "2024-01-16T14:45:00Z" // или null
}
```

### Badge Object
```javascript
{
  id: "uuid",
  owner_id: "uuid",
  earned_from_user_id: "uuid",
  badge_type: "diamond",
  glow_color: "#667eea",
  glow_intensity: "medium",
  glow_speed: "normal",
  position: "name",
  position_x: 0,
  position_y: 0,
  created_at: "2024-01-15T12:00:00Z",
  updated_at: "2024-01-15T12:00:00Z",
  earned_from_username: "username"
}
```

---

## 🔄 События

### profile:completed
```javascript
// Когда профиль завершён
document.addEventListener('profile:completed', async () => {
  await window.IwtxzReferralBackend.markProfileAsCompleted();
  // Панель обновится автоматически
});

// Или отправить событие вручную
document.dispatchEvent(new Event('profile:completed'));
```

---

## 🐛 Быстрое Решение Проблем

### Проверить что система загружена
```javascript
console.log(window.IwtxzReferralBackend);     // должен быть объект
console.log(window.IwtxzReferralAuth);        // должен быть объект
console.log(window.IwtxzReferralSystem);      // должен быть объект
```

### Получить ссылку вручную
```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
navigator.clipboard.writeText(link);
```

### Проверить сохранённый код
```javascript
localStorage.getItem('iwtxz:referral:code');
localStorage.setItem('iwtxz:referral:code', 'abc12345');
localStorage.removeItem('iwtxz:referral:code');
```

### Вручную отметить профиль
```javascript
const marked = await window.IwtxzReferralBackend.markProfileAsCompleted();
console.log('Отмечено:', marked);
```

### Обновить всё
```javascript
await window.IwtxzReferralIntegration.loadAndDisplayBadges();
await window.IwtxzReferralIntegration.loadReferralInfo();
```

---

## 📚 Файлы

| Файл | Класс |
|------|-------|
| `referral-backend-ru.js` | `window.IwtxzReferralBackend` |
| `referral-auth-ru.js` | `window.IwtxzReferralAuth` |
| `referral-system.js` | `window.IwtxzReferralSystem` |
| `referral-integration-example-ru.js` | `window.IwtxzReferralIntegration` |

---

## 🎨 CSS Классы

```css
/* Контейнер панели */
.referral-panel

/* Раздел панели */
.referral-section

/* Значок Diamond */
.iwtxz-diamond-badge
.iwtxz-diamond-badge[data-glow-intensity="soft"]
.iwtxz-diamond-badge[data-glow-intensity="medium"]
.iwtxz-diamond-badge[data-glow-intensity="intense"]
.iwtxz-diamond-badge[data-glow-speed="slow"]
.iwtxz-diamond-badge[data-glow-speed="normal"]
.iwtxz-diamond-badge[data-glow-speed="fast"]
.iwtxz-diamond-badge[data-position="hidden"]
.iwtxz-diamond-badge[data-position="name"]
.iwtxz-diamond-badge[data-position="sidebar"]
.iwtxz-diamond-badge[data-position="custom"]

/* Список приглашённых */
.invited-users-list
.invited-user-row
.user-name
.badge-awarded
.badge-pending

/* Модальное окно */
.referral-completion-prompt
.referral-prompt-content
.referral-prompt-btn.primary
.referral-prompt-btn.secondary
```

---

## 🌐 Переменные CSS

```css
/* Для значка Diamond */
--diamond-color: #ffffff;
--diamond-r: 255;
--diamond-g: 255;
--diamond-b: 255;
--glow-speed: 2.5s;
--glow-intensity: 0.6;
```

---

## 📞 Контакты

- 📖 Документация: `REFERRAL-SYSTEM-RU.md`
- 🚀 Интеграция: `INTEGRATION-GUIDE-RU.md`
- 📋 Начало: `README-REFERRAL-RU.md`

---

**Версия:** 1.0.0  
**Язык:** 🇷🇺 Русский  
**Последнее обновление:** Январь 2024
