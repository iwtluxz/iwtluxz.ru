(() => {
  "use strict";
  const translations = {
    "Топ профилей ↗":"Top profiles ↗", "Редактор страницы":"Page editor", "Открыть превью":"Open preview",
    "Аватар, ник, значки":"Avatar, name, badges", "Фон, цвета, шрифты":"Background, colors, fonts",
    "Анимации и курсор":"Animations and cursor", "Треки и плеер":"Tracks and player", "Ссылки и Discord":"Links and Discord",
    "Личный кабинет":"Personal settings", "Рефералы":"Referrals", "Приглашения и Diamond":"Invites and Diamond",
    "Почта и пароль":"Email and password", "Выбери значок и нажми на кружок рядом, чтобы изменить цвет.":"Choose a badge and click the circle next to it to change its color.",
    "Язык кабинета": "Dashboard language",
    "Моя страница": "My page", "Профиль": "Profile", "Эффекты": "Effects", "Оформление": "Appearance", "Музыка": "Music", "Соцсети": "Social links", "Реферальная система": "Referrals", "Аккаунт": "Account",
    "Разделы кабинета": "Dashboard sections", "Настройки страницы": "Page settings", "IWTXZ / ЗИМНИЙ СЕЗОН": "IWTXZ / WINTER SEASON", "Черновик": "Draft", "Черновик сохранён": "Draft saved", "Есть изменения": "Unsaved changes",
    "Повторить загрузку": "Retry loading", "Поиск настроек": "Search settings", "Например, размер аватара": "For example, avatar size", "Адрес страницы": "Page address", "Скопировать": "Copy", "Страница опубликована": "Page published", "Открыть страницу ↗": "Open page ↗",
    "Аватар, ник, описание и просмотры.": "Avatar, nickname, description and views.", "Настройки профиля": "Profile settings", "Аватар": "Avatar", "Ник и описание": "Name and bio", "Статистика": "Statistics", "Вкладка и вход": "Tab and entry", "Случайная пара ↗": "Random pair ↗", "Отменить случайный выбор": "Undo random choice",
    "Картинка, размер, заполнение круга и украшение — всё про аватарку.": "Avatar image, size, fit and decoration.", "Аватарка": "Avatar", "Текущая аватарка": "Current avatar", "Картинки сжимаются автоматически · GIF до 4 МБ": "Images are compressed automatically · GIF up to 4 MB", "Убрать": "Remove", "Или указать ссылку на аватарку": "Or enter an avatar URL", "Ссылка": "URL",
    "Заполнение аватара": "Avatar fit", "Заполнить круг": "Fill circle", "Показать целиком": "Show entire image", "Размер аватарки": "Avatar size", "Украшение аватара": "Avatar decoration", "Украшения аватара": "Avatar decorations", "Без украшения": "No decoration", "Все": "All", "Аниме и настроение": "Anime and mood", "Природа": "Nature", "Космос": "Space", "Магия": "Magic", "Кибер": "Cyber", "Уютное": "Cozy", "Все коллекции Discord": "All Discord collections", "Архив Discord": "Discord archive", "Из Discord": "From Discord",
    "Ушки, эмоции и яркие персонажи": "Ears, emotions and colorful characters", "Смущение": "Shyness", "Сакура": "Sakura", "Кошачьи ушки": "Cat ears", "Радужный Хью": "Rainbow Hue", "Стимпанк-ушки": "Steampunk ears", "Лисья шапка": "Fox hat", "Влюблённость": "In love",
    "Цветы, вода и светящиеся огоньки": "Flowers, water and glowing lights", "Цветение": "Bloom", "Цветок лотоса": "Lotus flower", "Медовое цветение": "Honey blossom", "Пруд с кои": "Koi pond", "Клубничная лоза": "Strawberry vine", "Орбиты, созвездия и северное сияние": "Orbits, constellations and northern lights", "Лунные фазы": "Moon phases", "Аврора": "Aurora", "Чёрная дыра": "Black hole", "НЛО": "UFO", "Солнечная орбита": "Solar orbit", "Созвездия": "Constellations",
    "Руны, порталы и легендарное пламя": "Runes, portals and legendary flames", "Феникс": "Phoenix", "Огоньки": "Lights", "Фейерверк": "Fireworks", "Огненный меч": "Fire sword", "Волшебное зелье": "Magic potion", "Хрустальный шар": "Crystal ball", "Синий портал": "Blue portal", "Светящиеся руны": "Glowing runes",
    "Неон, глитч и цифровое свечение": "Neon, glitches and digital glow", "Светящиеся грани": "Glowing edges", "Хроматическая волна": "Chromatic wave", "Молния": "Lightning", "Неоновый кот": "Neon cat", "Глитч": "Glitch", "Маленькие детали для твоей страницы": "Little details for your page", "Снежный шар": "Snow globe", "Бабл-ти": "Bubble tea", "Сердечные нити": "Heart strings", "Уютный кот": "Cozy cat", "В облаках": "In the clouds", "Дождливое настроение": "Rainy mood", "Оригинальная коллекция Discord": "Original Discord collection",
    "← Назад": "← Back", "Дальше →": "Next →", "Другое украшение Discord": "Other Discord decoration", "Вставь ссылку на оригинальное украшение из Discord, если его ещё нет в каталоге.": "Paste a link to an original Discord decoration if it is not in the catalog.", "Выбрать": "Select", "Оригинальные украшения Discord. «Из Discord» использует синхронизацию аккаунта.": "Original Discord decorations. “From Discord” uses account synchronization.", "Для «Из Discord» включи синхронизацию и укажи свой ID в соцсетях.": "To use “From Discord”, enable synchronization and enter your Discord ID under Social links.",
    "Ник": "Nickname", "Текст, размер, значки, градиент и анимация ника.": "Nickname text, size, badges, gradient and animation.", "Ник на странице": "Page nickname", "Размер ника, px": "Nickname size, px", "Значки": "Badges", "Значки на странице": "Page badges", "Значки рядом с ником. Значки Discord выбираются отдельно в настройках плашки.": "Badges next to your nickname. Discord badges are selected separately in Discord settings.", "Звезда": "Star", "Сердце": "Heart", "Луна": "Moon", "Искра": "Sparkle", "Код": "Code", "Цветок": "Flower",
    "Градиент ника": "Nickname gradient", "Плавный переход между двумя цветами в твоём нике.": "Blend two colors in your nickname.", "Окрасить ник градиентом": "Use a nickname gradient", "Первый цвет": "First color", "Второй цвет": "Second color", "Переливающийся градиент": "Animated gradient", "Использует анимацию ника «Перелив» вместо другой выбранной анимации.": "Uses the shimmer animation instead of the selected nickname animation.", "Направление": "Direction", "Анимация ника": "Nickname animation", "Так ник будет двигаться на странице. Пример — в рамке ниже.": "How the nickname moves on your page. See the preview below.", "Без анимации": "No animation", "Мягкое свечение": "Soft glow", "Пульс": "Pulse", "Парение": "Float", "Перелив": "Shimmer", "Печатная машинка": "Typewriter", "Фокус": "Focus", "Мерцание": "Flicker", "Пружина": "Spring", "Волна": "Wave", "Неон": "Neon", "Радужный поток": "Rainbow flow", "Живой контур": "Animated outline", "Сканирование": "Scan", "Вспышка света": "Flash", "Эхо": "Echo", "Орбита": "Orbit", "Сердцебиение": "Heartbeat",
    "Описание": "Description", "Текст «О себе», размер, цвет, градиент и анимация.": "Bio text, size, color, gradient and animation.", "О себе": "About me", "Размер описания, px": "Description size, px", "Цвет описания": "Description color", "Окрашивает текст «О себе» одним цветом.": "Uses one color for the bio.", "Пара слов о тебе": "A few words about you", "Цвет": "Color", "Градиент описания": "Description gradient", "Плавный переход между двумя цветами. Если включён, он главнее одного цвета.": "Blend two colors. When enabled, this overrides the single color.", "Первый": "First", "Второй": "Second", "Направление, °": "Direction, °", "Период перелива, сек.": "Shimmer period, sec.", "Анимация описания": "Description animation", "Движение текста «О себе».": "Animate the bio text.", "Твоё описание": "Your description", "Дыхание": "Breathe", "Перелив света": "Shimmer", "Проявление": "Fade in", "Покачивание": "Sway", "Цветной перелив": "Color flow",
    "Уровень аккаунта": "Account level", "Скрытие не влияет на подсчёт просмотров и рейтинг.": "Hiding it does not affect view counts or rankings.", "Цвет уровня": "Level color", "Просмотры профиля": "Profile views", "Вид счётчика": "Counter style", "Просмотры · число": "Views · number", "Глазик · число": "Eye · number", "Размер, px": "Size, px", "Вкладка браузера": "Browser tab", "Название и иконка, которые видны во вкладке с твоей страницей.": "The title and icon shown in your page's browser tab.", "Название вкладки": "Tab title", "Иконка вкладки": "Tab icon", "Твоя иконка сайта · PNG, JPG или WebP · до 4 МБ": "Your site icon · PNG, JPG or WebP · up to 4 MB", "Печатная машинка рядом с иконкой сайта": "Typewriter next to the site icon", "Фразы для вкладки": "Tab phrases", "Задержка между буквами, мс": "Delay between letters, ms", "Меньше — быстрее. Пустое поле использует название вкладки.": "Lower is faster. Leave empty to use the tab title.",
    "Карточка и вход": "Profile card and entry", "Масштаб карточки и текст на экране входа.": "Card scale and entry screen text.", "Масштаб карточки, %": "Card scale, %", "Текст на экране входа": "Entry screen text", "Показывается посетителю до того, как он зайдёт на страницу.": "Shown to visitors before they enter the page.",
    "Фон страницы и курсор.": "Page background and cursor.", "Живой фон": "Animated background", "Анимированные частицы поверх фона страницы.": "Animated particles over the page background.", "Эффект": "Effect", "Без эффекта": "No effect", "Снег": "Snow", "Дождь": "Rain", "Матрица": "Matrix", "Параллакс": "Parallax", "Насыщенность": "Intensity", "3D-наклон карточки за курсором": "Tilt the card toward the cursor", "Курсор": "Cursor", "Свой курсор виден при управлении мышью. Цвет применяется к точке, кольцу и прицелу.": "The custom cursor appears when using a mouse. The color applies to dot, ring and crosshair.", "Стиль курсора": "Cursor style", "Системный": "System", "Светящаяся точка": "Glowing dot", "Кольцо": "Ring", "Прицел": "Crosshair", "Своя картинка курсора": "Custom cursor image", "PNG или WebP, желательно квадратный · до 4 МБ": "PNG or WebP, preferably square · up to 4 MB", "Непрозрачность, %": "Opacity, %", "Точка нажатия": "Cursor hotspot", "Центр картинки": "Image center", "Верхний левый угол": "Top-left corner",
    "Фон, цвета и шрифт страницы.": "Page background, colors and font.", "Фон": "Background", "Картинка, GIF или видео за карточкой профиля.": "Image, GIF or video behind your profile.", "Менять атмосферу по времени Москвы": "Change atmosphere by Moscow time", "Утро, день, вечер и ночь: мягкое освещение поверх твоего фона.": "Morning, day, evening and night: soft lighting over your background.", "Фон страницы": "Page background", "Картинки сжимаются автоматически · GIF и видео до 4 МБ": "Images are compressed automatically · GIF and video up to 4 MB", "Или указать ссылку на фон": "Or enter a background URL", "Тип фона": "Background type", "Картинка / GIF": "Image / GIF", "Видео": "Video", "Затемнение фона": "Background dimming", "Цвет и шрифт": "Color and font", "Акцентный цвет и шрифт, которым набрана твоя страница.": "Accent color and page font.", "Цвет акцента страницы": "Page accent color", "Шрифт страницы": "Page font", "Обычный": "Standard", "Свой шрифт": "Custom font", "Меняет превью и твою страницу. Кабинет остаётся в Minecraft.": "Changes your preview and page. The dashboard keeps the Minecraft font.", "Библиотека шрифтов": "Font library", "Выбери шрифт для страницы. Все варианты поддерживают кириллицу.": "Choose a page font. All fonts support Cyrillic.", "Поиск шрифтов": "Search fonts", "Привет, мир!": "Hello, world!", "Выбор заменит текущий шрифт страницы. Свой файл можно загрузить снова ниже.": "This replaces the current page font. You can upload your own file below.", "WOFF, WOFF2, TTF или OTF · до 4 МБ": "WOFF, WOFF2, TTF or OTF · up to 4 MB", "Или указать ссылку на шрифт": "Or enter a font URL", "Прямая ссылка на файл": "Direct file URL", "Сервер со шрифтом должен разрешать загрузку с других сайтов.": "The font server must allow cross-origin loading.",
    "Твоя библиотека, аудиофайлы и ссылки — всё для музыки на странице.": "Your library, audio files and links for page music.", "Моя библиотека": "My library", "Ссылки на треки YouTube, SoundCloud, Bandcamp или Vimeo.": "Links to YouTube, SoundCloud, Bandcamp or Vimeo tracks.", "Добавить": "Add", "Твой трек": "Your track", "Прямая ссылка на аудио": "Direct audio URL", "Ссылка на аудиофайл": "Audio file URL", "Название трека": "Track title", "Обложка": "Cover", "Повторять трек": "Loop track", "Свечение профиля под музыку": "Music-reactive profile glow", "Цвет свечения": "Glow color", "Плеер": "Player", "Как плеер выглядит на твоей странице.": "How the player looks on your page.", "Вид плеера": "Player style", "Классический": "Classic", "Компактный": "Compact", "Подборки и поиск по сервисам": "Collections and service search", "Плеер сервиса": "Service player", "Найти аудио": "Find audio", "Всё": "All",
    "Нажми на сеть и добавь ссылку — она появится на странице. Заполненные помечены «Добавлено».": "Select a network and add a link to show it on your page. Added links are marked.", "Discord в твоей карточке": "Discord on your profile", "Аватар, значки, активность и оформление": "Avatar, badges, activity and appearance", "Имя в Discord": "Discord username", "Сайт": "Website", "Твоя страница": "Your page", "Предпросмотр плашки": "Discord card preview", "Показывать карточку Discord": "Show Discord card", "Аватар, статус и значки Discord на странице.": "Discord avatar, status and badges on your page.",
    "Для синхронизации аватарки и статуса вступи на наш сервер и укажи ID Discord. Значки можно выбрать свободно.": "Join our server and enter your Discord ID to sync your avatar and status. Badges can be selected freely.", "Вступить в Discord ↗": "Join Discord ↗", "ID пользователя Discord": "Discord user ID", "Числовой ID нужен только для синхронизации. Выбор значков доступен без него.": "The numeric ID is only needed for synchronization. Badges do not require it.", "Где найти свой ID?": "Where can I find my ID?", "Получать аватар, статус и украшение из Discord": "Sync avatar, status and decoration from Discord", "Открывать подробный профиль по нажатию на плашку": "Open detailed profile when the card is clicked", "Биография Discord-профиля": "Discord profile bio", "Заполняется вручную: Discord не передаёт биографию боту.": "Entered manually: Discord does not provide the bio to the bot.", "Цвет подробного профиля": "Detailed profile color",
    "В числе участников с": "Member since", "Дата заполняется вручную и не подтверждается Discord.": "Entered manually and not verified by Discord.", "Интеграции": "Connections", "До пяти ссылок: название | HTTPS-ссылка, каждая с новой строки.": "Up to five links, one per line: name | HTTPS URL.", "Любимая игра": "Favorite game", "Одна игра: название | HTTPS-ссылка на обложку | теги через запятую. Обложка и теги необязательны.": "One game: name | HTTPS cover URL | comma-separated tags. Cover and tags are optional.", "Текущие игры": "Current games", "До пяти игр, каждая с новой строки. Формат такой же, как для любимой игры.": "Up to five games, one per line. Use the same format as Favorite game.", "Мои любимые игры": "My favorite games", "До 20 игр, каждая с новой строки. Формат такой же, как для любимой игры.": "Up to 20 games, one per line. Use the same format as Favorite game.", "Вишлист": "Wishlist", "Описание активности": "Activity description", "Показывается во вкладке «Активность» вместе с доступной активностью Discord.": "Shown on the Activity tab alongside available Discord activity.",
    "Стиль карточки": "Card style", "Стекло": "Glass", "Сплошной фон": "Solid", "Минимальный": "Minimal", "Цвет карточки": "Card color", "Плотность фона": "Background opacity", "Скругление": "Corner radius", "Аватарка из Discord": "Discord avatar", "Статус": "Status", "Значки Discord": "Discord badges", "Активность и трек": "Activity and track", "Выбери любые значки для своей плашки.": "Choose any badges for your card.", "Снять выбранные": "Clear selection", "Стриминг": "Streaming", "Возраст аккаунта": "Account age", "Время в играх": "Game time", "Разные игры": "Game variety", "Подарки": "Gifts", "Архивные значки": "Archived badges", "Приложения": "Apps", "Ничего не найдено": "No results found", "Показывать значков в плашке": "Badges visible on the card", "Остальные выбранные значки будут доступны через +N.": "Other selected badges will be available through +N.", "Значки выбираются тобой и сохраняются независимо от синхронизации Discord.": "You choose these badges; they are saved independently of Discord sync.", "Настройки остаются в твоём черновике.": "Settings remain in your draft.", "Готово": "Done",
    "Логин определяет адрес страницы. Пароль можно изменить здесь.": "Your username determines the page address. You can change your password here.", "Почта": "Email", "Загружаем…": "Loading…", "Обновить": "Refresh", "Привязать почту": "Link email", "Отправить подтверждение": "Send confirmation", "Для восстановления доступа и входа по почте.": "For account recovery and email sign-in.", "Вход через сервисы": "Sign in with services", "Привяжи сервис здесь, чтобы входить в этот же аккаунт.": "Link a service here to sign in to this account.", "Не привязан": "Not linked", "Привязать": "Link", "Смена пароля": "Change password", "Минимум 8 символов. Старый пароль перестанет работать.": "At least 8 characters. Your old password will stop working.", "Текущий пароль": "Current password", "Новый пароль": "New password", "Повтори новый пароль": "Repeat new password", "Изменить пароль": "Change password", "Сброс страницы": "Reset page", "Удалит черновик и опубликованную версию. Аккаунт останется.": "Deletes the draft and published page. Your account remains.", "Удалить мою страницу": "Delete my page", "Сохранить черновик": "Save draft", "Применить к странице": "Apply to page", "Черновик виден только тебе. Изменения появятся на странице после применения.": "Only you can see the draft. Changes appear on your page after applying.",
    "Превью": "Preview", "в реальном времени": "live", "На весь экран ↗": "Expand preview ↗", "Свернуть превью ↓": "Collapse preview ↓", "Переместить блоки": "Move blocks", "Завершить перемещение": "Finish moving", "Сбросить": "Reset", "Экран": "Screen", "Компьютер · 1280 × 800": "Desktop · 1280 × 800", "Большой экран · 1920 × 1080": "Large screen · 1920 × 1080", "Телефон · 390 × 844": "Phone · 390 × 844", "Моё окно": "My window", "Масштаб": "Zoom", "Вписать целиком": "Fit to screen", "75% · крупно": "75% · large", "К центру": "Center", "Сетка и выравнивание": "Grid and alignment", "Показать сетку": "Show grid", "Привязка": "Snap to grid", "Линии центра": "Center guides", "Шаг, px": "Step, px", "Яркость, %": "Brightness, %", "По центру ↔": "Center ↔", "По центру ↕": "Center ↕", "В центр экрана": "Center on screen", "Страница ещё не опубликована": "Page not published yet",
    "Меняй настройки здесь и смотри результат в превью. Чтобы обновить страницу, примени изменения в кабинете.": "Change settings here and see the preview. Apply changes in the dashboard to update your page.",
    "Включи плашку и добавь Discord, чтобы увидеть её здесь.": "Enable the card and add a Discord username to preview it here.",
    "В Discord открой «Настройки → Расширенные» и включи режим разработчика. Затем нажми правой кнопкой по своему профилю → «Копировать ID пользователя».": "In Discord, open Settings → Advanced and enable Developer Mode. Then right-click your profile and select Copy User ID.",
    "Показывать подсказку «нажми, чтобы скопировать» и значок копирования": "Show the copy hint and copy icon",
    "Добавь ID и вступи на сервер, чтобы включить обновление.": "Enter your ID and join the server to enable updates.",
    "Синхронизация выключена. В карточке используются твои настройки.": "Synchronization is off. The card uses your settings.",
    "Укажи числовой ID Discord, чтобы обновлять карточку.": "Enter a numeric Discord ID to update the card.",
    "Аккаунт пока не найден на сервере. Вступи по ссылке выше и дождись обновления.": "The account was not found on the server. Join using the link above and wait for an update.",
    "Данных пока нет. После вступления и публикации страницы дождись автоматического обновления.": "No data yet. After joining and publishing your page, wait for an automatic update.",
    "Сохрани и примени настройки. После вступления на сервер данные появятся при следующем обновлении.": "Save and apply your settings. After joining the server, data will appear on the next update.",
    "Приглашай друзей и получай значки Diamond.": "Invite friends and earn Diamond badges.",
    "Для входа через Google или Discord пароль не нужен. Можно создать его через привязанную почту.": "Google or Discord sign-in does not require a password. You can create one using your linked email.",
    "Создать пароль по почте": "Create a password by email",
    "MP3, OGG, WAV, M4A или WebM · до 4 МБ": "MP3, OGG, WAV, M4A or WebM · up to 4 MB",
    "MP3 и другие аудиофайлы работают сразу. Для скачивания с YouTube или SoundCloud вставь ссылку в «Мою библиотеку». Яндекс Музыку и Spotify ищи в подборке ниже.": "MP3 and other audio files work immediately. To download from YouTube or SoundCloud, paste a link into My library. Find Yandex Music and Spotify in the collection below.",
    "Реакция работает с файлами сайта и библиотеки; внешние аудиоссылки и встроенные плееры могут не поддерживаться. При уменьшении движения эффект отключён.": "The effect works with site and library files; external audio and embedded players may not be supported. It is disabled when reduced motion is enabled.",
    "Выбери блок и перетащи его. Esc — завершить.": "Select and drag a block. Press Esc to finish.",
    "Выбери блок в режиме перемещения": "Select a block in move mode",
    "Превью страницы с прокруткой": "Scrollable page preview",
    "Сохраняем и применяем изменения…": "Saving and applying changes…",
    "Сохраняем черновик…": "Saving draft…",
    "Готово. Изменения появились на твоей странице.": "Done. Changes are live on your page.",
    "Черновик сохранён. Чтобы обновить страницу для посетителей, нажми «Применить к странице».": "Draft saved. Select Apply to page to update the page for visitors.",
    "Страница обновлена": "Page updated", "Уровень · —": "Level · —", "Уровень · загрузка…": "Level · loading…", "Уровень недоступен": "Level unavailable",
    "Закрыть настройки Discord": "Close Discord settings", "Добавлено": "Added", "Ничего не нашлось. Попробуй другое настроение или запрос.": "No results. Try another mood or search.",
    "Выйти": "Sign out", "Топ профилей ↗": "Top profiles ↗", "Не удалось обновить интерфейс. Обнови страницу с очисткой кеша.": "Could not update the interface. Clear your browser cache and reload.",
    "Свой шрифт добавлен · можно заменить другим файлом": "Custom font added · you can replace it with another file",
    "Выбран шрифт из библиотеки · можно заменить другим файлом": "Library font selected · you can replace it with another file",
    "Файл убран. Можно загрузить другой.": "File removed. You can upload another.",
    "Для «Из Discord» включи синхронизацию и укажи свой ID в соцсетях.": "To use “From Discord”, enable synchronization and enter your Discord ID under Social links.",
    "Текущее украшение твоего аватара в Discord.": "Your current Discord avatar decoration.",
    "В Discord сейчас нет украшения аватара.": "Your Discord avatar has no decoration right now.",
    "Ждём данные Discord. Проверь ID и участие в сервере.": "Waiting for Discord data. Check your ID and server membership.",
    "Перетаскивай блоки мышью или пальцем. Нажми Esc, чтобы закончить.": "Drag blocks with a mouse or finger. Press Esc to finish.",
    "Выбрано 0 / 32": "Selected 0 / 32", "Шрифтов: 28": "Fonts: 28", "Шрифты не найдены.": "No fonts found.",
    "Напиши пару слов о себе": "Write a few words about yourself", "Чем ты любишь заниматься?": "What do you enjoy doing?",
    "Название игры | https://example.com/cover.jpg": "Game name | https://example.com/cover.jpg",
    "Показывать уровень аккаунта": "Show account level", "Показывать просмотры профиля": "Show profile views",
    "Вставь ссылку": "Paste a link", "Название игры": "Game name", "Найти шрифт": "Find a font",
    "«Скачать и выбрать» сохраняет доступное аудио в библиотеку для твоего плеера. «Плеер сервиса» встраивает трек без скачивания; его доступность и автозапуск зависят от площадки.": "Download and select saves available audio to your library. Service player embeds the track without downloading; availability and autoplay depend on the service.",
    "выбрано iwtxz": "selected by iwtxz", "Твоя волна на тёмной стороне": "Your wave on the dark side", "Тёмная сторона": "Dark side", "Мечтать": "Dream", "Инди": "Indie", "Открыть поиск в Яндекс Музыка ↗": "Search Yandex Music ↗",
    "Награда за приглашения": "Referral reward", "Твоя ссылка": "Your link", "Поделись ссылкой. Ты получишь Diamond, когда приглашённый опубликует страницу с аватаром и описанием.": "Share your link. You will receive a Diamond when an invited user publishes a page with an avatar and description.",
    "Реферальная ссылка": "Referral link", "Скопировать ссылку": "Copy link", "Ссылка скопирована.": "Link copied.", "Не удалось скопировать автоматически. Скопируй выделенную ссылку.": "Could not copy automatically. Copy the selected link.",
    "Приглашённые": "Invited users", "Пока нет приглашённых.": "No invited users yet.", "Твой значок Diamond": "Your Diamond badge", "Значка пока нет.": "No badge yet.",
    "Первый заполненный профиль откроет Diamond. Значок улучшается за 1, 5, 10 и 25 выполненных приглашений; цвет, фон и положение можно настроить.": "The first completed profile unlocks Diamond. The badge improves at 1, 5, 10 and 25 completed referrals; color, background and position are customizable.",
    "Показывать на странице": "Show on page", "Фон под значком": "Badge background", "Сохранить значок": "Save badge", "Значок сохранён.": "Badge saved.", "Загружаем реферальную систему…": "Loading referrals…", "Попробовать ещё раз": "Try again", "Сохраняем…": "Saving…", "Значок Diamond": "Diamond badge",
    "Чтобы переместить значок, включи его показ и нажми «Переместить блоки» в превью.": "To move the badge, enable it and select Move blocks in the preview.",
    "Ищем треки…": "Searching for tracks…", "Поиск временно недоступен.": "Search is temporarily unavailable.", "Результаты поиска": "Search results", "Популярное в SoundCloud": "Popular on SoundCloud", "По этому запросу ничего не найдено.": "No results for this search.", "Скачан ✓": "Downloaded ✓", "Скачать и выбрать": "Download and select", "Закрыть прослушивание ×": "Close preview ×", "Скачиваем аудио на сервер…": "Downloading audio to the server…", "Трек в очереди…": "Track queued…", "Добавляем трек…": "Adding track…", "Выбрать трек": "Select track", "Укажи ссылку на трек.": "Enter a track URL.", "Аудиофайл скачан и готов. Примени изменения к странице.": "Audio downloaded and ready. Apply changes to your page.",
    "Сохрани первый трек по ссылке или загрузи файл ниже.": "Save your first track from a link or upload a file below.", "Поиск занял слишком много времени. Попробуй ещё раз.": "Search timed out. Try again.", "Введи название трека или исполнителя.": "Enter a track title or artist.",
    "Заполни ник и название вкладки.": "Enter a nickname and tab title.",
    "Ссылка должна начинаться с https:// и вести на твою страницу.": "The link must start with https:// and point to your page.",
    "Для файлов по ссылке используй адрес с https://.": "File URLs must start with https://.",
    "Загрузи свой шрифт или добавь прямую ссылку на него.": "Upload a font or add a direct URL.",
    "ID Discord должен состоять из 17–20 цифр.": "The Discord ID must contain 17–20 digits.",
    "Для обновления карточки укажи ID пользователя Discord.": "Enter a Discord user ID to update the card.",
    "Для украшения из Discord укажи ID и включи синхронизацию.": "Enter your Discord ID and enable synchronization to use the Discord decoration.",
    "Черновик сохранён, но за время запроса появились новые изменения. Они остались в редакторе — примени их ещё раз.": "The draft was saved, but new changes appeared during the request. They remain in the editor; apply them again.",
    "Этот формат не поддерживается. Выбери файл из списка под полем.": "This format is not supported. Choose a file format listed below the field.",
    "Размер файла должен быть больше нуля и не больше 4 МБ.": "File size must be greater than zero and at most 4 MB.",
    "Файл загружен. Сохрани черновик или примени изменения к странице.": "File uploaded. Save the draft or apply changes to the page.",
    "Страница удалена. Можно настроить новую.": "Page deleted. You can create a new one.",
    "Сервер не ответил вовремя. Попробуй ещё раз.": "The server timed out. Try again.",
    "Не удалось связаться с сервером. Проверь соединение.": "Could not reach the server. Check your connection.",
    "Не получилось выполнить действие. Попробуй ещё раз.": "Could not complete the action. Try again.",
    "Слишком много попыток. Попробуй немного позже.": "Too many attempts. Try again later.",
    "Время входа истекло. Войди ещё раз.": "Your session expired. Sign in again.",
    "Нет доступа к этой операции.": "You do not have permission for this action.",
    "Сервер вернул неверные настройки профиля.": "The server returned invalid profile settings.",
    "Укажи действующий адрес почты.": "Enter a valid email address.",
    "Введите текущий пароль.": "Enter your current password.",
    "Текущий пароль неверный.": "The current password is incorrect.",
    "Новый пароль должен отличаться от текущего.": "The new password must differ from the current password.",
    "Пароль должен содержать от 8 до 128 символов.": "The password must contain 8–128 characters.",
    "Для подробной карточки Discord нужно обновить базу. Настройки остались в редакторе.": "The database must be updated for the detailed Discord profile. Your settings remain in the editor.",
    "Новые настройки ещё не включены на сервере. Обратись к владельцу сайта.": "The new settings are not enabled on the server yet. Contact the site owner.",
    "Игры Steam": "Steam games", "Найди игру и выбери, в какой раздел её добавить. Обложка загрузится из Steam.": "Find a game and choose where to add it. Its cover loads from Steam.",
    "Раздел": "Section", "Раздел игр": "Game section", "Найти игру в Steam": "Search Steam games", "Ручной ввод игр и обложек": "Enter games and covers manually",
    "Игра уже добавлена.": "This game is already added.", "Игра добавлена.": "Game added.", "Список игр слишком длинный.": "The game list is too long.",
    "Выбери игру.": "Select a game.", "Игры не найдены.": "No games found.", "Введи не меньше двух символов.": "Enter at least two characters.", "Ищем игры…": "Searching games…", "Не удалось загрузить каталог Steam. Попробуй позже.": "Could not load the Steam catalog. Try again later."
  };
  const select = document.getElementById("cabinetLanguage");
  if (!select) return;
  const languageControl = select.closest(".cabinet-language");
  const languageCode = document.getElementById("cabinetLanguageCode");
  const chrome = document.querySelector(".iwtxz-site-chrome");
  if (chrome && languageControl) chrome.insertBefore(languageControl, chrome.querySelector(".site-project-telegram"));
  const roots = [...document.querySelectorAll(".requires-auth, #accountControls, .top-ranking-link")];
  const original = new WeakMap();
  const originalAttributes = new WeakMap();
  const attributes = ["aria-label", "title", "placeholder", "alt"];
  const excluded = "#accountName, #userLine, #pageAddress, #nicknameEffectDemo, #descriptionEffectDemo, #previewTabTitle, .discord-settings-preview-card, .catalog-track-info, .library-track strong, .discord-game-results, [data-user-content]";
  let language = "ru";
  try { language = localStorage.getItem("iwtxz:cabinet-language") === "en" ? "en" : "ru"; }
  catch (error) { console.warn("Could not read dashboard language:", error); }
  const reverse = new Map(Object.entries(translations).map(([ru, en]) => [en, ru]));
  function translate(value) {
    const raw = value.trim();
    const source = reverse.get(raw) || raw;
    let target = language === "en" ? translations[source] || source : source;
    if (language === "en" && !translations[source]) {
      const count = source.match(/^Шрифтов: (\d+)$/);
      const selected = source.match(/^Выбрано (\d+) \/ (\d+)$/);
      const gameLimit = source.match(/^Можно добавить до (\d+) игр\.$/);
      const removeGame = source.match(/^Убрать (.+)$/);
      const search = source.match(/^Найдено настроек: (\d+)$/);
      const decorations = source.match(/^(\d+) (украшений|из коллекции Discord)$/);
      const months = source.match(/^(.*?) · (\d+) мес\.$/);
      const years = source.match(/^(Account Age) · (\d+) (?:год|года|лет)$/);
      const entries = source.match(/^Проверь поле: не больше (\d+) строк, название до 80 символов и корректная HTTPS-ссылка после \|\.$/);
      if (count) target = `Fonts: ${count[1]}`;
      else if (selected) target = `Selected ${selected[1]} / ${selected[2]}`;
      else if (gameLimit) target = `You can add up to ${gameLimit[1]} games.`;
      else if (removeGame) target = `Remove ${removeGame[1]}`;
      else if (search) target = `Settings found: ${search[1]}`;
      else if (decorations) target = decorations[2] === "украшений" ? `${decorations[1]} decorations` : `${decorations[1]} from the Discord collection`;
      else if (months) target = `${months[1]} · ${months[2]} mo.`;
      else if (years) target = `${years[1]} · ${years[2]} yr.`;
      else if (entries) target = `Check this field: at most ${entries[1]} lines, a name of up to 80 characters, and a valid HTTPS URL after |.`;
      else if (source.includes(" · архив")) target = source.replace(" · архив", " · legacy");
    }
    return value.replace(raw, target);
  }
  function apply(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      if (!root.parentElement || root.parentElement.closest(excluded)) return;
      const current = root.nodeValue;
      const previous = original.get(root);
      if (!previous || (current !== previous.rendered && current !== previous.source)) original.set(root, { source: current, rendered: current });
      const record = original.get(root);
      const next = language === "en" ? translate(record.source) : record.source;
      record.rendered = next;
      if (current !== next) root.nodeValue = next;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches(excluded)) return;
    let saved = originalAttributes.get(root);
    if (!saved) { saved = new Map(); originalAttributes.set(root, saved); }
    for (const attr of attributes) {
      if (!root.hasAttribute(attr)) continue;
      const value = root.getAttribute(attr);
      let record = saved.get(attr);
      if (!record || (value !== record.rendered && value !== record.source)) {
        record = { source: value, rendered: value };
        saved.set(attr, record);
      }
      const next = language === "en" ? translate(record.source) : record.source;
      record.rendered = next;
      if (value !== next) root.setAttribute(attr, next);
    }
    for (const child of root.childNodes) apply(child);
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") apply(record.target);
      else if (record.type === "childList") for (const node of record.addedNodes) apply(node);
      else apply(record.target);
    }
  });
  function render() {
    select.value = language;
    if (languageCode) languageCode.textContent = language.toUpperCase();
    const label = language === "en" ? "Dashboard language" : "Язык кабинета";
    select.setAttribute("aria-label", label);
    if (languageControl) languageControl.title = label;
    for (const root of roots) { root.lang = language; apply(root); }
  }
  select.addEventListener("change", () => {
    language = select.value === "en" ? "en" : "ru";
    try { localStorage.setItem("iwtxz:cabinet-language", language); }
    catch (error) { console.warn("Could not save dashboard language:", error); }
    render();
  });
  render();
  for (const root of roots) observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
})();
