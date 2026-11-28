/**
 * Guided interactive credentials wizard for credentials.json
 * (Google Service Account, GA4 Property ID, PageSpeed API Key, IndexNow, Serper, Perplexity)
 */

const fs = require('fs');
const path = require('path');
const { generateKey } = require('../server/tools/indexnow');
const ui = require('./ui');

const PLACEHOLDER_MARKERS = new Set([
  'your-gcp-project-id',
  'your-private-key-id',
  'YOUR_GA4_PROPERTY_ID',
  'YOUR_GOOGLE_CLOUD_API_KEY',
  'OPTIONAL_INDEXNOW_KEY',
  'OPTIONAL_SERPER_DEV_KEY',
  'OPTIONAL_PERPLEXITY_API_KEY'
]);

function isPlaceholder(val) {
  if (!val || typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (PLACEHOLDER_MARKERS.has(trimmed)) return true;
  if (trimmed.includes('YOUR_PRIVATE_KEY_HERE')) return true;
  if (trimmed.includes('your-gcp-project-id')) return true;
  return false;
}

function validateServiceAccountJson(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, reason: 'JSON must be an object' };
  }
  if (obj.type !== 'service_account') {
    return { valid: false, reason: 'Missing or invalid "type" (expected "service_account")' };
  }
  if (isPlaceholder(obj.project_id)) {
    return { valid: false, reason: 'Missing valid "project_id"' };
  }
  if (isPlaceholder(obj.client_email) || !String(obj.client_email).includes('@')) {
    return { valid: false, reason: 'Missing valid "client_email"' };
  }
  if (
    isPlaceholder(obj.private_key) ||
    !String(obj.private_key).includes('BEGIN PRIVATE KEY') ||
    !String(obj.private_key).includes('END PRIVATE KEY')
  ) {
    return { valid: false, reason: 'Missing valid PEM "private_key"' };
  }
  return { valid: true };
}

function validateGa4PropertyId(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return { valid: true, empty: true, value: '' };
  if (/^G-[A-Z0-9]+$/i.test(trimmed)) {
    return { valid: false, reason: 'measurementId' };
  }
  if (!/^\d{5,15}$/.test(trimmed)) {
    return { valid: false, reason: 'format' };
  }
  return { valid: true, empty: false, value: trimmed };
}

function inspectCredentialsStatus(creds) {
  const sa = validateServiceAccountJson(creds);
  return {
    hasServiceAccount: sa.valid,
    clientEmail: sa.valid ? creds.client_email : null,
    projectId: sa.valid ? creds.project_id : null,
    hasGa4: !isPlaceholder(creds.ga4_property_id),
    hasGoogleApiKey: !isPlaceholder(creds.google_api_key),
    hasIndexNow: !isPlaceholder(creds.indexnow_key),
    hasSerper: !isPlaceholder(creds.serper_api_key),
    hasPerplexity: !isPlaceholder(creds.perplexity_api_key)
  };
}

function loadTemplate(pluginDir) {
  const examplePath = path.resolve(pluginDir, 'credentials.example.json');
  if (fs.existsSync(examplePath)) {
    try {
      return JSON.parse(fs.readFileSync(examplePath, 'utf8'));
    } catch {
      // Fallback below
    }
  }
  return {
    type: 'service_account',
    project_id: 'your-gcp-project-id',
    private_key_id: 'your-private-key-id',
    private_key: '-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n',
    client_email: 'mcp-agent@your-gcp-project-id.iam.gserviceaccount.com',
    client_id: '123456789012345678901',
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
    auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
    client_x509_cert_url: 'https://www.googleapis.com/robot/v1/metadata/x509/mcp-agent%40your-gcp-project-id.iam.gserviceaccount.com',
    universe_domain: 'googleapis.com',
    ga4_property_id: 'YOUR_GA4_PROPERTY_ID',
    google_api_key: 'YOUR_GOOGLE_CLOUD_API_KEY',
    indexnow_key: 'OPTIONAL_INDEXNOW_KEY',
    serper_api_key: 'OPTIONAL_SERPER_DEV_KEY',
    perplexity_api_key: 'OPTIONAL_PERPLEXITY_API_KEY'
  };
}

function writeCredentialsSecure(credPath, credsObj) {
  fs.writeFileSync(credPath, JSON.stringify(credsObj, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600
  });
  try {
    fs.chmodSync(credPath, 0o600);
  } catch {
    // Ignore on filesystems without POSIX permissions
  }
}

