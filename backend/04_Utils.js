/**
 * =========================================================
 * 04_Utils.gs
 * Fungsi bantu umum (ID, tanggal, session, hashing).
 * =========================================================
 */

var Utils = (function () {

  function generateId(prefix) {
    return (prefix || '') + Utilities.getUuid().substring(0, 8).toUpperCase();
  }

  function formatDateTime(date) {
    return Utilities.formatDate(new Date(date), CONFIG_TZ_(), 'dd/MM/yyyy HH:mm:ss');
  }

  function formatDateOnly(date) {
    return Utilities.formatDate(new Date(date), CONFIG_TZ_(), 'yyyy-MM-dd');
  }

  function isToday(date) {
    return formatDateOnly(date) === formatDateOnly(new Date());
  }

  function hashPassword(plainText) {
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, plainText);
    return digest.map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    }).join('');
  }

  // ---- Session (CacheService + PropertiesService: tetap aktif sampai user Logout) ----

  function createSession(user) {
    var token = Utilities.getUuid();
    var payload = {
      username: user.Username,
      nama: user.Nama,
      role: user.Role,
      createdAt: Date.now()
    };
    var json = JSON.stringify(payload);
    var key = 'session_' + token;

    CacheService.getScriptCache().put(key, json, CONFIG.SESSION_DURATION_SEC);

    var props = PropertiesService.getScriptProperties();
    props.setProperty(key, json);
    pruneOldSessions_(props, 100);
    return token;
  }

  function pruneOldSessions_(props, maxCount) {
    try {
      var all = props.getProperties();
      var sessions = [];
      for (var key in all) {
        if (key.indexOf('session_') === 0) {
          var ts = 0;
          try { ts = JSON.parse(all[key]).createdAt || 0; } catch (e) {}
          sessions.push({ key: key, ts: ts });
        }
      }
      if (sessions.length <= maxCount) return;
      sessions.sort(function (a, b) { return a.ts - b.ts; });
      var excess = sessions.length - maxCount;
      for (var i = 0; i < excess; i++) {
        props.deleteProperty(sessions[i].key);
      }
    } catch (e) { /* abaikan error cleanup */ }
  }

  function getSession(token) {
    if (!token) return null;
    var key = 'session_' + token;
    var cache = CacheService.getScriptCache();
    var raw = cache.get(key);
    if (!raw) {
      raw = PropertiesService.getScriptProperties().getProperty(key);
      if (raw) {
        cache.put(key, raw, CONFIG.SESSION_DURATION_SEC);
      }
    }
    return raw ? JSON.parse(raw) : null;
  }

  function destroySession(token) {
    if (!token) return;
    var key = 'session_' + token;
    CacheService.getScriptCache().remove(key);
    PropertiesService.getScriptProperties().deleteProperty(key);
  }

  function requireAuth(token) {
    var user = getSession(token);
    if (!user) throw new AppError(MESSAGES.SESSION_INVALID, 'UNAUTHORIZED');
    return user;
  }

  function requireAdmin(token) {
    var user = requireAuth(token);
    if (user.role !== ROLES.ADMIN) throw new AppError(MESSAGES.FORBIDDEN, 'FORBIDDEN');
    return user;
  }

  return {
    generateId: generateId,
    formatDateTime: formatDateTime,
    formatDateOnly: formatDateOnly,
    isToday: isToday,
    hashPassword: hashPassword,
    createSession: createSession,
    getSession: getSession,
    destroySession: destroySession,
    requireAuth: requireAuth,
    requireAdmin: requireAdmin
  };
})();

function CONFIG_TZ_() {
  return Session.getScriptTimeZone() || 'Asia/Jakarta';
}
