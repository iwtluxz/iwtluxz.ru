# ✅ Чеклист Внедрения Системы Рефералов

## 1️⃣ Развёртывание БД

- [ ] Открыт Supabase SQL Editor
- [ ] Скопировано содержимое `supabase/referral-system.sql`
- [ ] Выполнен SQL скрипт как `postgres`
- [ ] Проверены созданные таблицы:
  - [ ] `public.referral_links`
  - [ ] `public.referral_registrations`
  - [ ] `public.earned_badges`
- [ ] Проверены RPC функции в "Functions" разделе
- [ ] Проверены RLS политики для каждой таблицы

**Команда для проверки:**
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('referral_links', 'referral_registrations', 'earned_badges');
```

## 2️⃣ Добавление Файлов на Сервер

- [ ] Загружены новые файлы:
  - [ ] `referral-system.js` - UI модуль
  - [ ] `referral-system.css` - Стили
  - [ ] `referral-backend.js` - API слой
  - [ ] `referral-auth.js` - Обработка аутентификации

- [ ] Добавлены файлы документации:
  - [ ] `REFERRAL-SYSTEM.md` - Полная документация
  - [ ] `REFERRAL-QUICK-START.md` - Быстрый старт
  - [ ] `REFERRAL-IMPLEMENTATION-SUMMARY.md` - Итоговый отчёт

## 3️⃣ Обновление HTML

- [ ] Обновлён `profile.html`:
  - [ ] Добавлена ссылка на `referral-system.css`
  - [ ] Добавлены скрипты в правильном порядке:
    1. `referral-system.js`
    2. `referral-backend.js`
    3. `referral-auth.js`

**Проверка в браузере:**
```javascript
// F12 → Console
console.log(window.IwtxzReferralSystem !== undefined);    // true
console.log(window.IwtxzReferralBackend !== undefined);   // true
console.log(window.IwtxzReferralAuth !== undefined);      // true
```

## 4️⃣ Интеграция в Профиль

### Вариант A: Если у вас есть система вкладок

- [ ] В файле, где инициализируются вкладки профиля, добавлена вкладка "Реферальная система"
- [ ] На эту вкладку добавлена панель:

```javascript
const referralPanel = window.IwtxzReferralSystem.createPanel();
// Добавить на вкладку
```

### Вариант B: Если панель добавляется отдельно

- [ ] Создан контейнер для панели в HTML
- [ ] Панель инициализируется после загрузки профиля

```javascript
const container = document.getElementById('referral-container');
const panel = window.IwtxzReferralSystem.createPanel();
container.appendChild(panel);
```

## 5️⃣ Обработка Регистрации

- [ ] В файле регистрации добавлена обработка реферального кода:

```javascript
// При загрузке страницы
const referralCode = window.IwtxzReferralAuth?.getReferralCodeFromURL();
if (referralCode) {
  window.IwtxzReferralAuth.storeReferralCode(referralCode);
}

// После успешной регистрации
await window.IwtxzReferralAuth?.applyReferralAfterRegistration();

// Показать приветственное окно
window.IwtxzReferralAuth?.showReferralCompletionPrompt(username);
```

## 6️⃣ Отметить Профиль как Завершённый

- [ ] В файле сохранения профиля добавлен вызов:

```javascript
// При опубликовании профиля
await window.IwtxzReferralBackend?.markProfileAsCompleted();
```

## 7️⃣ Инициализация Панели

- [ ] Создана инициализационная функция:

```javascript
async function initializeReferralSystem() {
  const panel = window.IwtxzReferralSystem.createPanel();
  
  window.IwtxzReferralSystem.setupEventListeners(panel, {
    onSaveBadge: async (settings) => {
      return await window.IwtxzReferralBackend.updateBadgeSettings(settings);
    }
  });

  window.IwtxzReferralSystem.setupReferralLinkManagement(panel, {
    onLoadReferralLink: () => window.IwtxzReferralBackend.getReferralLink(),
    onCreateReferralLink: () => window.IwtxzReferralBackend.createReferralLink(),
    onLoadInvites: () => window.IwtxzReferralBackend.getInvitedUsers(),
    onLoadBadges: () => window.IwtxzReferralBackend.getEarnedBadges()
  });

  // Добавить на страницу
  document.getElementById('referral-container')?.appendChild(panel);
}