function mergeServiceAccountFields(baseCreds, saJson) {
  return {
    ...baseCreds,
    type: saJson.type,
    project_id: saJson.project_id,
    private_key_id: saJson.private_key_id || baseCreds.private_key_id,
    private_key: saJson.private_key,
    client_email: saJson.client_email,
    client_id: saJson.client_id || baseCreds.client_id,
    auth_uri: saJson.auth_uri || 'https://accounts.google.com/o/oauth2/auth',
    token_uri: saJson.token_uri || 'https://oauth2.googleapis.com/token',
    auth_provider_x509_cert_url: saJson.auth_provider_x509_cert_url || 'https://www.googleapis.com/oauth2/v1/certs',
    client_x509_cert_url: saJson.client_x509_cert_url || baseCreds.client_x509_cert_url,
    universe_domain: saJson.universe_domain || 'googleapis.com'
  };
}

async function promptServiceAccount(prompter, m, currentCreds) {
  ui.printSection(m.step1Title);
  for (const line of m.step1Guide) {
    console.log(line);
  }
  console.log('');

  while (true) {
    const mode = await prompter.askChoice(m.step1Choice, [
      { value: 'file', label: m.step1OptFile },
      { value: 'paste', label: m.step1OptPaste },
      { value: 'skip', label: m.step1OptSkip }
    ], 0);

    if (mode === 'skip') {
      return currentCreds;
    }

    let rawJson = '';
    if (mode === 'file') {
      const rawPath = await prompter.ask(m.step1AskPath);
      if (!rawPath) continue;
      const cleaned = ui.cleanDraggedPath(rawPath);
      const resolved = path.resolve(cleaned);
      if (!fs.existsSync(resolved)) {
        ui.error(m.step1FileNotFound(resolved));
        continue;
      }
      rawJson = fs.readFileSync(resolved, 'utf8');
    } else if (mode === 'paste') {
      rawJson = await prompter.askMultilineJson(m.step1PasteLabel, m.step1PasteEnd);
      if (!rawJson) continue;
    }

    try {
      const parsed = JSON.parse(rawJson);
      const check = validateServiceAccountJson(parsed);
      if (!check.valid) {
        ui.error(m.step1InvalidJson(check.reason));
        continue;
      }
      ui.success(m.step1Success(parsed.client_email, parsed.project_id));
      console.log('');
      for (const line of m.step1PermissionsReminder(parsed.client_email)) {
        console.log(`${ui.c.yellow}${line}${ui.c.reset}`);
      }
      console.log('');
      await prompter.ask(m.pressEnterContinue);
      return mergeServiceAccountFields(currentCreds, parsed);
    } catch (err) {
      ui.error(m.step1InvalidJson(err.message));
    }
  }
}

