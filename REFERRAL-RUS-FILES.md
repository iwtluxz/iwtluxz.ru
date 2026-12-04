# 🇷🇺 Реферальная Система - Русская Версия

Полное описание реферальной системы с значками Diamond на русском языке.

## 📁 Файлы Проекта

### SQL (База Данных)
- **`supabase/referral-system-ru.sql`** - Полная схема БД с русскими комментариями
  - Таблицы: referral_links, referral_registrations, earned_badges
  - RLS политики для безопасности
  - 4 RPC функции для управления
  - Полная документация в комментариях

### JavaScript (Бэкенд)
- **`referral-backend-ru.js`** - API слой для Supabase
  - `getReferralLink()` - получить ссылку
  - `createReferralLink()` - создать новую ссылку
  - `getInvitedUsers()` - список приглашённых
  - `getEarnedBadges()` - список заработанных значков
  - `updateBadgeSettings()` - обновить настройки значка
  - `markProfileAsCompleted()` - отметить профиль
  - `registerViaReferral()` - зарегистрировать по ссылке

- **`referral-auth-ru.js`** - Обработка аутентификации и регистрации
  - `getReferralCodeFromURL()` - получить код из URL
  - `storeReferralCode()` - сохранить код в localStorage
  - `clearStoredReferralCode()` - очистить сохранённый код
  - `applyReferralAfterRegistration()` - применить рефераль после регистрации
  - `showReferralCompletionPrompt()` - показать поздравительное окно

### JavaScript (Фронтенд)
- **`referral-system.js`** - UI компоненты (не переводился, есть комментарии на русском)
  - `createPanel()` - создать панель рефералов
  - `createBadgeElement()` - создать элемент значка
  - Кастомизация внешнего вида (цвет, интенсивность, скорость, положение)

- **`referral-integration-example-ru.js`** - Пример интеграции с полным кодом
  - `initializeReferralSystem()` - инициализация при загрузке
  - `loadAndDisplayBadges()` - загрузить и показать значки
  - `loadReferralInfo()` - загрузить информацию о рефералах
  - `setupProfileCompletionListener()` - обработка завершения профиля

### CSS (Стили)
- **`referral-system-ru.css`** - Полные стили с русскими комментариями
  - Стили значков Diamond с анимацией свечения
  - Панель рефералов (двухколонная)
  - Реферальная ссылка и кнопка копирования
  - Кастомизация (выбор цвета, интенсивность, скорость, положение)
  - Список приглашённых пользователей
  - Модальное окно завершения профиля
  - Адаптивный дизайн для мобильных

### Документация
- **`REFERRAL-SYSTEM-RU.md`** - Полная документация на русском
  - Обзор и возможности
  - Установка и настройка
  - Архитектура и схема БД
  - API справка со примерами
  - Безопасность и RLS
  - Решение проблем

- **`REFERRAL-SYSTEM.md`** - Оригинальная документация (на английском)
- **`REFERRAL-QUICK-START.md`** - Быстрый старт
- **`REFERRAL-IMPLEMENTATION-SUMMARY.md`** - Сводка реализации
- **`REFERRAL-DEPLOYMENT-CHECKLIST.md`** - Чек-лист развёртывания

## 🚀 Быстрый Старт

### 1. Развёртывание БД

```bash
# Загрузить в Supabase Dashboard > SQL Editor
supabase/referral-system-ru.sql
```

### 2. Подключить Файлы к HTML

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="referral-system-ru.css">
</head>
<body>
  <!-- Вкладка для рефералов в профиле -->
  <div id="referral-tab"></div>

  <!-- Скрипты в правильном порядке -->
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script src="referral-backend-ru.js"></script>
  <script src="referral-auth-ru.js"></script>
  <script src="referral-system.js"></script>
  <script src="referral-integration-example-ru.js"></script>
