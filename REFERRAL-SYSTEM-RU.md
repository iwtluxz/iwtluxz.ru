# 💎 Реферальная Система с Значками Diamond

Полная реализация реферальной системы для профильной платформы iwtxz.ru с поддержкой кастомизируемых светящихся значков Diamond.

## 📋 Содержание

1. [Обзор](#обзор)
2. [Возможности](#возможности)
3. [Установка](#установка)
4. [Архитектура](#архитектура)
5. [API Справка](#api-справка)
6. [Безопасность](#безопасность)
7. [Развёртывание](#развёртывание)
8. [Решение проблем](#решение-проблем)

## 🎯 Обзор

Эта система позволяет:

- **Пользователям создавать** уникальные реферальные ссылки
- **Отслеживать** приглашённых пользователей в реальном времени
- **Автоматически выдавать** значки Diamond при завершении профиля приглашённым
- **Кастомизировать** внешний вид значков (цвет, интенсивность, скорость, положение)
- **Безопасно управлять** всеми данными через RLS политики

## ✨ Возможности

### 1. Реферальные Ссылки

```
https://iwtxz.su/?ref=abc12345
```

- **Уникальный код**: 8-16 символов, сгенерированный криптографически-безопасным способом
- **Автоматическое создание**: первая ссылка создаётся автоматически при загрузке
- **Простой обмен**: кнопка копирования со срабатыванием

### 2. Отслеживание Регистраций

| Поле | Описание |
|------|---------|
| `invited_user_id` | ID приглашённого пользователя |
| `profile_completed_at` | Дата завершения профиля (NULL если не завершён) |
| `created_at` | Дата регистрации по ссылке |

**Статусы регистрации:**
- 🔵 **Регистрация**: Пользователь кликнул по ссылке
- 🟡 **Ожидание**: Профиль не заполнен
- 🟢 **Завершено**: Профиль заполнен, значок выдан

### 3. Значки Diamond

Каждый значок имеет:

- **Цвет**: Любой цвет HEX (#000000 - #FFFFFF)
- **Интенсивность**: Мягкое, Среднее, Интенсивное
- **Скорость**: Медленно, Нормально, Быстро
- **Положение**: Скрыто, На имени, На боку, Пользовательское

```javascript
{
  id: "uuid",
  owner_id: "uuid",          // Получатель значка
  earned_from_user_id: "uuid", // Пользователь, выдавший значок
  badge_type: "diamond",
  glow_color: "#667eea",
  glow_intensity: "medium",
  glow_speed: "normal",
  position: "name",
  position_x: 0,
  position_y: 0,
  created_at: "2024-01-01T12:00:00Z",
  updated_at: "2024-01-01T12:00:00Z"
}
```

## 🚀 Установка

### 1. Развёртывание Базы Данных

```bash
# Выполнить миграцию SQL
psql -U postgres -d your_database -f supabase/referral-system.sql

# Или загрузить в Supabase Dashboard > SQL Editor
```

### 2. Подключить Файлы

```html
<!-- В head -->
<link rel="stylesheet" href="referral-system-ru.css">

<!-- Перед закрытием body, в этом порядке -->
<script src="supabase.js"></script>
<script src="referral-backend-ru.js"></script>
<script src="referral-auth-ru.js"></script>
<script src="referral-system.js"></script>
<script src="referral-integration-example-ru.js"></script>
```

### 3. Инициализация

Система инициализируется автоматически при загрузке страницы:

```javascript
// Система проверит:
// 1. Есть ли параметр ?ref= в URL
// 2. Аутентифицирован ли пользователь
// 3. Заполнен ли профиль
// 4. Загрузит все значки и информацию о рефералах
```

## 🏗️ Архитектура

### Таблицы Базы Данных

#### `referral_links`
Хранит реферальные ссылки пользователей.

```sql
CREATE TABLE referral_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id),
  code VARCHAR(16) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE(referrer_id) -- Одна ссылка на пользователя
);
```

#### `referral_registrations`
Отслеживает регистрации по рефералам.

```sql
CREATE TABLE referral_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code VARCHAR(16) NOT NULL REFERENCES referral_links(code),
  invited_user_id UUID NOT NULL REFERENCES auth.users(id),
  profile_completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE(invited_user_id) -- Пользователь может быть приглашён только один раз
);
```

#### `earned_badges`
Хранит заработанные значки Diamond.

```sql
CREATE TABLE earned_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id),
  earned_from_user_id UUID NOT NULL REFERENCES auth.users(id),
  badge_type VARCHAR(50) NOT NULL DEFAULT 'diamond',
  glow_color VARCHAR(7) DEFAULT '#ffffff',
  glow_intensity VARCHAR(50) DEFAULT 'medium',
  glow_speed VARCHAR(50) DEFAULT 'normal',
  position VARCHAR(50) DEFAULT 'hidden',
  position_x INTEGER DEFAULT 0,
  position_y INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
```

### RPC Функции

#### `create_referral_link()`
Создаёт новую реферальную ссылку для текущего пользователя.

```sql
SELECT * FROM create_referral_link();
-- Возвращает: { code: "abc12345" }
```

#### `mark_profile_completed(p_user_id UUID)`
Отмечает профиль как завершённый и выдаёт значок.

```sql
SELECT * FROM mark_profile_completed('user-uuid');
-- Возвращает: { success: true }
```

#### `register_referral(p_invited_user_id UUID, p_referral_code VARCHAR)`
Регистрирует пользователя по реферальной ссылке.

```sql
SELECT * FROM register_referral('user-uuid', 'abc12345');
-- Возвращает: { success: true }
```

## 📡 API Справка

### Backend API (`referral-backend-ru.js`)

#### `getReferralLink()`
Получить текущую реферальную ссылку пользователя.

```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
// "https://iwtxz.su/?ref=abc12345"
```

#### `createReferralLink()`
Создать новую реферальную ссылку (если её нет).

```javascript
const link = await window.IwtxzReferralBackend.createReferralLink();
```

#### `getInvitedUsers()`
Получить список приглашённых пользователей.

```javascript
const users = await window.IwtxzReferralBackend.getInvitedUsers();
// [
//   { 
//     id: "uuid", 
//     username: "user", 
//     registered_at: "2024-01-01T12:00:00Z",
//     profile_completed_at: "2024-01-02T12:00:00Z" 
//   },
//   ...
// ]
```

#### `getEarnedBadges()`
Получить все заработанные значки.

```javascript
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
// [
//   {
//     id: "uuid",
//     badge_type: "diamond",
//     glow_color: "#667eea",
//     glow_intensity: "medium",
//     glow_speed: "normal",
//     position: "name",
//     earned_from_username: "referrer"
//   },
//   ...
// ]
```

#### `updateBadgeSettings(badgeSettings)`
Обновить настройки внешнего вида значков.

```javascript
const success = await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",
  glow_intensity: "medium",
  glow_speed: "normal",
  position: "name",
  position_x: 0,
  position_y: 0
});
```

#### `markProfileAsCompleted()`
Отметить профиль как завершённый.

```javascript
const success = await window.IwtxzReferralBackend.markProfileAsCompleted();
// true если значок выдан
```

### Auth API (`referral-auth-ru.js`)

#### `getReferralCodeFromURL()`
Получить код из параметра ?ref=

```javascript
const code = window.IwtxzReferralAuth.getReferralCodeFromURL();
```

#### `storeReferralCode(code)`
Сохранить код в localStorage.

```javascript
window.IwtxzReferralAuth.storeReferralCode("abc12345");
```

#### `applyReferralAfterRegistration()`
Применить рефераль после регистрации.

```javascript
const applied = await window.IwtxzReferralAuth.applyReferralAfterRegistration();
```

#### `showReferralCompletionPrompt(username)`
Показать модальное окно завершения.

```javascript
window.IwtxzReferralAuth.showReferralCompletionPrompt("username");
```

### UI API (`referral-system.js`)

#### `createPanel()`
Создать панель рефералов.

```javascript
const panel = window.IwtxzReferralSystem.createPanel();
document.getElementById('referral-tab').appendChild(panel);
```

#### `createBadgeElement(badge)`
Создать элемент значка.

```javascript
const element = window.IwtxzReferralSystem.createBadgeElement({
  glow_color: "#667eea",
  glow_intensity: "medium",
  glow_speed: "normal",
  position: "name"
});
```

## 🔒 Безопасность

### Row Level Security (RLS)

Все таблицы защищены RLS политиками:

**referral_links:**
- Пользователь может видеть только свою ссылку
- Пользователь может изменять только свою ссылку

**referral_registrations:**
- Пользователь может видеть регистрации, где он referrer
- Пользователь может видеть свою собственную регистрацию

**earned_badges:**
- Пользователь может видеть только свои значки
- Пользователь может изменять только свои значки
- Выдача значков только через RPC функции

### Генерация Кодов

Коды генерируются криптографически-безопасным способом:

```sql
-- Используется gen_random_bytes() из pgcrypto
-- 48 бит энтропии = примерно 10^14 комбинаций
-- Вероятность коллизии: < 1 на триллион
```

### Проверка Регистрации

Каждый пользователь может быть приглашён только один раз:

```sql
-- UNIQUE(invited_user_id) гарантирует уникальность
-- попытка повторной регистрации вернёт ошибку
```

## 📦 Развёртывание

### Шаг 1: Подготовка БД

```bash
# Загрузить суперпользователем
psql -U postgres -h localhost -d your_db < supabase/referral-system.sql

# Или выполнить в Supabase Dashboard:
# SQL Editor > Paste file contents > Run
```

### Шаг 2: Проверка RLS

```bash
# Включить RLS для всех таблиц
# Это должно быть сделано автоматически SQL скриптом

# Проверить:
SELECT * FROM information_schema.table_privileges 
WHERE table_name IN ('referral_links', 'referral_registrations', 'earned_badges');
```

### Шаг 3: Копировать Файлы

```bash
# Скопировать в проект
cp referral-system-ru.css /path/to/project/
cp referral-backend-ru.js /path/to/project/
cp referral-auth-ru.js /path/to/project/
cp referral-system.js /path/to/project/
cp referral-integration-example-ru.js /path/to/project/
```

### Шаг 4: Обновить HTML

```html
<!DOCTYPE html>
<html>
<head>
  <!-- ... другие теги ... -->
  <link rel="stylesheet" href="referral-system-ru.css">
</head>
<body>
  <!-- ... ваше содержимое ... -->

  <!-- В конце body, перед закрытием тега -->
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script src="referral-backend-ru.js"></script>
  <script src="referral-auth-ru.js"></script>
  <script src="referral-system.js"></script>
  <script src="referral-integration-example-ru.js"></script>
</body>
</html>
```

### Шаг 5: Протестировать

```javascript
// В консоли браузера
await window.IwtxzReferralBackend.getReferralLink();
// Должна вернуть ссылку

await window.IwtxzReferralBackend.getEarnedBadges();
// Должна вернуть пустой массив для новых пользователей
```

## 🐛 Решение Проблем

### Проблема: "ReferralBackend is not defined"

**Решение:** Убедитесь, что скрипты загружены в правильном порядке:
1. referral-backend-ru.js
2. referral-auth-ru.js
3. referral-system.js

### Проблема: "Supabase not initialized"

**Решение:** Дождитесь загрузки Supabase:
```javascript
// Подождите пока supabase.auth доступен
setTimeout(async () => {
  const link = await window.IwtxzReferralBackend.getReferralLink();
  console.log(link);
}, 2000);
```

### Проблема: RLS блокирует операции

**Решение:** Проверьте RLS политики:
```sql
-- Проверить политики
SELECT * FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'referral_links';
```

### Проблема: Код реферальной ссылки не сохраняется

**Решение:** Проверьте localStorage:
```javascript
// Проверить сохранённый код
console.log(localStorage.getItem('iwtxz:referral:code'));

// Вручную установить
localStorage.setItem('iwtxz:referral:code', 'abc12345');
```

### Проблема: Значок не отображается

**Решение:** Проверьте положение значка:
```javascript
// Убедитесь, что position не 'hidden'
const badges = await window.IwtxzReferralBackend.getEarnedBadges();
badges.forEach(b => console.log('Position:', b.position));

// Обновить position
await window.IwtxzReferralBackend.updateBadgeSettings({
  position: 'name'
});
```

## 📞 Поддержка

Для багов и предложений:
- Создать issue в GitHub
- Использовать функцию обратной связи на сайте
- Написать на support@iwtxz.su

## 📄 Лицензия

MIT License - используйте свободно в своих проектах

---

**Версия:** 1.0.0  
**Последнее обновление:** Январь 2024  
**Автор:** iwtxz Development Team
