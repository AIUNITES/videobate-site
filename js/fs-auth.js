/**
 * FallacySpotter sign-in with an emailed one-time code (Supabase). There are no passwords.
 * Needs the supabase-js library and js/supabase-config.js loaded first.
 * After sign-in it writes the same localStorage records the quiz, profile and leaderboard pages already read.
 */
const FSAuth = {
  USERS: 'fallacySpotter_users',
  CURRENT: 'fallacySpotter_currentUser',
  UNSENT: 'fallacySpotter_unsent',
  client: null,

  init() {
    const c = window.FS_SUPABASE || {};
    if (!c.url || !c.publishableKey || !window.supabase) return false;
    this.client = this.client || window.supabase.createClient(c.url, c.publishableKey);
    return true;
  },

  async sendCode(email) {
    const { error } = await this.client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
  },

  async verifyCode(email, token) {
    const { data, error } = await this.client.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
    return data.session;
  },

  async google() {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: location.origin + location.pathname }
    });
    if (error) throw error;
  },

  async session() {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw error; // e.g. offline: not the same as signed out
    return data.session;
  },

  async loadPlayer(uid) {
    const { data, error } = await this.client.from('fs_players').select('*').eq('id', uid).maybeSingle();
    if (error) throw error;
    return data;
  },

  // First sign-in: pick a username. Scores already in this browser under the same (now verified) email come along.
  async createPlayer(username, email) {
    const old = this.oldRecord(email);
    const row = { username, ...(old ? this.toRow(old.stats) : {}) };
    const { data, error } = await this.client.from('fs_players').insert(row).select().single();
    if (error) throw this.nameError(error);
    if (old) this.moveOldRecord(old, data.id);
    return data;
  },

  // Call after a game with the updated stats. Returns true once they are saved online.
  // If that fails they stay in this browser and refresh() sends them next time.
  async saveStats(stats) {
    try {
      if (!this.init()) return false;
      const s = await this.session();
      if (!s) return false;
      localStorage.setItem(this.UNSENT, s.user.id);
      const { error } = await this.client.from('fs_players').update(this.toRow(stats)).eq('id', s.user.id);
      if (error) throw error;
      localStorage.removeItem(this.UNSENT);
      return true;
    } catch (err) {
      console.warn('[FSAuth] score not saved online', err);
      return false;
    }
  },

  // Run when a page opens. Returns the up-to-date player, null if signed out, or undefined if it could not check.
  async refresh() {
    try {
      if (!this.init()) return undefined;
      const s = await this.session();
      if (!s) { localStorage.removeItem(this.CURRENT); return null; }
      if (localStorage.getItem(this.UNSENT) === s.user.id) {
        const mine = this.users().find(u => u.id === s.user.id);
        if (mine && !(await this.saveStats(mine.stats))) return undefined;
      }
      const player = await this.loadPlayer(s.user.id);
      if (!player) { localStorage.removeItem(this.CURRENT); return null; }
      return this.remember(player, s.user);
    } catch (err) {
      console.warn('[FSAuth] refresh', err);
      return undefined;
    }
  },

  async rename(username) {
    const s = this.init() && await this.session();
    if (!s) throw new Error('Please sign in again.');
    const { data, error } = await this.client.from('fs_players').update({ username }).eq('id', s.user.id).select().single();
    if (error) throw this.nameError(error);
    return this.remember(data, s.user);
  },

  // News emails: off unless the player ticks the box. Kept with the private sign-in record, never in fs_players.
  async wantsNews() {
    const s = this.init() && await this.session();
    return !!(s && s.user.user_metadata && s.user.user_metadata.news_opt_in === true);
  },

  async setNews(on) {
    const { error } = await this.client.auth.updateUser({ data: { news_opt_in: !!on, news_opt_in_at: new Date().toISOString(), news_opt_in_site: 'FallacySpotter' } });
    if (error) throw error;
  },

  async deletePlayer() {
    const s = this.init() && await this.session();
    if (!s) throw new Error('Please sign in again.');
    const { error } = await this.client.from('fs_players').delete().eq('id', s.user.id);
    if (error) throw error;
    await this.signOut();
  },

  nameError(error) {
    return error.code === '23505' && /username/.test(error.message) ? new Error('That username is taken. Try another one.') : error;
  },

  async leaderboard(limit = 100) {
    const { data, error } = await this.client.from('fs_players').select('*').order('total_score', { ascending: false }).limit(limit);
    if (error) throw error;
    return data.map(r => this.toLocal(r, ''));
  },

  async signOut() {
    localStorage.removeItem(this.CURRENT);
    if (this.init()) await this.client.auth.signOut({ scope: 'local' });
  },

  // ---- record shapes ----
  toRow(s) {
    const n = v => Math.max(0, Math.floor(Number(v) || 0));
    s = s || {};
    return {
      total_score: n(s.totalScore), games_played: n(s.gamesPlayed), correct_answers: n(s.correctAnswers),
      wrong_answers: n(s.wrongAnswers), best_streak: n(s.bestStreak),
      badges: (Array.isArray(s.badges) ? s.badges : []).map(String).slice(0, 40)
    };
  },

  toLocal(r, email) {
    return {
      id: r.id, firstName: r.username, lastName: ' ', username: r.username, email, role: 'user', createdAt: r.created_at,
      stats: {
        totalScore: r.total_score, gamesPlayed: r.games_played, correctAnswers: r.correct_answers,
        wrongAnswers: r.wrong_answers, bestStreak: r.best_streak, badges: r.badges || []
      }
    };
  },

  // ---- this browser ----
  users() {
    try { const u = JSON.parse(localStorage.getItem(this.USERS) || '[]'); return Array.isArray(u) ? u : []; } catch (e) { return []; }
  },

  oldRecord(email) {
    const e = email.toLowerCase();
    return this.users().find(u => typeof u.id !== 'string' && (u.email || '').toLowerCase() === e);
  },

  moveOldRecord(old, uid) {
    for (const k of ['games', 'prefs']) {
      const v = localStorage.getItem(`fallacySpotter_${k}_${old.id}`);
      if (v !== null) {
        localStorage.setItem(`fallacySpotter_${k}_${uid}`, v);
        localStorage.removeItem(`fallacySpotter_${k}_${old.id}`);
      }
    }
    localStorage.setItem(this.USERS, JSON.stringify(this.users().filter(u => u.id !== old.id)));
  },

  remember(player, user) {
    const me = this.toLocal(player, user.email || '');
    // app_metadata can only be set from the Supabase dashboard, never by the player
    if (user.app_metadata && user.app_metadata.role === 'admin') me.role = 'admin';
    // also drops any password or hash an older version of the site left behind
    const rest = this.users().filter(u => u.id !== me.id).map(({ password, passwordHash, ...u }) => u);
    localStorage.setItem(this.USERS, JSON.stringify([...rest, me]));
    localStorage.setItem(this.CURRENT, JSON.stringify(me));
    return me;
  },

  // ---- plain-English errors ----
  explain(err) {
    const code = err && err.code, msg = (err && err.message) || '';
    if (code === 'over_email_send_rate_limit' || err?.status === 429) return 'Too many codes were requested. Wait a minute, then try again.';
    if (code === 'otp_expired' || /expired|invalid/i.test(msg)) return 'That code is wrong or has expired. Check it, or send a new one.';
    if (/fetch|network/i.test(msg)) return 'Could not reach the sign-in service. Check your connection and try again.';
    return msg || 'Something went wrong. Please try again.';
  }
};
window.FSAuth = FSAuth;