</body>
</html>
```

### 3. Инициализация

Система инициализируется автоматически при загрузке страницы.

Или вручную:

```javascript
await window.IwtxzReferralIntegration.initializeReferralSystem();
```

## 💡 Примеры Использования

### Получить Реферальную Ссылку

```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
console.log(link); // "https://iwtxz.su/?ref=abc12345"
```

### Показать Список Приглашённых

```javascript
const users = await window.IwtxzReferralBackend.getInvitedUsers();
users.forEach(user => {
  console.log(`${user.username} зарегистрирован ${user.registered_at}`);
  if (user.profile_completed_at) {
    console.log(`Профиль завершён ${user.profile_completed_at}`);
  }
});
```

### Получить Значки

```javascript
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
badges.forEach(badge => {
  console.log(`Значок от ${badge.earned_from_username}`);
  console.log(`Цвет: ${badge.glow_color}, Интенсивность: ${badge.glow_intensity}`);
});
```

### Обновить Внешний Вид Значка

```javascript
const updated = await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",      // Фиолетовый
  glow_intensity: "intense",   // Интенсивное
  glow_speed: "fast",          // Быстро
  position: "name"             // На имени
});
```

### Обработать Завершение Профиля

```javascript
// Событие срабатывает когда профиль завершён
document.addEventListener('profile:completed', async () => {
  // Автоматически отметит профиль и выдаст значок
  const marked = await window.IwtxzReferralBackend.markProfileAsCompleted();
  
  if (marked) {
    console.log('Значок выдан!');
  }
});
```

## 🔒 Безопасность

### Row Level Security (RLS)

Все данные защищены RLS политиками:

**referral_links:**
- Пользователь видит только свою ссылку
- Пользователь изменяет только свою ссылку

**referral_registrations:**
- Пользователь видит регистрации, где он referrer
- Пользователь видит свою регистрацию

**earned_badges:**
- Общественность видит значки, которые не скрыты
- Пользователь видит и изменяет только свои значки
- Значки выдаются только через RPC функции

### Генерация Кодов

Коды генерируются криптографически-безопасным способом:
- 48 бит энтропии
- Гарантированно уникальны
- Формат: 8-16 символов, lowercase alphanumeric

## 📊 Поток Данных

```
1. Пользователь A кликает "Скопировать ссылку"
   └─> Получает: https://iwtxz.su/?ref=abc12345

2. Пользователь A делится ссылкой с другом

3. Пользователь B кликает ссылку
   └─> Код abc12345 сохраняется в localStorage

4. Пользователь B регистрируется
   └─> register_referral() связывает его с User A

5. Пользователь B заполняет профиль
   └─> mark_profile_completed() выдаёт значок User A

6. Значок появляется в профиле User A
   └─> User A может кастомизировать внешний вид
```

## 🎨 Кастомизация Значка

Пользователь может изменять каждый параметр значка:

| Параметр | Варианты |
|----------|----------|
| **Цвет** | Любой HEX (#000000 - #FFFFFF) |
| **Интенсивность** | Мягкое, Среднее, Интенсивное |
| **Скорость** | Медленно, Нормально, Быстро |
| **Положение** | Скрыто, На имени, На боку, Пользовательское |

## 📱 Адаптивный Дизайн

Система работает на всех размерах экранов:
- 💻 **Desktop** - двухколонная сетка
- 📱 **Планшет** - одна колонна
- 📲 **Мобильный** - оптимизированный для мобильных

## 🐛 Решение Проблем

### Система не инициализируется

```javascript
// Проверить, что модули загружены
console.log(window.IwtxzReferralBackend); // должен быть объект
console.log(window.IwtxzReferralAuth);   // должен быть объект
```

### Значок не выдаётся

```javascript
// Проверить статус регистрации
const users = await window.IwtxzReferralBackend.getInvitedUsers();
console.log(users); // должен показать profile_completed_at

// Вручную отметить профиль
const marked = await window.IwtxzReferralBackend.markProfileAsCompleted();
```

### Ссылка не копируется

```javascript
// Проверить, что localStorage доступен
console.log(localStorage.getItem('iwtxz:referral:code'));

// Вручную скопировать в буфер обмена
const link = await window.IwtxzReferralBackend.getReferralLink();
navigator.clipboard.writeText(link);
```

## 📞 Поддержка

Для вопросов и проблем:
- Прочитайте `REFERRAL-SYSTEM-RU.md`
- Проверьте консоль браузера на ошибки
- Проверьте RLS политики в Supabase

## 📄 Версия

- **Версия:** 1.0.0
- **Последнее обновление:** Январь 2024
- **Язык:** Русский 🇷🇺

---

**Система готова к использованию!** 🎉

Все файлы содержат полные комментарии на русском языке для удобства разработки.
