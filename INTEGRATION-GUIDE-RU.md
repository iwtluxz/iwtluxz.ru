# 🚀 Инструкция По Интеграции Реферальной Системы

**Пошаговая инструкция для интеграции реферальной системы в существующий проект iwtxz.ru**

## 📋 Оглавление

1. [Предварительная Подготовка](#предварительная-подготовка)
2. [Шаг 1: Развёртывание Базы Данных](#шаг-1-развёртывание-базы-данных)
3. [Шаг 2: Подключение Файлов](#шаг-2-подключение-файлов)
4. [Шаг 3: Добавление Вкладки в Профиль](#шаг-3-добавление-вкладки-в-профиль)
5. [Шаг 4: Обработка Завершения Профиля](#шаг-4-обработка-завершения-профиля)
6. [Шаг 5: Тестирование](#шаг-5-тестирование)
7. [Решение Проблем](#решение-проблем)

---

## 🔍 Предварительная Подготовка

### Убедитесь, что у вас есть:

- ✅ Суpabase проект с настроенной аутентификацией
- ✅ Таблица `profile_accounts` с полями: `user_id`, `username`
- ✅ Таблица `profile_published` с полями: `user_id`, `username`
- ✅ Файл `profile.html` - главная страница профиля
- ✅ Файл `profile.js` - скрипт управления профилем
- ✅ Доступ к SQL Editor в Supabase Dashboard

### Проверка Суpabase Подключения

```javascript
// В консоли браузера
console.log(window.supabase.auth); // Должен быть объект

// Получить текущего пользователя
const { data: { user } } = await supabase.auth.getUser();
console.log(user); // Должны быть данные пользователя
```

---

## 📌 Шаг 1: Развёртывание Базы Данных

### 1.1 Откройте Supabase Dashboard

```
https://app.supabase.com > Your Project > SQL Editor
```

### 1.2 Загрузите SQL скрипт

**Выберите один из вариантов:**

**Вариант A: Копировать-Вставить (рекомендуется)**

1. Откройте файл: `supabase/referral-system-ru.sql`
2. Скопируйте весь текст (Ctrl+A, Ctrl+C)
3. В Supabase > SQL Editor > Вставьте (Ctrl+V)
4. Нажмите **"Run"** (или Ctrl+Enter)

**Вариант B: Через Миграции (для Supabase CLI)**

```bash
# Если используете Supabase CLI
cp supabase/referral-system-ru.sql supabase/migrations/
supabase db push
```

### 1.3 Проверьте Результат

Если успешно, вы должны увидеть в SQL Editor:

```
✓ 3 tables created (referral_links, referral_registrations, earned_badges)
✓ RLS policies applied
✓ Functions created
```

### 1.4 Проверьте Таблицы

Выполните в SQL Editor:

```sql
-- Проверить таблицы
SELECT * FROM information_schema.tables 
WHERE table_name LIKE 'referral%' 
AND table_schema = 'public';

-- Результат должен показать 3 таблицы
```

---

## 📌 Шаг 2: Подключение Файлов

### 2.1 Скопируйте Файлы в Проект

**Копировать эти файлы:**

```bash
# JavaScript (Бэкенд)
cp referral-backend-ru.js /path/to/project/
cp referral-auth-ru.js /path/to/project/

# JavaScript (Фронтенд)
cp referral-system.js /path/to/project/
cp referral-integration-example-ru.js /path/to/project/

# Стили
cp referral-system-ru.css /path/to/project/
```

### 2.2 Обновите HTML (`profile.html`)

Добавьте ссылку на CSS в `<head>`:

```html
<!DOCTYPE html>
<html>
<head>
  <!-- ... другие теги ... -->
  
  <!-- ДОБАВИТЬ: Стили реферальной системы -->
  <link rel="stylesheet" href="referral-system-ru.css">
  
  <!-- ... остальные стили ... -->
</head>
<body>
  <!-- ... ваше содержимое ... -->

  <!-- ДОБАВИТЬ: Скрипты в правильном порядке ПЕРЕД </body> -->
  
  <!-- Supabase должна быть загружена первой -->
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  
  <!-- Затем наши модули в этом порядке: -->
  <script src="referral-backend-ru.js"></script>
  <script src="referral-auth-ru.js"></script>
  <script src="referral-system.js"></script>
  <script src="referral-integration-example-ru.js"></script>
  
  <!-- И остальные скрипты профиля в конце -->
  <script src="profile.js"></script>
  
</body>
</html>
```

### 2.3 Проверьте Загрузку

В консоли браузера (F12):

```javascript
// Все модули должны быть доступны
console.log(window.IwtxzReferralBackend);     // ✓ объект
console.log(window.IwtxzReferralAuth);        // ✓ объект
console.log(window.IwtxzReferralSystem);      // ✓ объект
console.log(window.IwtxzReferralIntegration); // ✓ объект
```

Если вывод `undefined` - проверьте консоль на ошибки загрузки.

---

## 📌 Шаг 3: Добавление Вкладки в Профиль

### 3.1 Добавьте HTML для Вкладки

В файле `profile.html`, в контейнер вкладок профиля:

```html
<!-- Контейнер вкладок профиля -->
<div class="profile-tabs">
  
  <!-- Существующие вкладки ... -->
  
  <!-- ДОБАВИТЬ: Вкладка для рефералов -->
  <div class="profile-tab" data-tab="referral">
    <h2>💎 Реферальная система</h2>
    <div id="referral-panel-container"></div>
  </div>
  
</div>
```

### 3.2 Добавьте JavaScript для Создания Панели

В файле `profile.js`, после инициализации профиля:

```javascript
// После того как профиль загружен и пользователь аутентифицирован

async function initializeReferralPanel() {
  // Дождаться загрузки модулей
  if (!window.IwtxzReferralSystem) {
    console.warn('Реферальная система не загружена');
    return;
  }

  try {
    // Создать панель рефералов
    const referralPanel = window.IwtxzReferralSystem.createPanel();
    
    // Добавить в контейнер
    const container = document.getElementById('referral-panel-container');
    if (container) {
      container.appendChild(referralPanel);
      console.log('Панель рефералов добавлена');
    }
  } catch (err) {
    console.error('Ошибка инициализации панели рефералов:', err);
  }
}

// Вызвать при готовности профиля
document.addEventListener('profile:ready', initializeReferralPanel);

// Или просто вызвать после загрузки
setTimeout(initializeReferralPanel, 2000);
```

### 3.3 Проверьте Результат

1. Откройте страницу профиля
2. Прокрутите вниз до вкладок
3. Вы должны увидеть вкладку "💎 Реферальная система"
4. Кликните на неё - должна загрузиться панель

---

## 📌 Шаг 4: Обработка Завершения Профиля

### 4.1 Добавьте Событие Завершения Профиля

В файле `profile.js`, где профиль публикуется:

```javascript
// Там где вы сохраняете/публикуете профиль:

async function publishProfile() {
  try {
    // ... ваш код сохранения профиля ...
    
    // ДОБАВИТЬ: После успешного сохранения
    // Отметить профиль как завершённый в реферальной системе
    const marked = await window.IwtxzReferralBackend.markProfileAsCompleted();
    
    if (marked) {
      console.log('Профиль отмечен завершённым');
      
      // Показать поздравительное окно
      const { data: { user } } = await supabase.auth.getUser();
      window.IwtxzReferralAuth.showReferralCompletionPrompt?.(user?.user_metadata?.username);
      
      // Перезагрузить данные рефералов
      setTimeout(() => {
        // Обновить информацию о рефералах
        window.IwtxzReferralIntegration?.loadAndDisplayBadges?.();
        window.IwtxzReferralIntegration?.loadReferralInfo?.();
      }, 1000);
    }
  } catch (err) {
    console.error('Ошибка при завершении профиля:', err);
  }
}
```

### 4.2 Альтернатива: Используйте События

Если у вас есть система событий:

```javascript
// Когда профиль завершён, отправить событие:
document.dispatchEvent(new Event('profile:completed'));

// Система рефералов автоматически это обработает:
document.addEventListener('profile:completed', async () => {
  await window.IwtxzReferralBackend.markProfileAsCompleted();
  // Панель обновится автоматически
});
```

---

## 📌 Шаг 5: Тестирование

### 5.1 Тест 1: Создание Реферальной Ссылки

```javascript
// В консоли браузера (F12)

// Получить ссылку
const link = await window.IwtxzReferralBackend.getReferralLink();

console.log('Ссылка:', link);
// Результат: https://iwtxz.su/?ref=abc12345

// Проверить что ссылка валидна
console.assert(link.includes('?ref='), 'Ссылка должна содержать код');
```

### 5.2 Тест 2: Регистрация по Ссылке

**Сценарий:**
1. User A: Копирует свою ссылку (из реферальной системы)
2. User B: Переходит по ссылке `?ref=...`
3. User B: Регистрируется
4. User B: Заполняет профиль

**Проверка:**

```javascript
// В браузере User A:
const users = await window.IwtxzReferralBackend.getInvitedUsers();
console.log(users);

// Результат должен содержать User B:
// { 
//   username: "userB",
//   registered_at: "2024-01-15T12:00:00Z",
//   profile_completed_at: null  (до завершения)
// }
```

### 5.3 Тест 3: Выдача Значка

**После того как User B завершит профиль:**

```javascript
// В браузере User A:
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
console.log(badges);

// Результат должен содержать новый значок:
// {
//   id: "uuid",
//   badge_type: "diamond",
//   glow_color: "#ffffff",
//   glow_intensity: "medium",
//   glow_speed: "normal",
//   position: "hidden",  (может быть скрыт по умолчанию)
//   earned_from_username: "userB"
// }
```

### 5.4 Тест 4: Кастомизация Значка

```javascript
// Обновить внешний вид значка
const success = await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",      // Фиолетовый
  glow_intensity: "intense",   // Яркое
  glow_speed: "fast",          // Быстро
  position: "name"             // На имени профиля
});

console.log('Обновлено:', success);

// Проверить что изменения сохранены
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
console.log(badges[0].glow_color); // "#667eea"
```

---

## 🐛 Решение Проблем

### Проблема 1: "TypeError: Cannot read property 'getReferralLink' of undefined"

**Причина:** Модули не загружены

**Решение:**
```javascript
// Проверить что модули загружены
console.log(window.IwtxzReferralBackend);

// Если undefined - проверить:
// 1. Скрипты подключены в правильном порядке в HTML
// 2. Нет ошибок в консоли при загрузке
// 3. Суpabase загружена первой

// Дождаться загрузки вручную:
setTimeout(async () => {
  const link = await window.IwtxzReferralBackend.getReferralLink();
  console.log(link);
}, 2000);
```

### Проблема 2: "RLS policy violation"

**Причина:** RLS политики не применены

**Решение:**
```bash
# 1. Проверить в SQL Editor:
SELECT * FROM pg_policies 
WHERE tablename LIKE 'referral%';

# 2. Если политик нет - переполнить SQL скрипт:
# supabase/referral-system-ru.sql

# 3. Убедиться что RLS включен:
ALTER TABLE public.referral_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earned_badges ENABLE ROW LEVEL SECURITY;
```

### Проблема 3: Код реферальной ссылки не сохраняется

**Причина:** localStorage не работает или разные домены

**Решение:**
```javascript
// Проверить localStorage
console.log(localStorage.getItem('iwtxz:referral:code'));

// Вручную установить
localStorage.setItem('iwtxz:referral:code', 'abc12345');

// Проверить что домены совпадают:
// - Регистрация: https://iwtxz.ru
// - Переход по ссылке: https://iwtxz.ru/?ref=...
// (должны быть одинаковыми!)
```

### Проблема 4: Значок не выдаётся при завершении профиля

**Причина:** Функция `markProfileAsCompleted()` не вызывается

**Решение:**
```javascript
// Вручную отметить профиль:
const success = await window.IwtxzReferralBackend.markProfileAsCompleted();
console.log('Отмечено:', success);

// Проверить что регистрация есть:
const users = await window.IwtxzReferralBackend.getInvitedUsers();
console.log(users);
// Должен быть пользователь с profile_completed_at: null
```

### Проблема 5: Панель рефералов не отображается

**Причина:** HTML контейнер не найден или CSS не загружена

**Решение:**
```javascript
// Проверить что контейнер есть
const container = document.getElementById('referral-panel-container');
console.log('Контейнер:', container);

// Проверить что CSS загружена
const styles = document.styleSheets;
console.log('CSS загружена:', Array.from(styles).some(s => s.href?.includes('referral')));

// Вручную создать панель
if (window.IwtxzReferralSystem) {
  const panel = window.IwtxzReferralSystem.createPanel();
  document.body.appendChild(panel);
}
```

---

## ✅ Контрольный Список

Перед запуском в продакшен проверьте:

- [ ] SQL скрипт выполнен (3 таблицы созданы)
- [ ] RLS политики применены (8 политик)
- [ ] Все файлы скопированы в проект
- [ ] Все скрипты подключены в HTML в правильном порядке
- [ ] Вкладка "Реферальная система" видна в профиле
- [ ] Реферальная ссылка копируется в буфер обмена
- [ ] Список приглашённых отображается
- [ ] Значки отображаются после завершения профиля
- [ ] Значки можно кастомизировать
- [ ] Нет ошибок в консоли браузера (F12)
- [ ] Работает на мобильных устройствах

---

## 🎉 Готово!

Система интегрирована и готова к использованию!

**Следующие шаги:**
1. Пригласите тестовых пользователей
2. Проверьте весь поток регистрации
3. Настройте цвета и стили под вашу тему
4. Объявите пользователям о программе

**Поддержка:** Смотрите `REFERRAL-SYSTEM-RU.md` для полной документации

---

**Версия:** 1.0.0  
**Последнее обновление:** Январь 2024
