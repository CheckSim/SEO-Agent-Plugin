/**
 * Live Google API credential checks (zero external dependencies) & integrity test suite runner.
 */

const crypto = require('crypto');
const https = require('https');
const path = require('path');
const { spawnSync } = require('child_process');
const { URL } = require('url');
const ui = require('./ui');
const { inspectCredentialsStatus } = require('./credentials-wizard');

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createServiceAccountJwt(creds, scopes) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: creds.client_email,
    scope: scopes.join(' '),
    aud: creds.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  };

  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(creds.private_key);
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

function httpJsonRequest(targetUrl, options = {}, body = null) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(targetUrl);
      const req = https.request({
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
        headers: options.headers || {}
      }, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(data); } catch {}
          resolve({ statusCode: res.statusCode, json, raw: data });
        });
      });

      req.on('error', err => resolve({ statusCode: 0, error: err.message }));
      req.setTimeout(10000, () => {
        req.destroy();
        resolve({ statusCode: 0, error: 'Request timeout' });
      });

      if (body) req.write(body);
      req.end();
    } catch (err) {
      resolve({ statusCode: 0, error: err.message });
    }
  });
}

async function exchangeJwtForToken(creds) {
  const jwt = createServiceAccountJwt(creds, [
    'https://www.googleapis.com/auth/webmasters.readonly',
    'https://www.googleapis.com/auth/analytics.readonly'
  ]);
  const form = `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(jwt)}`;
  const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';
  const res = await httpJsonRequest(tokenUri, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form)
    }
  }, form);

  if (res.statusCode === 200 && res.json && res.json.access_token) {
    return { ok: true, accessToken: res.json.access_token };
  }
  const errDetail = (res.json && (res.json.error_description || res.json.error)) || res.error || `HTTP ${res.statusCode}`;
  return { ok: false, message: errDetail };
}

async function verifyGscAccess(accessToken) {
  const res = await httpJsonRequest('https://www.googleapis.com/webmasters/v3/sites', {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (res.statusCode === 200 && res.json) {
    const sites = Array.isArray(res.json.siteEntry) ? res.json.siteEntry : [];
    return { ok: true, count: sites.length };
  }
  const msg = (res.json && res.json.error && res.json.error.message) || res.error || `HTTP ${res.statusCode}`;
  return { ok: false, message: `${msg} (HTTP ${res.statusCode})` };
}

async function verifyGa4Access(accessToken, propertyId) {
  const body = JSON.stringify({
    dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
    metrics: [{ name: 'sessions' }],
    limit: 1
  });
  const res = await httpJsonRequest(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    }
  }, body);

  if (res.statusCode === 200) {
    return { ok: true };
  }
  const msg = (res.json && res.json.error && res.json.error.message) || res.error || `HTTP ${res.statusCode}`;
  return { ok: false, message: `${msg} (HTTP ${res.statusCode})` };
}

async function verifyPageSpeedApiKey(apiKey) {
  const url = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://example.com&strategy=mobile&category=performance&key=${encodeURIComponent(apiKey)}`;
  const res = await httpJsonRequest(url, { method: 'GET' });
  if (res.statusCode === 200) {
    return { ok: true };
  }
  const msg = (res.json && res.json.error && res.json.error.message) || res.error || `HTTP ${res.statusCode}`;
  return { ok: false, message: `${msg} (HTTP ${res.statusCode})` };
}

async function runLiveCredentialChecks(creds, m) {
  const status = inspectCredentialsStatus(creds);
  ui.info(m.verifyRunningLive);

  if (status.hasServiceAccount) {
    let tokenRes;
    try {
      tokenRes = await exchangeJwtForToken(creds);
    } catch (err) {
      tokenRes = { ok: false, message: err.message };
    }

    if (!tokenRes.ok) {
      ui.error(m.verifyOAuthFail(tokenRes.message));
    } else {
      ui.success(m.verifyOAuthOk);

      const gsc = await verifyGscAccess(tokenRes.accessToken);
      if (gsc.ok) {
        if (gsc.count > 0) ui.success(m.verifyGscOk(gsc.count));
        else ui.warn(m.verifyGscEmpty);
      } else {
        ui.warn(m.verifyGscFail(gsc.message));
      }

      if (status.hasGa4) {
        const ga4 = await verifyGa4Access(tokenRes.accessToken, creds.ga4_property_id);
        if (ga4.ok) ui.success(m.verifyGa4Ok(creds.ga4_property_id));
        else ui.warn(m.verifyGa4Fail(ga4.message));
      }
    }
  } else {
    ui.info(m.verifyNoServiceAccount);
  }

  if (status.hasGoogleApiKey) {
    const psi = await verifyPageSpeedApiKey(creds.google_api_key);
    if (psi.ok) ui.success(m.verifyPsiOk);
    else ui.warn(m.verifyPsiFail(psi.message));
  }
}

function runIntegritySuite(pluginDir) {
  const suitePath = path.resolve(pluginDir, 'test', 'suite.test.js');
  if (!fsExists(suitePath)) return true;

  const res = spawnSync('node', [suitePath], {
    cwd: pluginDir,
    stdio: 'inherit'
  });
  return res.status === 0;
}

function fsExists(p) {
  try {
    return require('fs').existsSync(p);
  } catch {
    return false;
  }
}

async function runVerification({ pluginDir, creds, prompter, m, skipVerify = false }) {
  ui.printSection(m.verifySection);

  if (!skipVerify && prompter) {
    const status = inspectCredentialsStatus(creds || {});
    if (status.hasServiceAccount || status.hasGoogleApiKey) {
      const doLive = await prompter.askYesNo(m.askLiveVerify, true);
      if (doLive) {
        await runLiveCredentialChecks(creds, m);
      }
    }
  }

  console.log('');
  ui.info(m.verifyRunningTests);
  const testsOk = runIntegritySuite(pluginDir);
  if (testsOk) {
    ui.success(m.verifyTestsOk);
  } else {
    ui.error(m.verifyTestsFail);
  }
  return testsOk;
}

module.exports = {
  createServiceAccountJwt,
  runLiveCredentialChecks,
  runIntegritySuite,
  runVerification
};
