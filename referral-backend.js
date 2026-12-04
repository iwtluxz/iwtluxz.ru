(() => {
  "use strict";

  window.IwtxzReferralBackend = window.IwtxzReferralBackend || {};

  async function getReferralLink() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from('referral_links')
        .select('code')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return await createReferralLink();
        }
        throw error;
      }

      return `${window.location.origin}/?ref=${data.code}`;
    } catch (err) {
      console.error('Error getting referral link:', err);
      return null;
    }
  }

  async function createReferralLink() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase.rpc('create_referral_link');
      if (error) throw error;

      if (data) {
        return `${window.location.origin}/?ref=${data.code}`;
      }
    } catch (err) {
      console.error('Error creating referral link:', err);
      return null;
    }
  }

  async function getInvitedUsers() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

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
      console.error('Error getting invited users:', err);
      return [];
    }
  }

  async function getEarnedBadges() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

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
      console.error('Error getting earned badges:', err);
      return [];
    }
  }

  async function updateBadgeSettings(badgeSettings) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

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
      console.error('Error updating badge settings:', err);
      return false;
    }
  }

  async function getProfileCompletion() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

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

  async function markProfileAsCompleted() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc('mark_profile_completed', {
        p_user_id: user.id
      });

      if (error) throw error;
      return data || false;
    } catch (err) {
      console.error('Error marking profile as completed:', err);
      return false;
    }
  }

  async function registerViaReferral(referralCode) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc('register_referral', {
        p_invited_user_id: user.id,
        p_referral_code: referralCode
      });

      if (error) throw error;
      return data || false;
    } catch (err) {
      console.error('Error registering via referral:', err);
      return false;
    }
  }

  window.IwtxzReferralBackend.getReferralLink = getReferralLink;
  window.IwtxzReferralBackend.createReferralLink = createReferralLink;
  window.IwtxzReferralBackend.getInvitedUsers = getInvitedUsers;
  window.IwtxzReferralBackend.getEarnedBadges = getEarnedBadges;
  window.IwtxzReferralBackend.updateBadgeSettings = updateBadgeSettings;
  window.IwtxzReferralBackend.getProfileCompletion = getProfileCompletion;
  window.IwtxzReferralBackend.markProfileAsCompleted = markProfileAsCompleted;
  window.IwtxzReferralBackend.registerViaReferral = registerViaReferral;

})();
