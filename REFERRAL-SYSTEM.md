# Система Рефералов iwtxz

## Описание

Система рефералов позволяет пользователям приглашать друзей через персональные ссылки. Когда приглашённый пользователь регистрируется и заполняет свой профиль полностью, реферер получает эксклюзивный значок **Diamond** с возможностью кастомизации свечения.

## Возможности

### Для Реферера
- **Уникальная реферальная ссылка**: автоматически генерируется при первом запросе
- **Отслеживание приглашений**: видимость всех приглашённых пользователей и статус их профилей
- **Значки Diamond**: получение значка за каждого пользователя, который завершил регистрацию и заполнил профиль
- **Кастомизация значков**: 
  - Выбор цвета свечения (любой HEX-цвет)
  - Выбор интенсивности свечения (мягкое, среднее, интенсивное)
  - Выбор скорости анимации (медленная, нормальная, быстрая)
  - Выбор расположения значка (скрыт, на имени, на боку, пользовательское)

### Для Приглашённого Пользователя
- **Простая регистрация**: выполняется по персональной реферальной ссылке
- **Автоматическое отслеживание**: система самостоятельно отслеживает прогресс заполнения профиля
- **Прозрачность**: пользователь видит информацию о том, кто его пригласил

## Техническая Архитектура

### Таблицы БД

#### `public.referral_links`
```sql
id UUID PRIMARY KEY
referrer_id UUID REFERENCES profile_accounts(user_id)
code TEXT UNIQUE -- 8-16 символов, нижний регистр
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### `public.referral_registrations`
```sql
id UUID PRIMARY KEY
invited_user_id UUID REFERENCES profile_accounts(user_id)
referral_link_id UUID REFERENCES referral_links(id)
registered_at TIMESTAMPTZ
profile_completed_at TIMESTAMPTZ -- NULL до заполнения профиля
created_at TIMESTAMPTZ
```

#### `public.earned_badges`
```sql
id UUID PRIMARY KEY
owner_id UUID REFERENCES profile_accounts(user_id)
badge_type TEXT -- только 'diamond'
glow_color TEXT -- #RRGGBB, по умолчанию #ffffff
glow_intensity TEXT -- 'soft', 'medium', 'intense'
glow_speed TEXT -- 'slow', 'normal', 'fast'
position TEXT -- 'hidden', 'name', 'sidebar', 'custom'
position_x INTEGER -- для custom положения
position_y INTEGER -- для custom положения
earned_from_user_id UUID -- кто его пригласил
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

### RPC Functions

#### `create_referral_link()`
Создаёт новую реферальную ссылку для текущего пользователя.

**Параметры**: нет
**Возвращает**: UUID ссылки
**Требуется**: аутентификация

```javascript
const linkId = await supabase.rpc('create_referral_link');
```

#### `register_referral(p_invited_user_id, p_referral_code)`
Регистрирует приглашённого пользователя при регистрации по ссылке.

**Параметры**:
- `p_invited_user_id`: UUID новорегистрируемого пользователя
- `p_referral_code`: код реферальной ссылки

**Возвращает**: boolean (успех)
**Доступна**: публично и аутентифицированным

```javascript
const success = await supabase.rpc('register_referral', {
  p_invited_user_id: userId,
  p_referral_code: 'abc12345'
});
```

#### `mark_profile_completed(p_user_id)`
Отмечает профиль как заполненный и выдаёт значок реферреру.

**Параметры**:
- `p_user_id`: UUID пользователя, завершившего профиль

**Возвращает**: boolean (был ли выдан значок)
**Требуется**: аутентификация

```javascript
const badgeAwarded = await supabase.rpc('mark_profile_completed', {
  p_user_id: userId
});
```

## Интеграция на Фронтенде

### 1. Инициализация при загрузке страницы

```javascript
// Обработка реферального кода при регистрации
const referralCode = window.IwtxzReferralAuth.getReferralCodeFromURL();
if (referralCode) {
  window.IwtxzReferralAuth.storeReferralCode(referralCode);
}
```