// Вызвать после загрузки профиля
await initializeReferralSystem();
```

## 8️⃣ Отображение Значков на Профиле

- [ ] Добавлен код для отображения значков при просмотре профиля:

```javascript
// После загрузки профиля пользователя
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
badges.forEach(badge => {
  if (badge.position !== 'hidden') {
    const element = window.IwtxzReferralSystem.createBadgeElement(badge);
    
    if (badge.position === 'name') {
      document.querySelector('.profile-name').after(element);
    } else if (badge.position === 'sidebar') {
      document.querySelector('.profile-sidebar').appendChild(element);
    }
  }
});
```

## 9️⃣ Тестирование

### Тест 1: Создание реферальной ссылки
- [ ] Авторизован пользователь A
- [ ] Открыта вкладка "Реферальная система"
- [ ] Видна реферальная ссылка вида `?ref=xxxxx`
- [ ] Ссылка копируется в буфер обмена

**Команда в консоли:**
```javascript
await window.IwtxzReferralBackend.getReferralLink();
```

### Тест 2: Регистрация по ссылке
- [ ] Открыта реферальная ссылка пользователя A
- [ ] Зарегистрирован новый пользователь B
- [ ] URL изменился с `?ref=xxxxx` на обычный
- [ ] В консоли нет ошибок

**Проверка хранилища:**
```javascript
localStorage.getItem('iwtxz:referral:code');
```

### Тест 3: Выдача значка
- [ ] Пользователь B заполнил профиль полностью
- [ ] Сохранил профиль
- [ ] Пользователь A видит пользователя B в списке приглашённых
- [ ] Статус показывает "✓ Профиль заполнен"
- [ ] Пользователь A получил значок Diamond

**Проверка в консоли:**
```javascript
await window.IwtxzReferralBackend.getInvitedUsers();
await window.IwtxzReferralBackend.getEarnedBadges();
```

### Тест 4: Кастомизация значка
- [ ] Пользователь A открывает панель кастомизации
- [ ] Выбирает цвет (например, #ff00ff)
- [ ] Выбирает интенсивность (intense)
- [ ] Выбирает скорость (fast)
- [ ] Выбирает положение (name)
- [ ] Нажимает "Сохранить"
- [ ] Значок обновляется в превью
- [ ] Значок сохранён в БД

**Проверка в консоли:**
```javascript
await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: '#ff00ff',
  glow_intensity: 'intense',
  glow_speed: 'fast',
  position: 'name'
});
```

### Тест 5: Отображение значка
- [ ] Пользователь A просматривает свой профиль
- [ ] Значок Diamond виден рядом с именем (если выбрано положение "name")
- [ ] Значок имеет правильный цвет и анимацию
- [ ] Другие пользователи видят публичный значок
- [ ] Скрытые значки видны только владельцу

## 🔟 Финальные Проверки

- [ ] Нет ошибок в консоли браузера
- [ ] Все скрипты загружаются (Network tab)
- [ ] RLS политики работают правильно
- [ ] Пользователи не могут редактировать чужие значки
- [ ] Реферальные коды уникальны
- [ ] Значки не выдаются без завершённого профиля
- [ ] Система работает на мобильных устройствах
- [ ] Анимация плавная (60 fps)

## 1️⃣1️⃣ Развёртывание на Продакшене

- [ ] Все скрипты минифицированы (опционально)
- [ ] CSS встроен в основной файл стилей или отдельно подключен
- [ ] Тестирование на staging окружении пройдено
- [ ] Документация обновлена
- [ ] Команда уведомлена о новой функции
- [ ] Мониторинг ошибок настроен
- [ ] Резервная копия БД создана перед развёртыванием

## 🆘 Если Что-то Не Работает

### Проблема: Скрипты не загружаются
- [ ] Проверить пути в HTML
- [ ] Проверить CORS в Network tab
- [ ] Проверить консоль браузера на ошибки

### Проблема: Таблицы не созданы
- [ ] Убедиться, что SQL выполнен как `postgres`
- [ ] Проверить `information_schema.tables`
- [ ] Возможно, нужно обновить страницу Supabase

### Проблема: RLS не работает
- [ ] Проверить, что политики созданы
- [ ] Убедиться, что настроены правильно
- [ ] Проверить в Supabase: "Authentication" → "Policies"

### Проблема: Значок не отображается
- [ ] Убедиться, что CSS загружен
- [ ] Проверить Network tab для CSS файла
- [ ] Провебить консоль на JavaScript ошибки
- [ ] Убедиться, что position !== 'hidden'

---

## 📞 Когда Развёртывание Завершено

✅ **Система полностью функциональна!**

Пользователи теперь могут:
- Создавать реферальные ссылки
- Приглашать друзей
- Получать значки Diamond
- Кастомизировать значки
- Делиться значками на профиле

🎉 **Поздравляем с запуском системы рефералов!**
