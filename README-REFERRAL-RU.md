# 💎 Реферальная Система IWTXZ - Русская Версия

**Полная реализация реферальной программы с кастомизируемыми светящимися значками Diamond на русском языке.**

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Language](https://img.shields.io/badge/language-Russian-%23C60C30)
![License](https://img.shields.io/badge/license-MIT-green)

## 🎯 Что Это?

Система реферальных приглашений для профильной платформы iwtxz.ru, которая позволяет:

- 🔗 **Создавать** уникальные реферальные ссылки
- 👥 **Приглашать** друзей и отслеживать их регистрацию
- 💎 **Получать** значки Diamond за приглашение при завершении профиля приглашённым
- ✨ **Кастомизировать** значки (цвет, свечение, скорость, положение)
- 🔒 **Безопасно** хранить данные с использованием RLS в Supabase

## 📋 Быстрый Старт (3 Минуты)

### 1️⃣ Развёртывание Базы Данных

Скопировать содержимое **`supabase/referral-system-ru.sql`** и выполнить в Supabase Dashboard:

```
Supabase > SQL Editor > Paste & Run
```

### 2️⃣ Подключить Файлы

```html
<!-- В <head> -->
<link rel="stylesheet" href="referral-system-ru.css">

<!-- Перед </body> в этом порядке -->
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="referral-backend-ru.js"></script>
<script src="referral-auth-ru.js"></script>
<script src="referral-system.js"></script>
<script src="referral-integration-example-ru.js"></script>
```

### 3️⃣ Добавить Вкладку в Профиль

```javascript
// В profile.html
const referralPanel = window.IwtxzReferralSystem.createPanel();
document.getElementById('profile-tabs-container').appendChild(referralPanel);
```

**Готово! 🎉**

## 📁 Структура Файлов

### 🗄️ База Данных (`supabase/`)

| Файл | Размер | Описание |
|------|--------|---------|
| `referral-system-ru.sql` | 19.7 KB | **Полная схема БД с русскими комментариями** (используйте этот файл!) |
| `referral-system.sql` | 7.2 KB | Оригинальная схема БД |

### ⚙️ Бэкенд JavaScript

| Файл | Размер | Описание |
|------|--------|---------|
| `referral-backend-ru.js` | 8 KB | **API слой для Supabase** |
| `referral-auth-ru.js` | 4.9 KB | **Обработка аутентификации и регистрации** |

### 🎨 Фронтенд & Стили

| Файл | Размер | Описание |
|------|--------|---------|
| `referral-system.js` | 15.3 KB | UI компоненты (значки, панель) |
| `referral-system-ru.css` | 14.6 KB | **Стили с русскими комментариями** |
| `referral-integration-example-ru.js` | 12.7 KB | **Пример полной интеграции** |

### 📚 Документация

| Файл | Размер | Описание |
|------|--------|---------|
| `REFERRAL-SYSTEM-RU.md` | 15.9 KB | **📖 Полная документация на русском** |
| `REFERRAL-RUS-FILES.md` | 11.3 KB | Описание русских файлов |
| `REFERRAL-SYSTEM.md` | 15.6 KB | Документация на английском |
| `REFERRAL-QUICK-START.md` | 9.2 KB | Быстрый старт |

## ✨ Ключевые Возможности

### 🔗 Реферальные Ссылки

```
https://iwtxz.su/?ref=abc12345
```

- Уникальный криптографически-безопасный код (8-16 символов)
- Автоматическое создание при первом доступе
- Простая кнопка "Копировать в буфер обмена"

### 👥 Отслеживание Регистраций

Вкладка "Реферальная система" показывает:

```
Иван Петров
├─ Зарегистрирован: 2024-01-15 12:30
├─ Статус: ⏳ Ожидание завершения профиля
└─ Значок: (не выдан)

Мария Сидорова  
├─ Зарегистрирована: 2024-01-10 08:15
├─ Профиль завершён: 2024-01-12 14:45
└─ Значок: ✓ Выдан
```

### 💎 Значки Diamond

Каждый значок имеет 4 параметра кастомизации:

#### Цвет Свечения 🎨
Выберите любой цвет HEX (#000000 - #FFFFFF):
```
Фиолетовый:  #667eea
Розовый:     #ff4b6e
Голубой:     #00d4ff
Зелёный:     #00ff88
Оранжевый:   #ff9500
```

#### Интенсивность Свечения ✨
- **Мягкое** (40%) - едва заметное
- **Среднее** (60%) - стандартное
- **Интенсивное** (80%) - яркое и заметное

#### Скорость Анимации ⚡
- **Медленно** (3.5s) - спокойная пульсация
- **Нормально** (2.5s) - стандартная скорость
- **Быстро** (1.5s) - энергичная пульсация

#### Положение на Странице 📍
- **Скрыто** - значок видит только сам владелец
- **На имени** - рядом с именем профиля (популярно!)
- **На боку** - в боковой колонке профиля
- **Пользовательское** - собственная позиция (X, Y)

## 🔒 Безопасность

### Row Level Security (RLS)

Каждая таблица защищена RLS политиками:

```sql
-- Пользователь видит только свои данные
-- Выдача значков только через RPC функции
-- Коды генерируются криптографически безопасно
```

### Гарантии

✅ **Каждый пользователь может быть приглашён только один раз**
✅ **Каждый пользователь может выдать значок только один раз за приглашение**
✅ **Значок выдаётся только при завершении профиля**
✅ **Все данные зашифрованы и защищены**

## 📡 API Справка

### Backend API

```javascript
// Получить реферальную ссылку
const link = await window.IwtxzReferralBackend.getReferralLink();

// Получить список приглашённых
const users = await window.IwtxzReferralBackend.getInvitedUsers();

// Получить список значков
const badges = await window.IwtxzReferralBackend.getEarnedBadges();

// Обновить внешний вид значка
await window.IwtxzReferralBackend.updateBadgeSettings({
  glow_color: "#667eea",
  glow_intensity: "intense",
  glow_speed: "normal",
  position: "name"
});

// Отметить профиль как завершённый
await window.IwtxzReferralBackend.markProfileAsCompleted();
```

### Auth API

```javascript
// Получить код из URL параметра
const code = window.IwtxzReferralAuth.getReferralCodeFromURL();

// Сохранить код
window.IwtxzReferralAuth.storeReferralCode(code);

// Применить рефераль после регистрации
await window.IwtxzReferralAuth.applyReferralAfterRegistration();

// Показать поздравительное окно
window.IwtxzReferralAuth.showReferralCompletionPrompt("username");
```

Полная документация API: **`REFERRAL-SYSTEM-RU.md`**

## 📊 Поток Регистрации

```
1. Пользователь A
   └─> Скопирует свою ссылку: https://iwtxz.su/?ref=abc12345

2. Пользователь A делится с другом

3. Пользователь B кликает ссылку
   └─> Система сохраняет код в localStorage

4. Пользователь B регистрируется
   └─> register_referral() связывает его с User A
   
5. Пользователь B заполняет профиль
   └─> mark_profile_completed() выдаёт значок User A
   
6. User A видит новый значок в профиле
   └─> Может кастомизировать внешний вид
```

## 🎨 Примеры Значков

### Пример 1: Классический Фиолетовый
```css
--diamond-color: #667eea
--glow-intensity: medium
--glow-speed: normal
position: name
```
✨ Элегантный фиолетовый значок с мягким свечением рядом с именем

### Пример 2: Яркий Розовый
```css
--diamond-color: #ff4b6e
--glow-intensity: intense
--glow-speed: fast
position: sidebar
```
✨ Яркий розовый значок с интенсивным свечением в боковой колонке

### Пример 3: Скрытый Значок
```css
position: hidden
```
✨ Значок видит только сам владелец (отличная приватность!)

## 🚀 Развёртывание

### Требования
- Supabase проект
- JavaScript в браузере (es2015+)
- Supabase auth настроена

### Шаги Установки

1. **Развернуть БД**
   ```bash
   # Выполнить supabase/referral-system-ru.sql в SQL Editor
   ```

2. **Проверить RLS**
   ```sql
   -- В SQL Editor проверить:
   SELECT * FROM pg_policies WHERE tablename LIKE 'referral%';
   ```

3. **Скопировать файлы**
   ```bash
   cp referral-*.js /path/to/project/
   cp referral-*.css /path/to/project/
   ```

4. **Обновить HTML**
   ```html
   <link rel="stylesheet" href="referral-system-ru.css">
   <script src="referral-backend-ru.js"></script>
   <script src="referral-auth-ru.js"></script>
   <script src="referral-system.js"></script>
   <script src="referral-integration-example-ru.js"></script>
   ```

5. **Протестировать**
   ```javascript
   const link = await window.IwtxzReferralBackend.getReferralLink();
   console.log(link);
   ```

## 🧪 Тестирование

### Тест 1: Создание Ссылки
```javascript
const link = await window.IwtxzReferralBackend.getReferralLink();
console.assert(link.includes('?ref='), 'Ссылка должна содержать код');
```

### Тест 2: Регистрация по Ссылке
```javascript
// 1. User A получает ссылку: https://iwtxz.su/?ref=abc12345
// 2. User B переходит по ссылке
// 3. User B регистрируется
// 4. Проверить: регистрация есть в таблице
```

### Тест 3: Выдача Значка
```javascript
// 1. User B завершает профиль
// 2. mark_profile_completed() выдаёт значок
// 3. Проверить: значок есть в таблице earned_badges
```

## 🐛 Решение Проблем

### Q: Система не инициализируется

**A:** Проверьте консоль браузера на ошибки. Убедитесь:
```javascript
// 1. Supabase загружена
console.log(window.supabase);

// 2. Модули загружены
console.log(window.IwtxzReferralBackend);
console.log(window.IwtxzReferralAuth);

// 3. Порядок скриптов правильный
// (backend > auth > system > integration)
```

### Q: Значок не выдаётся

**A:** Проверьте:
```javascript
// 1. Регистрация создана
const users = await window.IwtxzReferralBackend.getInvitedUsers();

// 2. Профиль отмечен как завершённый
// (profile_completed_at не NULL)

// 3. Вручную отметить
await window.IwtxzReferralBackend.markProfileAsCompleted();
```

### Q: Код реферальной ссылки потеряется при перезагрузке

**A:** Код сохраняется в localStorage:
```javascript
const code = localStorage.getItem('iwtxz:referral:code');
console.log(code);
```

Больше решений: **`REFERRAL-SYSTEM-RU.md`** (раздел "Решение Проблем")

## 📝 Всё на Русском! 🇷🇺

Все файлы содержат **полные комментарии на русском языке**:

- ✅ `referral-backend-ru.js` - API слой на русском
- ✅ `referral-auth-ru.js` - Аутентификация на русском
- ✅ `referral-system-ru.css` - Стили на русском
- ✅ `supabase/referral-system-ru.sql` - БД на русском
- ✅ `REFERRAL-SYSTEM-RU.md` - Полная документация на русском

## 📞 Поддержка

Вопросы или проблемы?

1. 📖 Прочитайте **`REFERRAL-SYSTEM-RU.md`**
2. 🔍 Проверьте **консоль браузера** на ошибки
3. 🧪 Запустите тесты из раздела "Тестирование"
4. 💬 Создайте **issue** на GitHub

## 📄 Лицензия

MIT License - используйте свободно в своих проектах

## 🎉 Готово!

Система полностью готова к использованию и содержит всё необходимое для работы.

**Версия:** 1.0.0  
**Язык:** 🇷🇺 Русский  
**Последнее обновление:** Январь 2024

---

**Удачи в использовании реферальной системы! 💎✨**