### 2. Применение реферала после регистрации

```javascript
// После успешной регистрации
await window.IwtxzReferralAuth.applyReferralAfterRegistration();

// Показать приветственное сообщение
window.IwtxzReferralAuth.showReferralCompletionPrompt(username);
```

### 3. Создание панели реферальной системы

```javascript
// Создать UI панель
const panel = window.IwtxzReferralSystem.createPanel();

// Настроить обработчики событий
window.IwtxzReferralSystem.setupEventListeners(panel, {
  badgeSettings: currentBadgeData,
  onSaveBadge: async (settings) => {
    return await window.IwtxzReferralBackend.updateBadgeSettings(settings);
  }
});

// Настроить управление реферальными ссылками
window.IwtxzReferralSystem.setupReferralLinkManagement(panel, {
  onLoadReferralLink: async () => {
    return await window.IwtxzReferralBackend.getReferralLink();
  },
  onCreateReferralLink: async () => {
    return await window.IwtxzReferralBackend.createReferralLink();
  },
  onLoadInvites: async () => {
    return await window.IwtxzReferralBackend.getInvitedUsers();
  },
  onLoadBadges: async () => {
    return await window.IwtxzReferralBackend.getEarnedBadges();
  }
});

// Добавить на страницу
document.body.appendChild(panel);
```

### 4. Отображение значков Diamond на профиле

```javascript
// Загрузить значки пользователя
const badges = await window.IwtxzReferralBackend.getEarnedBadges();

// Создать элементы для отображения
badges.forEach(badge => {
  if (badge.position !== 'hidden') {
    const element = window.IwtxzReferralSystem.createBadgeElement(badge);
    
    if (badge.position === 'name') {
      // Добавить рядом с именем
      document.querySelector('.profile-name').after(element);
    } else if (badge.position === 'sidebar') {
      // Добавить в боковую колонку
      document.querySelector('.profile-sidebar').appendChild(element);
    } else if (badge.position === 'custom') {
      // Позиционировать в пользовательское место
      element.style.position = 'fixed';
      element.style.left = `${badge.position_x}px`;
      element.style.top = `${badge.position_y}px`;
      document.body.appendChild(element);
    }
  }
});
```

## Флоу Работы

### Флоу Реферера

```
1. Пользователь A открывает профиль
2. Переходит на вкладку "Реферальная система"
3. Копирует свою реферальную ссылку (вида https://iwtxz.su/?ref=abc12345)
4. Делится ссылкой с друзьями
5. Видит список всех, кто перешёл по его ссылке
6. При заполнении профиля приглашённым пользователем:
   - Реферер получает значок Diamond
   - Может кастомизировать свечение значка
   - Может выбрать, где его размещать
```

### Флоу Приглашённого Пользователя

```
1. Пользователь B кликает на реферальную ссылку
   https://iwtxz.su/?ref=abc12345
2. Страница регистрации сохраняет код ref в localStorage
3. При регистрации код автоматически обрабатывается
4. Данные регистрации связываются с реферальной ссылкой
5. Пользователь B регистрируется и начинает заполнять профиль
6. При публикации профиля:
   - Система отмечает профиль как заполненный
   - Пользователю A выдаётся значок Diamond
   - Показывается приветственное сообщение
```

## Безопасность

### Row Level Security (RLS) Политики

- **referral_links**: 
  - `SELECT`: только реферер может видеть свои ссылки
  - `INSERT/UPDATE/DELETE`: недоступно через API (только RPC)

- **referral_registrations**:
  - `SELECT`: реферер видит своих приглашённых, приглашённый видит себя
  - `INSERT/UPDATE/DELETE`: недоступно через API (только RPC)

- **earned_badges**:
  - `SELECT (публично)`: видны все значки, кроме скрытых
  - `SELECT (приватные)`: владелец видит все свои значки
  - `UPDATE`: только владелец может обновлять свои значки

