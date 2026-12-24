/*
 * Cloud: sign-in (GitHub or Google), progress sync and the leaderboard, on Supabase.
 *
 * A small client written against Supabase's Auth and REST APIs, so the site
 * still has no runtime dependencies. Sign-in uses the OAuth PKCE flow:
 *   1. signIn() stores a random verifier and sends the browser to the provider via Supabase
 *   2. Supabase redirects back with ?code=…
 *   3. handleRedirect() swaps the code and verifier for a session
 * Sessions refresh themselves before they expire.
 *
 * Everything here is inert unless js/config.js has a project URL and key.
 */
(() => {
  'use strict';
  const TF = window.TF;
  const cfg = window.TYPIMAL_CONFIG || {};
  const BASE = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  const KEY = String(cfg.supabaseKey || '');
  const SESSION_KEY = 'tf-auth', PKCE_KEY = 'tf-pkce', RETURN_KEY = 'tf-auth-return', SYNC_KEY = 'tf-sync';

  const PROVIDERS = { github: 'GitHub', google: 'Google' };
  const C = TF.cloud = {
    enabled: !!(BASE && KEY),
    providers: (Array.isArray(cfg.authProviders) && cfg.authProviders.length ? cfg.authProviders : ['github']).filter(p => PROVIDERS[p]),
    providerName: p => PROVIDERS[p] || p,
    user: null,       // { id, email, name, avatar }
    profile: null,    // { username, display_name, avatar_url, is_public }
    status: 'idle'    // idle | syncing | synced | offline | error
  };

  /* ---------- PKCE helpers ---------- */
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  C.randomVerifier = () => { const a = new Uint8Array(48); crypto.getRandomValues(a); return b64url(a); };
  C.challengeFor = async verifier => b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));

  /* ---------- session storage ---------- */
  const getSession = () => TF.store.get(SESSION_KEY, null);
  const setSession = s => { if (s) TF.store.set(SESSION_KEY, s); else TF.store.del(SESSION_KEY); };
  function fromToken(t, previousUser) {
    const u = t.user || null;
    const meta = (u && u.user_metadata) || {};
    return {
      access_token: t.access_token,
      refresh_token: t.refresh_token,
      expires_at: t.expires_at || Math.floor(Date.now() / 1000) + (t.expires_in || 3600),
      user: u ? { id: u.id, email: u.email || '', name: meta.full_name || meta.name || meta.user_name || '', avatar: meta.avatar_url || meta.picture || '' } : previousUser || null
    };
  }

  async function errorText(res) {
    try {
      const j = await res.json();
      return j.message || j.msg || j.error_description || j.error || res.statusText;
    } catch (e) { return res.statusText || `HTTP ${res.status}`; }
  }

  const authFetch = (path, opts = {}) => fetch(`${BASE}/auth/v1${path}`, {
    ...opts, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(opts.headers || {}) }
  });

  let refreshing = null;
  async function validSession() {
    const s = getSession();
    if (!s) return null;
    if (s.expires_at - 60 > Date.now() / 1000) return s;
    if (!refreshing) {
      refreshing = (async () => {
        const res = await authFetch('/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) });
        if (res.status === 400 || res.status === 401) { signedOut(); return null; }
        if (!res.ok) throw new Error('offline');
        const next = fromToken(await res.json(), s.user);
        setSession(next);
        return next;
      })().finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  function signedOut() {
    setSession(null);
    C.user = null;
    C.profile = null;
    TF.emit('cloud:auth', null);
  }

  /* ---------- REST ---------- */
  async function rest(path, { method = 'GET', body, headers = {}, auth = true } = {}) {
    const h = { apikey: KEY, 'Content-Type': 'application/json', ...headers };
    if (auth) { const s = await validSession(); if (s) h.Authorization = `Bearer ${s.access_token}`; }
    const res = await fetch(`${BASE}/rest/v1${path}`, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
    if (!res.ok) {
      const msg = await errorText(res);
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  const rpc = (fn, args = {}) => rest(`/rpc/${fn}`, { method: 'POST', body: args });

  /* ---------- sign in / out ---------- */
  C.signIn = async (provider = C.providers[0]) => {
    if (!C.enabled || !PROVIDERS[provider]) return;
    const verifier = C.randomVerifier();
    TF.store.set(PKCE_KEY, verifier);
    TF.store.set(RETURN_KEY, location.hash && !location.hash.startsWith('#sprint=') && !location.hash.startsWith('#challenge=') ? location.hash : '#sprint');
    // always return to the clean site address, which is what the Supabase allow list holds
    const redirect = location.origin + location.pathname.replace(/index\.html$/, '');
    const challenge = await C.challengeFor(verifier);
    location.assign(`${BASE}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirect)}&code_challenge=${challenge}&code_challenge_method=s256`);
  };

  /** Finish a sign-in after the provider sends the browser back. Returns true if a sign-in was completed. */
  C.handleRedirect = async () => {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const code = q.get('code');
    const err = q.get('error_description') || q.get('error') || h.get('error_description');
    if (!code && !err) return false;
    const back = TF.store.get(RETURN_KEY, '#sprint');
    TF.store.del(RETURN_KEY);
    history.replaceState(null, '', location.pathname + back);
    if (err) throw new Error(err.replace(/\+/g, ' '));
    const verifier = TF.store.get(PKCE_KEY, null);
    TF.store.del(PKCE_KEY);
    if (!verifier) throw new Error('That sign-in link expired. Please try again.');
    const res = await authFetch('/token?grant_type=pkce', { method: 'POST', body: JSON.stringify({ auth_code: code, code_verifier: verifier }) });
    if (!res.ok) throw new Error(await errorText(res));
    setSession(fromToken(await res.json()));
    return true;
  };

  C.signOut = async () => {
    const s = getSession();
    if (s) { try { await authFetch('/logout', { method: 'POST', headers: { Authorization: `Bearer ${s.access_token}` } }); } catch (e) { /* offline is fine */ } }
    TF.store.del(SYNC_KEY);
    signedOut();
  };

  C.deleteAccount = async () => {
    await rpc('delete_my_account');
    TF.store.del(SYNC_KEY);
    signedOut();
  };

  /* ---------- profile ---------- */
  C.loadProfile = async () => {
    if (!C.user) return null;
    const rows = await rest(`/profiles?id=eq.${C.user.id}&select=username,display_name,avatar_url,is_public`);
    C.profile = rows && rows[0] ? rows[0] : null;
    TF.emit('cloud:profile', C.profile);
    return C.profile;
  };

  C.updateProfile = async changes => {
    try {
      const rows = await rest(`/profiles?id=eq.${C.user.id}`, { method: 'PATCH', body: changes, headers: { Prefer: 'return=representation' } });
      C.profile = rows && rows[0] ? rows[0] : C.profile;
      TF.emit('cloud:profile', C.profile);
      return C.profile;
    } catch (e) {
      if (/duplicate|unique/i.test(e.message)) throw new Error('That username is taken.');
      if (/check/i.test(e.message)) throw new Error('Use 3 to 20 lowercase letters, numbers or underscores.');
      throw e;
    }
  };

  /* ---------- sync ---------- */
  function setStatus(s, detail) { C.status = s; C.statusDetail = detail || ''; TF.emit('cloud:status', s); }

  let syncing = null, syncTimer = 0;
  C.sync = async () => {
    if (!C.user) return;
    if (syncing) return syncing;
    syncing = (async () => {
      setStatus('syncing');
      try {
        const rows = await rest(`/progress?user_id=eq.${C.user.id}&select=data,updated_at`);
        const remote = rows && rows[0] ? rows[0].data : null;
        const local = TF.storage.exportAll();
        const merged = remote ? TF.storage.merge(local, remote) : local;
        if (remote) TF.storage.applySync(merged);
        await rest('/progress?on_conflict=user_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: { user_id: C.user.id, data: merged, schema: TF.storage.SCHEMA, updated_at: new Date().toISOString() }
        });
        TF.store.set(SYNC_KEY, { at: Date.now(), user: C.user.id });
        setStatus('synced');
        TF.emit('cloud:synced', !!remote);
      } catch (e) {
        setStatus(e.status ? 'error' : 'offline', e.message);
      } finally {
        syncing = null;
      }
    })();
    return syncing;
  };
  /** Sync a few seconds after the last change, so a burst of sessions makes one request. */
  C.scheduleSync = () => {
    if (!C.user) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(C.sync, 2500);
  };
  C.lastSync = () => { const s = TF.store.get(SYNC_KEY, null); return s && C.user && s.user === C.user.id ? s.at : null; };

  /* ---------- leaderboard ---------- */
  C.leaderboard = (period = 'week') => rpc('get_leaderboard', { p_period: period, p_limit: 50 });
  C.myRank = async (period = 'week') => {
    if (!C.user) return null;
    const rows = await rpc('my_rank', { p_period: period });
    return rows && rows[0] ? rows[0] : null;
  };
  C.submitSprint = r => rpc('submit_sprint', {
    p_wpm: r.wpm, p_cpm: r.cpm, p_accuracy: Math.round(r.acc * 10) / 10,
    p_creature: r.creature, p_seed: r.spec && r.spec.seed != null ? r.spec.seed : null, p_keystrokes: r.keys
  });

  /* ---------- start-up ---------- */
  C.init = async () => {
    if (!C.enabled) return;
    let justSignedIn = false;
    try { justSignedIn = await C.handleRedirect(); }
    catch (e) { TF.emit('cloud:error', e.message); }
    const s = getSession();
    if (!s) { TF.emit('cloud:auth', null); return; }
    C.user = s.user;
    TF.emit('cloud:auth', C.user);
    try { await C.loadProfile(); } catch (e) { if (e.status === 401) { signedOut(); return; } }
    if (justSignedIn) TF.emit('cloud:signedin', C.user);
    C.sync();
  };
})();
