(() => {
  "use strict";

  // API слой для взаимодействия с Supabase при работе с рефералами
  window.IwtxzReferralBackend = window.IwtxzReferralBackend || {};

  // Получить текущую реферальную ссылку пользователя
  async function getReferralLink() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Получить последнюю созданную ссылку
      const { data, error } = await supabase
        .from('referral_links')
        .select('code')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        // Если ссылки нет - создать новую
        if (error.code === 'PGRST116') {
          return await createReferralLink();
        }
        throw error;
      }

      return `${window.location.origin}/?ref=${data.code}`;
    } catch (err) {
      console.error('Ошибка получения реферальной ссылки:', err);
      return null;
    }
  }

  // Создать новую реферальную ссылку для текущего пользователя
  async function createReferralLink() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Вызвать RPC функцию для создания ссылки
      const { data, error } = await supabase.rpc('create_referral_link');
      if (error) throw error;

      if (data) {
        return `${window.location.origin}/?ref=${data.code}`;
      }
    } catch (err) {
      console.error('Ошибка создания реферальной ссылки:', err);
      return null;
    }
  }

  // Получить список всех приглашённых пользователей
  async function getInvitedUsers() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // Получить все регистрации по рефералам текущего пользователя
      const { data, error } = await supabase
        .from('referral_registrations')
        .select(`
          id,
          invited_user_id,
          profile_completed_at,
          created_at,
          profile_accounts:invited_user_id(username)
        `)
        .select('referral_links!inner(referrer_id)', { count: 'exact' })
        .eq('referral_links.referrer_id', user.id);

      if (error) throw error;

      return (data || []).map(reg => ({
        id: reg.invited_user_id,
        username: reg.profile_accounts?.username || 'Пользователь',
        profile_completed_at: reg.profile_completed_at,
        registered_at: reg.created_at
      }));
    } catch (err) {
      console.error('Ошибка получения списка приглашённых:', err);
      return [];
    }
  }

  // Получить список всех заработанных значков Diamond
  async function getEarnedBadges() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // Получить все значки Diamond текущего пользователя с информацией о том, кто их выдал
      const { data, error } = await supabase
        .from('earned_badges')
        .select(`
          id,
          badge_type,
          glow_color,
          glow_intensity,
          glow_speed,
          position,
          position_x,
          position_y,
          created_at,
          profile_accounts:earned_from_user_id(username)
        `)
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []).map(badge => ({
        ...badge,
        earned_from_username: badge.profile_accounts?.username
      }));
    } catch (err) {
      console.error('Ошибка получения заработанных значков:', err);
      return [];
    }
  }

  // Обновить настройки внешнего вида значка Diamond
  async function updateBadgeSettings(badgeSettings) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Обновить все значки пользователя с новыми настройками
      const { error } = await supabase
        .from('earned_badges')
        .update({
          glow_color: badgeSettings.glow_color,
          glow_intensity: badgeSettings.glow_intensity,
          glow_speed: badgeSettings.glow_speed,
          position: badgeSettings.position,
          position_x: badgeSettings.position_x || 0,
          position_y: badgeSettings.position_y || 0,
          updated_at: new Date().toISOString()
        })
        .eq('owner_id', user.id);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Ошибка обновления настроек значка:', err);
      return false;
    }
  }

  // Проверить, заполнен ли профиль пользователя
  async function getProfileCompletion() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Получить опубликованный профиль пользователя
      const { data, error } = await supabase
        .from('profile_published')
        .select('username')
        .eq('user_id', user.id)
        .single();

      return !error && data;
    } catch (err) {
      return false;
    }
  }

  // Отметить профиль как завершённый и выдать значок реферреру
  async function markProfileAsCompleted() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Вызвать RPC функцию для отметки профиля и выдачи значка
      const { data, error } = await supabase.rpc('mark_profile_completed', {
        p_user_id: user.id
      });

      if (error) throw error;
      return data || false;
    } catch (err) {
      console.error('Ошибка отметки профиля как завершённого:', err);
      return false;
    }
  }

  // Зарегистрировать нового пользователя по реферальной ссылке
  async function registerViaReferral(referralCode) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Вызвать RPC функцию для регистрации через реферальную ссылку
      const { data, error } = await supabase.rpc('register_referral', {
        p_invited_user_id: user.id,
        p_referral_code: referralCode
      });

      if (error) throw error;
      return data || false;
    } catch (err) {
      console.error('Ошибка регистрации через реферальную ссылку:', err);
      return false;
    }
  }

  // Экспортировать функции в глобальное пространство
  window.IwtxzReferralBackend.getReferralLink = getReferralLink;
  window.IwtxzReferralBackend.createReferralLink = createReferralLink;
  window.IwtxzReferralBackend.getInvitedUsers = getInvitedUsers;
  window.IwtxzReferralBackend.getEarnedBadges = getEarnedBadges;
  window.IwtxzReferralBackend.updateBadgeSettings = updateBadgeSettings;
  window.IwtxzReferralBackend.getProfileCompletion = getProfileCompletion;
  window.IwtxzReferralBackend.markProfileAsCompleted = markProfileAsCompleted;
  window.IwtxzReferralBackend.registerViaReferral = registerViaReferral;

})();
