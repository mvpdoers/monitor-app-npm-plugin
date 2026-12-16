'use strict';

const TIMEOUT_MS = 8000;

function isLocal(url) {
  const host = new URL(url).hostname.toLowerCase();
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host) || host.endsWith('.local') || host.endsWith('.test');
}

/**
 * POST JSON z Authorization: Bearer <token>. Raport zawiera listę paczek, więc idzie tylko przez HTTPS (http tylko
 * dla localhost, *.local i *.test). Przekierowań nie śledzimy (token nie może trafić pod inny adres).
 */
async function send(url, token, report) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, message: 'MVPDOERS_MONITOR_REPORT_URL nie jest poprawnym adresem.' };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { ok: false, message: 'MVPDOERS_MONITOR_REPORT_URL musi być adresem http(s).' };
  }
  if (parsed.protocol === 'http:' && !isLocal(url)) {
    return { ok: false, message: 'Raport zawiera listę paczek, więc wysyłamy go tylko przez HTTPS (http jest dozwolone tylko dla localhost).' };
  }

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'mvpdoers-npm-monitor/1',
      },
      body: JSON.stringify(report),
    });
  } catch {
    return { ok: false, message: 'Nie udało się połączyć z aplikacją Monitor.' };
  }

  const status = response.status;
  if (status >= 200 && status < 300) return { ok: true, message: 'Raport wysłany do Monitora.' };
  if (status === 401) return { ok: false, message: 'Monitor odrzucił token (HTTP 401): sprawdź MVPDOERS_MONITOR_TOKEN.' };
  if (status === 403) return { ok: false, message: 'Monitor nie przyjmuje raportów dla tego projektu (HTTP 403, projekt zarchiwizowany?).' };
  return { ok: false, message: `Monitor odpowiedział błędem HTTP ${status}.` };
}

module.exports = { send };
