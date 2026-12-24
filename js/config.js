/*
 * Cloud accounts, sync and the leaderboard (optional).
 *
 * Leave both values empty and Typimal works fully offline, with no sign-in.
 * To turn accounts on, create a Supabase project and paste its Project URL and
 * publishable (anon) key from Project Settings → API. See docs/CLOUD-SETUP.md.
 *
 * The publishable key is designed to be public: Row Level Security in
 * supabase/schema.sql decides what it can reach. Never put the secret
 * (service_role) key here.
 */
window.TYPIMAL_CONFIG = Object.assign({
  // sign-in providers switched on in Supabase (Authentication → Providers), first is the default.
  // 'github' needs only a GitHub OAuth app; add 'google' here after setting up Google.
  authProviders: ['github'],
  supabaseUrl: 'https://inazqkgxpzixytivgthr.supabase.co',
  supabaseKey: 'sb_publishable_kSaPK7-yq0yx75PehuV7Vg_8rO8DWg5'
}, window.TYPIMAL_CONFIG || {});
