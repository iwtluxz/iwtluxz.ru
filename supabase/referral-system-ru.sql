-- ============================================================================
-- СИСТЕМА РЕФЕРАЛОВ С ЗНАЧКАМИ DIAMOND
-- ============================================================================
-- Запустить в SQL Editor Supabase после setup.sql
-- 
-- Содержит:
-- - Таблицы для хранения реферальных ссылок и регистраций
-- - Таблица для заработанных значков Diamond
-- - RLS политики для безопасности
-- - RPC функции для управления системой

BEGIN;

-- ============================================================================
-- ТАБЛИЦА: РЕФЕРАЛЬНЫЕ ССЫЛКИ
-- ============================================================================
-- Хранит уникальные реферальные ссылки каждого пользователя
-- Один пользователь = одна ссылка

CREATE TABLE IF NOT EXISTS public.referral_links (
  -- Уникальный идентификатор ссылки
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- ID пользователя, который создал ссылку
  referrer_id UUID NOT NULL REFERENCES public.profile_accounts(user_id) ON DELETE CASCADE,
  
  -- Уникальный код ссылки (8-16 символов, lowercase alphanumeric)
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]{8,16}$'),
  
  -- Временные метки
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Индекс для быстрого поиска по referrer_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_links_referrer ON public.referral_links(referrer_id);

-- ============================================================================
-- ТАБЛИЦА: РЕГИСТРАЦИИ ПО РЕФЕРАЛАМ
-- ============================================================================
-- Отслеживает, кого и кто пригласил
-- Содержит информацию о статусе завершения профиля