async function runCredentialsWizard({ pluginDir, prompter, m, skipInteractive = false, reconfigure = false }) {
  const credPath = path.resolve(pluginDir, 'credentials.json');
  const template = loadTemplate(pluginDir);

  if (skipInteractive) {
    if (!fs.existsSync(credPath)) {
      writeCredentialsSecure(credPath, template);
      ui.info(m.credsSkipFlag);
    }
    const existing = JSON.parse(fs.readFileSync(credPath, 'utf8'));
    return { credPath, creds: existing, status: inspectCredentialsStatus(existing) };
  }

  ui.printSection(m.credsSection);

  let currentCreds = { ...template };
  let mode = 'fresh';

  if (fs.existsSync(credPath)) {
    try {
      const parsedExisting = JSON.parse(fs.readFileSync(credPath, 'utf8'));
      currentCreds = { ...template, ...parsedExisting };
      const st = inspectCredentialsStatus(currentCreds);
      const anyConfigured = st.hasServiceAccount || st.hasGa4 || st.hasGoogleApiKey || st.hasIndexNow || st.hasSerper || st.hasPerplexity;

      if (anyConfigured) {
        ui.info(m.credsExistingFound);
        console.log(`  • Service Account: ${st.hasServiceAccount ? `${ui.c.green}✓${ui.c.reset} (${st.clientEmail})` : `${ui.c.yellow}✗${ui.c.reset}`}`);
        console.log(`  • GA4 Property ID: ${st.hasGa4 ? `${ui.c.green}✓${ui.c.reset} (${currentCreds.ga4_property_id})` : `${ui.c.yellow}✗${ui.c.reset}`}`);
        console.log(`  • PageSpeed API Key: ${st.hasGoogleApiKey ? `${ui.c.green}✓${ui.c.reset} (${ui.maskSecret(currentCreds.google_api_key)})` : `${ui.c.yellow}✗${ui.c.reset}`}`);
        console.log(`  • IndexNow Key: ${st.hasIndexNow ? `${ui.c.green}✓${ui.c.reset} (${ui.maskSecret(currentCreds.indexnow_key)})` : `${ui.c.dim}-${ui.c.reset}`}`);
        console.log(`  • Serper Key: ${st.hasSerper ? `${ui.c.green}✓${ui.c.reset} (${ui.maskSecret(currentCreds.serper_api_key)})` : `${ui.c.dim}-${ui.c.reset}`}`);
        console.log(`  • Perplexity Key: ${st.hasPerplexity ? `${ui.c.green}✓${ui.c.reset} (${ui.maskSecret(currentCreds.perplexity_api_key)})` : `${ui.c.dim}-${ui.c.reset}`}`);
        console.log('');

        mode = await prompter.askChoice(m.credsExistingChoice, [
          { value: 'update', label: m.credsUpdate },
          { value: 'keep', label: m.credsKeep },
          { value: 'reset', label: m.credsReset }
        ], reconfigure ? 0 : 1);

        if (mode === 'keep') {
          return { credPath, creds: currentCreds, status: st };
        }
        if (mode === 'reset') {
          currentCreds = { ...template };
        }
      }
    } catch {
      currentCreds = { ...template };
    }
  }

  const stNow = inspectCredentialsStatus(currentCreds);

  // Step 1: Service Account
  if (mode !== 'update' || !stNow.hasServiceAccount) {
    currentCreds = await promptServiceAccount(prompter, m, currentCreds);
  }

  // Step 2: GA4 Property ID & PageSpeed API Key
  const needGa4 = mode !== 'update' || !stNow.hasGa4;
  const needPsi = mode !== 'update' || !stNow.hasGoogleApiKey;
  if (needGa4 || needPsi) {
    ui.printSection(m.step2Title);
  }

  if (needGa4) {
    for (const line of m.step2Ga4Guide) console.log(line);
    while (true) {
      const rawGa4 = await prompter.ask(m.step2AskGa4);
      const check = validateGa4PropertyId(rawGa4);
      if (check.empty) break;
      if (!check.valid) {
        ui.warn(check.reason === 'measurementId' ? m.step2Ga4MeasurementError : m.step2Ga4Invalid);
        continue;
      }
      currentCreds.ga4_property_id = check.value;
      break;
    }
    console.log('');
  }

  if (needPsi) {
    for (const line of m.step2PsiGuide) console.log(line);
    const rawPsi = await prompter.ask(m.step2AskPsi);
    if (rawPsi) {
      if (!rawPsi.startsWith('AIza')) {
        ui.warn(m.step2PsiWarnFormat);
      }
      currentCreds.google_api_key = rawPsi.trim();
    }
  }

  // Step 3: Optional Keys
  const needIndexNow = mode !== 'update' || !stNow.hasIndexNow;
  const needSerper = mode !== 'update' || !stNow.hasSerper;
  const needPerplexity = mode !== 'update' || !stNow.hasPerplexity;

  if (needIndexNow || needSerper || needPerplexity) {
    ui.printSection(m.step3Title);
  }

  if (needIndexNow) {
    const genIndexNow = await prompter.askYesNo(m.step3IndexNowAsk, true);
    if (genIndexNow) {
      const keyRes = generateKey('example.com');
      currentCreds.indexnow_key = keyRes.key;
      ui.success(m.step3IndexNowGenerated(keyRes.key, keyRes.fileName));
    }
  }

  if (needSerper) {
    const serper = await prompter.ask(m.step3AskSerper);
    if (serper) currentCreds.serper_api_key = serper.trim();
  }

  if (needPerplexity) {
    const pplx = await prompter.ask(m.step3AskPerplexity);
    if (pplx) currentCreds.perplexity_api_key = pplx.trim();
  }

  writeCredentialsSecure(credPath, currentCreds);
  ui.success(m.credsSaved(credPath));

  return {
    credPath,
    creds: currentCreds,
    status: inspectCredentialsStatus(currentCreds)
  };
}

module.exports = {
  isPlaceholder,
  validateServiceAccountJson,
  validateGa4PropertyId,
  inspectCredentialsStatus,
  writeCredentialsSecure,
  runCredentialsWizard
};