### Валидация

- Коды генерируются с криптографической безопасностью
- Коды должны быть уникальными
- Один пользователь может зарегистрироваться только один раз
- Профиль отмечается как завершённый только один раз
- Значки выдаются только при завершённом профиле

## Кастомизация Значков

### Доступные параметры

```javascript
{
  badge_type: 'diamond',           // Тип значка
  glow_color: '#ffffff',           // HEX-цвет свечения
  glow_intensity: 'medium',        // 'soft' | 'medium' | 'intense'
  glow_speed: 'normal',            // 'slow' | 'normal' | 'fast'
  position: 'hidden',              // 'hidden' | 'name' | 'sidebar' | 'custom'
  position_x: 0,                   // Для custom положения
  position_y: 0                    // Для custom положения
}
```

### CSS переменные

Значок использует следующие CSS переменные:

```css
--diamond-color      /* Цвет свечения */
--diamond-r          /* Red компонента RGB */
--diamond-g          /* Green компонента RGB */
--diamond-b          /* Blue компонента RGB */
--glow-speed         /* Скорость анимации */
--glow-intensity     /* Интенсивность свечения (вычисляется) */
```

## Примеры Использования

### Пример 1: Получение реферальной ссылки

```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
console.log('Поделитесь этой ссылкой:', link);
// Вывод: https://iwtxz.su/?ref=abc12345
```

### Пример 2: Обновление цвета значка

```javascript
await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: '#ff00ff',      // Пурпурный
  glow_intensity: 'intense',
  glow_speed: 'fast',
  position: 'name'
});
```

### Пример 3: Получение списка заработанных значков

```javascript
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
console.log(`Всего значков Diamond: ${badges.length}`);

badges.forEach(badge => {
  console.log(`От ${badge.earned_from_username}: цвет ${badge.glow_color}`);
});
```

## Развёртывание

### 1. Запустить миграцию БД

```sql
-- В Supabase SQL Editor:
-- Скопировать содержимое referral-system.sql
-- Запустить как postgres
```

### 2. Добавить скрипты в HTML

```html
<script src="referral-system.js" defer></script>
<script src="referral-backend.js" defer></script>
<script src="referral-auth.js" defer></script>
<link rel="stylesheet" href="referral-system.css">
```

### 3. Инициализировать в profile.js

```javascript
// После загрузки профиля
const referralPanel = window.IwtxzReferralSystem.createPanel();
// ... настроить и добавить на страницу
```

## Тестирование

### Тест 1: Создание реферальной ссылки
```
1. Авторизоваться
2. Запросить getReferralLink()
3. Проверить, что ссылка имеет формат ?ref=xxxx
4. Провеъить, что она уникальна для пользователя
```

### Тест 2: Регистрация по реферальной ссылке
```
1. Открыть ссылку вида https://iwtxz.su/?ref=abc12345
2. Зарегистрировать нового пользователя
3. Провеить, что регистрация связана с рефералом
4. Завершить профиль
5. Проверить, что реферер получил значок Diamond
```

### Тест 3: Кастомизация значка
```
1. Получить значок Diamond
2. Открыть панель кастомизации
3. Изменить цвет, интенсивность, скорость, положение
4. Сохранить
5. Проверить, что значок обновился
```

## Известные Ограничения

- Один пользователь может зарегистрироваться только один раз
- Значок выдаётся только при полном заполнении профиля
- Максимум один значок за одно приглашение
- Коды рефералов чувствительны к регистру при сохранении, но нечувствительны при использовании

## Будущие Расширения

- [ ] Статистика рефралов (граммики, конверсии)
- [ ] Уровни по количеству приглашений
- [ ] Награды за достижение определённого количества приглашений
- [ ] Лидерборд рефралов
- [ ] Система комиссий/вознаграждений
- [ ] Возможность отключить реферальную систему в настройках
