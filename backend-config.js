// Public project configuration. Use a publishable/anon key, never a secret/service_role key.
// Account passwords, owner claim codes and service keys do not belong in this file.
window.IWTXZ_BACKEND_CONFIG = Object.freeze({
  provider: "postgres",
  url: "https://iwtxz.su",
  publishableKey: "public-site",
  accountEmailDomain: "accounts.iwtxz.ru",
  authSiteUrl: "https://iwtxz.su",
  usernameAuthUrl: "https://iwtxz.su/api/iw/email-ready",
  bucket: "profile-assets",
  musicApiUrl: "https://api.iwtxz.su",
  discordLiveUrl: "https://api.iwtxz.su",
  discordGuildId: "1557152366208229486",
  discordInviteUrl: "https://discord.gg/cbtEaVcZHC"
});