CREATE TABLE IF NOT EXISTS public.referral_registrations (
  -- Уникальный идентификатор регистрации
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- ID приглашённого пользователя (может быть приглашён только один раз)
  invited_user_id UUID NOT NULL UNIQUE REFERENCES public.profile_accounts(user_id) ON DELETE CASCADE,
  
  -- ID реферальной ссылки, по которой произошла регистрация
  referral_link_id UUID NOT NULL REFERENCES public.referral_links(id) ON DELETE CASCADE,
  
  -- Дата регистрации по ссылке
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  -- Дата завершения профиля (NULL если профиль ещё не завершён)
  profile_completed_at TIMESTAMPTZ,
  
  -- Временные метки
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_referral_registrations_invited ON public.referral_registrations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_registrations_link ON public.referral_registrations(referral_link_id);

-- ============================================================================
-- ТАБЛИЦА: ЗАРАБОТАННЫЕ ЗНАЧКИ
-- ============================================================================
-- Хранит значки Diamond, заработанные пользователями
-- Каждый значок имеет настройки внешнего вида

CREATE TABLE IF NOT EXISTS public.earned_badges (
  -- Уникальный идентификатор значка
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- ID пользователя, которому принадлежит значок
  owner_id UUID NOT NULL REFERENCES public.profile_accounts(user_id) ON DELETE CASCADE,
  
  -- Тип значка (в будущем может быть расширено)
  badge_type TEXT NOT NULL CHECK (badge_type = 'diamond') DEFAULT 'diamond',
  
  -- ========== ПАРАМЕТРЫ СВЕЧЕНИЯ ==========
  
  -- Цвет свечения в HEX формате (#RRGGBB)
  glow_color TEXT NOT NULL DEFAULT '#ffffff' CHECK (glow_color ~ '^#[0-9a-f]{6}$'),
  
  -- Интенсивность свечения (мягкое, среднее, интенсивное)
  glow_intensity TEXT NOT NULL DEFAULT 'medium' CHECK (glow_intensity IN ('soft', 'medium', 'intense')),
  
  -- Скорость анимации свечения (медленно, нормально, быстро)
  glow_speed TEXT NOT NULL DEFAULT 'normal' CHECK (glow_speed IN ('slow', 'normal', 'fast')),
  
  -- ========== ПАРАМЕТРЫ ПОЛОЖЕНИЯ ==========
  
  -- Положение значка на странице
  -- 'hidden' - скрыт
  -- 'name' - рядом с именем пользователя
  -- 'sidebar' - в боковой колонке
  -- 'custom' - на пользовательском месте (position_x, position_y)
  position TEXT NOT NULL DEFAULT 'hidden' CHECK (position IN ('hidden', 'name', 'sidebar', 'custom')),
  
  -- X координата для position='custom' (пиксели)
  position_x INTEGER DEFAULT 0,
  
  -- Y координата для position='custom' (пиксели)
  position_y INTEGER DEFAULT 0,
  
  -- ID пользователя, который выдал этот значок
  earned_from_user_id UUID REFERENCES public.profile_accounts(user_id) ON DELETE SET NULL,
  
  -- Временные метки
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_earned_badges_owner ON public.earned_badges(owner_id);
CREATE INDEX IF NOT EXISTS idx_earned_badges_earned_from ON public.earned_badges(earned_from_user_id);

-- ============================================================================
-- ВКЛЮЧЕНИЕ ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE public.referral_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earned_badges ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- БАЗОВЫЕ ПРИВИЛЕГИИ
-- ============================================================================

REVOKE ALL ON public.referral_links, public.referral_registrations, public.earned_badges 
  FROM public, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.referral_links TO authenticated;
GRANT SELECT ON public.referral_registrations TO authenticated;
GRANT SELECT ON public.earned_badges TO anon, authenticated;
GRANT UPDATE ON public.earned_badges TO authenticated;

-- ============================================================================
-- RLS ПОЛИТИКИ: РЕФЕРАЛЬНЫЕ ССЫЛКИ
-- ============================================================================

-- Пользователь может видеть только свою реферальную ссылку
DROP POLICY IF EXISTS iwtxz_referral_links_read_own ON public.referral_links;
CREATE POLICY iwtxz_referral_links_read_own ON public.referral_links 
  FOR SELECT TO authenticated
  USING (referrer_id = (SELECT auth.uid()));

-- Пользователь может обновлять только свою ссылку
DROP POLICY IF EXISTS iwtxz_referral_links_update_own ON public.referral_links;
CREATE POLICY iwtxz_referral_links_update_own ON public.referral_links 
  FOR UPDATE TO authenticated
  USING (referrer_id = (SELECT auth.uid()))
  WITH CHECK (referrer_id = (SELECT auth.uid()));

-- ============================================================================
-- RLS ПОЛИТИКИ: РЕГИСТРАЦИИ ПО РЕФЕРАЛАМ
-- ============================================================================

-- Пользователь может видеть:
-- 1. Регистрации, где он пригласил пользователя (как referrer)
-- 2. Свою собственную регистрацию (как invited_user)
DROP POLICY IF EXISTS iwtxz_referral_registrations_read_own ON public.referral_registrations;
CREATE POLICY iwtxz_referral_registrations_read_own ON public.referral_registrations 
  FOR SELECT TO authenticated
  USING (
    invited_user_id = (SELECT auth.uid()) 
    OR EXISTS (
      SELECT 1 FROM public.referral_links rl
      WHERE rl.id = referral_link_id 
      AND rl.referrer_id = (SELECT auth.uid())
    )
  );

-- ============================================================================
-- RLS ПОЛИТИКИ: ЗАРАБОТАННЫЕ ЗНАЧКИ
-- ============================================================================

-- Общественность может видеть значки, которые не скрыты (position != 'hidden')
-- Пользователь всегда может видеть свои значки, даже если они скрыты
DROP POLICY IF EXISTS iwtxz_earned_badges_read ON public.earned_badges;
CREATE POLICY iwtxz_earned_badges_read ON public.earned_badges 
  FOR SELECT TO anon, authenticated
  USING (
    position <> 'hidden' 
    OR owner_id = (SELECT auth.uid())
  );

-- Пользователь может обновлять только свои значки
DROP POLICY IF EXISTS iwtxz_earned_badges_update_own ON public.earned_badges;
CREATE POLICY iwtxz_earned_badges_update_own ON public.earned_badges 
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- ============================================================================
-- RPC ФУНКЦИЯ: ГЕНЕРАЦИЯ РЕФЕРАЛЬНОГО КОДА
-- ============================================================================
-- Генерирует криптографически-безопасный код для реферальной ссылки
-- Формат: 8-16 символов, lowercase alphanumeric
-- Гарантированно уникален

CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS TEXT 
LANGUAGE plpgsql 
STABLE
AS $$
DECLARE
  v_code TEXT;
  v_attempts INTEGER := 0;
BEGIN
  LOOP
    -- Генерируем случайные байты и кодируем в base64
    v_code := TRANSLATE(
      SUBSTRING(ENCODE(gen_random_bytes(6), 'base64'), 1, 8), 
      '+/=', 
      '0'
    );
    
    -- Переводим в lowercase и берём первые 8 символов
    v_code := LOWER(SUBSTRING(v_code, 1, 8));
    
    -- Проверяем формат и уникальность
    IF v_code ~ '^[a-z0-9]{8}$' 
      AND NOT EXISTS(
        SELECT 1 FROM public.referral_links 
        WHERE referral_links.code = v_code
      ) 
    THEN
      RETURN v_code;
    END IF;
    
    v_attempts := v_attempts + 1;
    
    -- Если не получилось за 10 попыток - ошибка
    IF v_attempts > 10 THEN
      RAISE EXCEPTION 'Не удалось сгенерировать уникальный код реферальной ссылки после 10 попыток';
    END IF;
  END LOOP;
END;
$$;

-- ============================================================================
-- RPC ФУНКЦИЯ: СОЗДАНИЕ РЕФЕРАЛЬНОЙ ССЫЛКИ
-- ============================================================================
-- Создаёт новую реферальную ссылку для текущего пользователя
-- Если ссылка уже существует - возвращает существующую
-- Вызывается только аутентифицированным пользователем

CREATE OR REPLACE FUNCTION public.create_referral_link()
RETURNS TABLE (
  code TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_code TEXT;
BEGIN
  -- Получить ID текущего пользователя
  v_user_id := (SELECT auth.uid());
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Пользователь не аутентифицирован';
  END IF;
  
  -- Проверить, есть ли уже ссылка для этого пользователя
  IF EXISTS(
    SELECT 1 FROM public.referral_links 
    WHERE referrer_id = v_user_id
  ) THEN
    RETURN QUERY
    SELECT referral_links.code, referral_links.created_at
    FROM public.referral_links
    WHERE referrer_id = v_user_id;
    RETURN;
  END IF;
  
  -- Генерируем новый код
  v_code := public.generate_referral_code();
  
  -- Создаём новую ссылку
  RETURN QUERY
  INSERT INTO public.referral_links (referrer_id, code)
  VALUES (v_user_id, v_code)
  RETURNING referral_links.code, referral_links.created_at;
END;
$$;

-- ============================================================================
-- RPC ФУНКЦИЯ: РЕГИСТРАЦИЯ ПО РЕФЕРАЛЬНОЙ ССЫЛКЕ
-- ============================================================================
-- Регистрирует нового пользователя как приглашённого
-- Вызывается при регистрации нового пользователя
-- Пользователь может быть зарегистрирован только один раз

CREATE OR REPLACE FUNCTION public.register_referral(
  p_invited_user_id UUID,
  p_referral_code TEXT
)
RETURNS TABLE (
  success BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = ''
AS $$
DECLARE
  v_link_id UUID;
BEGIN
  -- Проверить, что пользователь не уже зарегистрирован
  IF EXISTS(
    SELECT 1 FROM public.referral_registrations 
    WHERE invited_user_id = p_invited_user_id
  ) THEN
    RETURN QUERY SELECT FALSE, 'Пользователь уже зарегистрирован через реферальную ссылку'::TEXT;
    RETURN;
  END IF;
  
  -- Найти реферальную ссылку по коду
  SELECT id INTO v_link_id
  FROM public.referral_links
  WHERE code = p_referral_code;
  
  IF v_link_id IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Реферальная ссылка не найдена'::TEXT;
    RETURN;
  END IF;
  
  -- Создать регистрацию
  INSERT INTO public.referral_registrations (invited_user_id, referral_link_id)
  VALUES (p_invited_user_id, v_link_id)
  ON CONFLICT (invited_user_id) DO NOTHING;
  
  RETURN QUERY SELECT TRUE, 'Регистрация успешна'::TEXT;
END;
$$;

-- ============================================================================
-- RPC ФУНКЦИЯ: ОТМЕТИТЬ ПРОФИЛЬ КАК ЗАВЕРШЁННЫЙ
-- ============================================================================
-- Отмечает профиль пользователя как завершённый
-- Автоматически выдаёт значок Diamond пригласившему
-- Значок выдаётся только один раз

CREATE OR REPLACE FUNCTION public.mark_profile_completed(
  p_user_id UUID
)
RETURNS TABLE (
  success BOOLEAN,
  badge_id UUID,
  message TEXT
)
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = ''
AS $$
DECLARE
  v_referral_link_id UUID;
  v_referrer_id UUID;
  v_badge_id UUID;
BEGIN
  -- Найти регистрацию для этого пользователя
  SELECT referral_link_id 
  INTO v_referral_link_id
  FROM public.referral_registrations
  WHERE invited_user_id = p_user_id
  AND profile_completed_at IS NULL;
  
  IF v_referral_link_id IS NULL THEN
    RETURN QUERY SELECT FALSE, NULL::UUID, 'Регистрация не найдена или профиль уже завершён'::TEXT;
    RETURN;
  END IF;
  
  -- Найти пригласившего пользователя (referrer)
  SELECT referrer_id INTO v_referrer_id
  FROM public.referral_links
  WHERE id = v_referral_link_id;
  
  -- Отметить профиль как завершённый
  UPDATE public.referral_registrations
  SET profile_completed_at = now()
  WHERE invited_user_id = p_user_id
  AND profile_completed_at IS NULL;
  
  -- Выдать значок Diamond пригласившему
  INSERT INTO public.earned_badges (
    owner_id,
    badge_type,
    earned_from_user_id
  )
  VALUES (
    v_referrer_id,
    'diamond',
    p_user_id
  )
  RETURNING earned_badges.id INTO v_badge_id;
  
  RETURN QUERY SELECT TRUE, v_badge_id, 'Профиль отмечен завершённым, значок выдан'::TEXT;
END;
$$;

-- ============================================================================
-- RPC ФУНКЦИЯ: ПОЛУЧИТЬ КОЛИЧЕСТВО ЗАВЕРШЁННЫХ ПРИГЛАШЕНИЙ
-- ============================================================================
-- Возвращает количество приглашённых пользователей, которые завершили профиль

CREATE OR REPLACE FUNCTION public.get_referral_stats(
  p_user_id UUID
)
RETURNS TABLE (
  total_invited BIGINT,
  profiles_completed BIGINT
)
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_invited,
    COUNT(profile_completed_at)::BIGINT as profiles_completed
  FROM public.referral_registrations rr
  JOIN public.referral_links rl ON rr.referral_link_id = rl.id
  WHERE rl.referrer_id = p_user_id;
END;
$$;

-- ============================================================================
-- ЗАВЕРШЕНИЕ ТРАНЗАКЦИИ
-- ============================================================================

COMMIT;

-- ============================================================================
-- ИНСТРУКЦИИ ДЛЯ УСТАНОВКИ
-- ============================================================================
/*

После выполнения этого SQL скрипта:

1. Убедитесь, что RLS включен и работает:
   SELECT schemaname, tablename 
   FROM pg_tables 
   WHERE tablename IN ('referral_links', 'referral_registrations', 'earned_badges');

2. Проверьте политики:
   SELECT * FROM pg_policies 
   WHERE tablename IN ('referral_links', 'referral_registrations', 'earned_badges');

3. Создайте тестового пользователя и проверьте функции:
   SELECT * FROM public.create_referral_link();

4. Подключите JavaScript файлы к вашему приложению:
   - referral-backend-ru.js (API слой)
   - referral-system.js (UI компоненты)
   - referral-auth-ru.js (обработка аутентификации)

5. Обновите HTML страницу:
   <link rel="stylesheet" href="referral-system-ru.css">
   <script src="referral-backend-ru.js"></script>
   <script src="referral-auth-ru.js"></script>
   <script src="referral-system.js"></script>

*/
