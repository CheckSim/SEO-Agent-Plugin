/**
 * Bilingual dictionary (Italian / English) for the interactive installer & credential wizard.
 */

const MESSAGES = {
  it: {
    bannerTitle: '🚀 SEO & Growth Specialist — Installer & Setup Wizard',
    bannerSubtitle: 'Installazione multi-ambiente e configurazione guidata credenziali',
    reconfigureSubtitle: 'Riconfigurazione credenziali e verifica plugin',

    // Language
    chooseLang: 'Seleziona la lingua / Select language',

    // Environment detection
    detectingEnvs: 'Rilevamento automatico degli ambienti di sviluppo AI installati...',
    detectedLabel: 'rilevato',
    noEnvsDetected: 'Nessun ambiente AI rilevato automaticamente su questa macchina. Puoi comunque selezionarne uno manualmente:',
    chooseEnvsQuestion: 'Per quali ambienti vuoi installare/configurare il plugin?',
    multiSelectHint: 'Puoi inserire più numeri separati da virgola (es. 1,2) oppure "all" per tutti.',
    showAllEnvsOption: 'Mostra anche ambienti non rilevati automaticamente',
    chooseEnvsAllQuestion: 'Seleziona gli ambienti da configurare (lista completa):',

    // Scope & target
    chooseScope: 'Dove vuoi installare il plugin?',
    scopeProject: 'Solo in questo progetto',
    scopeProjectDesc: (dir) => `Installa in ${dir} (consigliato per progetti specifici/team)`,
    scopeGlobal: 'Globalmente (tutti i progetti)',
    scopeGlobalDesc: (dir) => `Installa nella home utente (${dir})`,
    scopeInPlace: 'Configura in questa repository (modalità sviluppo/locale)',
    scopeInPlaceDesc: (dir) => `Usa direttamente ${dir}`,
    scopeCustom: 'Percorso personalizzato',
    askCustomDir: 'Inserisci il percorso della cartella di progetto o destinazione',
    invalidDir: 'Percorso non valido. Riprova.',

    // File copy & deps
    installingCore: 'Installazione dei file core del plugin...',
    coreInstalled: (dir) => `File core pronti in: ${dir}`,
    installingDeps: 'Installazione dipendenze MCP (npm install --omit=dev)...',
    depsInstalled: 'Dipendenze MCP installate localmente.',
    depsWarning: 'Impossibile completare npm install (runner.js userà il fallback npx automatico).',
    depsSkipped: 'Installazione dipendenze saltata (--skip-install).',
    configuringAdapters: 'Configurazione integrazioni per gli ambienti selezionati...',
    adapterConfigured: (envName, details) => `${envName}: configurato (${details})`,
    gitignorePrompt: 'Il file credentials.json potrebbe non essere ignorato da .gitignore in questo progetto. Aggiungerlo automaticamente?',
    gitignoreUpdated: 'Aggiunta regola di sicurezza per credentials.json in .gitignore.',

    // Credentials Wizard
    credsSection: 'Configurazione Guidata Credenziali',
    credsExistingFound: 'Trovato un file credentials.json già configurato:',
    credsExistingChoice: 'Come vuoi procedere con credentials.json?',
    credsKeep: 'Mantieni le credenziali esistenti (nessuna modifica)',
    credsUpdate: 'Aggiorna solo i campi mancanti o da modificare',
    credsReset: 'Riconfigura tutte le credenziali da zero',
    credsSkipFlag: 'Creato credentials.json da template (--skip-credentials).',
    credsSaved: (p) => `Credenziali salvate in ${p} (permessi sicuri 600).`,

    // Step 1: GCP Service Account
    step1Title: 'Passo 1/3: Google Cloud & Service Account JSON (GSC + GA4)',
    step1Guide: [
      'Per accedere ai dati reali di Search Console e Analytics 4 serve un Service Account:',
      '  1. Apri Google Cloud Console: https://console.cloud.google.com/',
      '  2. Crea o seleziona un progetto, poi vai su "API e servizi > Libreria" e abilita:',
      '     • Google Search Console API',
      '     • Google Analytics Data API',
      '     • PageSpeed Insights API',
      '  3. Vai su "IAM e amministrazione > Account di servizio" > "+ Crea account di servizio"',
      '  4. Apri l\'account creato > scheda "Chiavi" > "Aggiungi chiave > Crea nuova chiave > JSON"'
    ],
    step1Choice: 'Come vuoi fornire il file JSON del Service Account?',
    step1OptFile: 'Trascina qui il file .json scaricato (o incolla il percorso)',
    step1OptPaste: 'Incolla direttamente il contenuto JSON',
    step1OptSkip: 'Salta per ora (configurerò credentials.json in seguito)',
    step1AskPath: 'Percorso del file .json del Service Account (puoi trascinarlo qui)',
    step1FileNotFound: (p) => `File non trovato: ${p}`,
    step1PasteLabel: 'Incolla il JSON del Service Account',
    step1PasteEnd: 'Dopo l\'ultima riga, se non termina automaticamente, scrivi END e premi Invio.',
    step1InvalidJson: (reason) => `JSON Service Account non valido: ${reason}`,
    step1Success: (email, projectId) => `Service Account valido! (${email} — progetto: ${projectId})`,
    step1PermissionsReminder: (email) => [
      `IMPORTANTE — Autorizza questa email prima di usare l'agente:`,
      `  📧 ${email}`,
      `  • Google Search Console (https://search.google.com/search-console):`,
      `    Impostazioni > Utenti e autorizzazioni > Aggiungi utente > Proprietario o Completo`,
      `  • Google Analytics 4 (https://analytics.google.com/):`,
      `    Amministrazione > Gestione dell'accesso alla proprietà > Aggiungi utente > Visualizzatore`
    ],
    pressEnterContinue: 'Premi Invio quando hai preso nota (o dopo aver aggiunto i permessi)...',

    // Step 2: GA4 & PageSpeed
    step2Title: 'Passo 2/3: GA4 Property ID & Google API Key (PageSpeed)',
    step2Ga4Guide: [
      'Dove trovare il GA4 Property ID:',
      '  Google Analytics > Amministrazione (⚙️) > Dettagli della proprietà > ID PROPRIETÀ (numero di 9-10 cifre).'
    ],
    step2AskGa4: 'Inserisci il tuo GA4 Property ID numerico (Invio per saltare)',
    step2Ga4MeasurementError: 'Attenzione: hai inserito un Measurement ID (G-...). Serve l\'ID numerico della proprietà (es. 123456789) da "Amministrazione > Dettagli della proprietà".',
    step2Ga4Invalid: 'Il GA4 Property ID deve contenere solo cifre (es. 123456789).',
    step2PsiGuide: [
      'Dove creare la Google API Key (consigliata per evitare limiti di quota su PageSpeed):',
      '  Google Cloud Console > API e servizi > Credenziali > + Crea credenziali > Chiave API (inizia con AIza...).'
    ],
    step2AskPsi: 'Inserisci la Google API Key (Invio per saltare)',
    step2PsiWarnFormat: 'Nota: le API Key Google di solito iniziano con "AIza". Salvata comunque.',

    // Step 3: Optional Keys
    step3Title: 'Passo 3/3: Chiavi Opzionali (IndexNow, Serper, Perplexity)',
    step3IndexNowAsk: 'Vuoi generare automaticamente una chiave gratuita IndexNow (per Bing/Yandex)?',
    step3IndexNowGenerated: (key, fileName) => `Chiave IndexNow generata: ${key} (ricorda di pubblicare ${fileName} nella root del tuo sito).`,
    step3AskSerper: 'Serper.dev API Key per SERP Google live (2.500 gratis su serper.dev, Invio per saltare)',
    step3AskPerplexity: 'Perplexity API Key per benchmark citazioni AI (opzionale, Invio per saltare)',

    // Verification
    verifySection: 'Verifica Integrità & Connessione',
    askLiveVerify: 'Vuoi testare subito la connessione live con le API Google?',
    verifyRunningLive: 'Verifica live delle credenziali in corso...',
    verifyNoServiceAccount: 'Service Account non ancora configurato: salto test OAuth2 (GSC/GA4).',
    verifyOAuthOk: 'Service Account JWT valido e token OAuth2 ottenuto.',
    verifyOAuthFail: (msg) => `Autenticazione OAuth2 fallita: ${msg}`,
    verifyGscOk: (count) => `Google Search Console: accesso OK (${count} proprietà trovate).`,
    verifyGscEmpty: 'Google Search Console: API raggiungibile ma 0 proprietà trovate (verifica di aver aggiunto client_email in GSC).',
    verifyGscFail: (msg) => `Google Search Console: ${msg}`,
    verifyGa4Ok: (id) => `Google Analytics 4 (property ${id}): accesso e query verificati.`,
    verifyGa4Fail: (msg) => `Google Analytics 4: ${msg}`,
    verifyPsiOk: 'PageSpeed Insights API Key: valida e funzionante.',
    verifyPsiFail: (msg) => `PageSpeed Insights API Key: ${msg}`,
    verifyRunningTests: 'Esecuzione test di integrità del plugin...',
    verifyTestsOk: 'Tutti i test di integrità del plugin sono stati superati!',
    verifyTestsFail: 'Alcuni test di integrità del plugin sono falliti.',

    // Summary
    doneTitle: '🎉 Setup completato con successo!',
    doneSummaryCore: (dir) => `Plugin installato in: ${dir}`,
    doneReconfigureTip: (cmd) => `Per aggiornare le credenziali in futuro: ${cmd}`,
    doneReloadHints: {
      antigravity: 'Antigravity: ricarica la finestra IDE (Cmd/Ctrl + Shift + P -> "Developer: Reload Window") o riavvia agy.',
      claude: 'Claude Code: avvia una nuova sessione `claude` (MCP e skill/agenti caricati automaticamente).',
      codex: 'Codex CLI: avvia una nuova sessione `codex` (server MCP e skill in .agents/skills attivi).'
    }
  },

  en: {
    bannerTitle: '🚀 SEO & Growth Specialist — Installer & Setup Wizard',
    bannerSubtitle: 'Multi-environment installation and guided credentials setup',
    reconfigureSubtitle: 'Credentials reconfiguration and plugin verification',

    chooseLang: 'Select language / Seleziona la lingua',

    detectingEnvs: 'Auto-detecting installed AI development environments...',
    detectedLabel: 'detected',
    noEnvsDetected: 'No supported AI environment was auto-detected on this machine. You can still select one manually:',
    chooseEnvsQuestion: 'Which environments do you want to install/configure the plugin for?',
    multiSelectHint: 'Enter comma-separated numbers (e.g. 1,2) or "all" for all listed environments.',
    showAllEnvsOption: 'Show all supported environments (including undetected)',
    chooseEnvsAllQuestion: 'Select environments to configure (full list):',

    chooseScope: 'Where do you want to install the plugin?',
    scopeProject: 'Current project only',
    scopeProjectDesc: (dir) => `Install into ${dir} (recommended for project/team use)`,
    scopeGlobal: 'Globally (all projects)',
    scopeGlobalDesc: (dir) => `Install in user home (${dir})`,
    scopeInPlace: 'Configure this repository in-place (local dev mode)',
    scopeInPlaceDesc: (dir) => `Use ${dir} directly`,
    scopeCustom: 'Custom path',
    askCustomDir: 'Enter the target project or installation directory path',
    invalidDir: 'Invalid path. Please try again.',

    installingCore: 'Installing core plugin files...',
    coreInstalled: (dir) => `Core files ready at: ${dir}`,
    installingDeps: 'Installing MCP dependencies (npm install --omit=dev)...',
    depsInstalled: 'MCP dependencies installed locally.',
    depsWarning: 'Could not complete npm install (runner.js will use automatic npx fallback).',
    depsSkipped: 'Dependency installation skipped (--skip-install).',
    configuringAdapters: 'Configuring integrations for selected environments...',
    adapterConfigured: (envName, details) => `${envName}: configured (${details})`,
    gitignorePrompt: 'credentials.json might not be ignored by .gitignore in this project. Add it automatically?',
    gitignoreUpdated: 'Added credentials.json ignore rule to .gitignore.',

    credsSection: 'Guided Credentials Setup',
    credsExistingFound: 'Found an existing credentials.json file:',
    credsExistingChoice: 'How would you like to handle credentials.json?',
    credsKeep: 'Keep existing credentials unchanged',
    credsUpdate: 'Update only missing or selected fields',
    credsReset: 'Reconfigure all credentials from scratch',
    credsSkipFlag: 'Created credentials.json from template (--skip-credentials).',
    credsSaved: (p) => `Credentials saved to ${p} (secure permissions 600).`,

    step1Title: 'Step 1/3: Google Cloud & Service Account JSON (GSC + GA4)',
    step1Guide: [
      'To access real Search Console and Analytics 4 data, you need a Google Service Account:',
      '  1. Open Google Cloud Console: https://console.cloud.google.com/',
      '  2. Create or select a project, go to "APIs & Services > Library" and enable:',
      '     • Google Search Console API',
      '     • Google Analytics Data API',
      '     • PageSpeed Insights API',
      '  3. Go to "IAM & Admin > Service Accounts" > "+ Create Service Account"',
      '  4. Open the created account > "Keys" tab > "Add Key > Create new key > JSON"'
    ],
    step1Choice: 'How would you like to provide the Service Account JSON?',
    step1OptFile: 'Drag & drop the downloaded .json file here (or paste file path)',
    step1OptPaste: 'Paste raw JSON content directly',
    step1OptSkip: 'Skip for now (I will configure credentials.json later)',
    step1AskPath: 'Path to Service Account .json file (you can drag & drop it here)',
    step1FileNotFound: (p) => `File not found: ${p}`,
    step1PasteLabel: 'Paste the Service Account JSON content',
    step1PasteEnd: 'After the last line, if it does not auto-finish, type END and press Enter.',
    step1InvalidJson: (reason) => `Invalid Service Account JSON: ${reason}`,
    step1Success: (email, projectId) => `Valid Service Account! (${email} — project: ${projectId})`,
    step1PermissionsReminder: (email) => [
      `IMPORTANT — Grant access to this email before using the agent:`,
      `  📧 ${email}`,
      `  • Google Search Console (https://search.google.com/search-console):`,
      `    Settings > Users and permissions > Add user > Owner or Full`,
      `  • Google Analytics 4 (https://analytics.google.com/):`,
      `    Admin > Property Access Management > Add users > Viewer`
    ],
    pressEnterContinue: 'Press Enter once noted (or after granting permissions)...',

    step2Title: 'Step 2/3: GA4 Property ID & Google API Key (PageSpeed)',
    step2Ga4Guide: [
      'Where to find your GA4 Property ID:',
      '  Google Analytics > Admin (⚙️) > Property Details > PROPERTY ID (9-10 digit number).'
    ],
    step2AskGa4: 'Enter your numeric GA4 Property ID (Enter to skip)',
    step2Ga4MeasurementError: 'Warning: you entered a Measurement ID (G-...). We need the numeric Property ID (e.g. 123456789) from "Admin > Property Details".',
    step2Ga4Invalid: 'GA4 Property ID must contain digits only (e.g. 123456789).',
    step2PsiGuide: [
      'Where to create a Google API Key (recommended to avoid PageSpeed quota limits):',
      '  Google Cloud Console > APIs & Services > Credentials > + Create Credentials > API Key (starts with AIza...).'
    ],
    step2AskPsi: 'Enter your Google API Key (Enter to skip)',
    step2PsiWarnFormat: 'Note: Google API Keys usually start with "AIza". Saved anyway.',

    step3Title: 'Step 3/3: Optional Keys (IndexNow, Serper, Perplexity)',
    step3IndexNowAsk: 'Generate a free IndexNow key automatically (for Bing/Yandex instant indexing)?',
    step3IndexNowGenerated: (key, fileName) => `Generated IndexNow key: ${key} (remember to host ${fileName} at your site root).`,
    step3AskSerper: 'Serper.dev API Key for live Google SERP (2,500 free queries at serper.dev, Enter to skip)',
    step3AskPerplexity: 'Perplexity API Key for AI citation tracking (optional, Enter to skip)',

    verifySection: 'Integrity & Connection Verification',
    askLiveVerify: 'Would you like to test live connectivity with Google APIs now?',
    verifyRunningLive: 'Running live credential verification...',
    verifyNoServiceAccount: 'Service Account not configured yet: skipping OAuth2 checks (GSC/GA4).',
    verifyOAuthOk: 'Service Account JWT signature valid and OAuth2 token obtained.',
    verifyOAuthFail: (msg) => `OAuth2 authentication failed: ${msg}`,
    verifyGscOk: (count) => `Google Search Console: access OK (${count} properties accessible).`,
    verifyGscEmpty: 'Google Search Console: API reachable but 0 properties found (ensure client_email was added to GSC).',
    verifyGscFail: (msg) => `Google Search Console: ${msg}`,
    verifyGa4Ok: (id) => `Google Analytics 4 (property ${id}): access & report query verified.`,
    verifyGa4Fail: (msg) => `Google Analytics 4: ${msg}`,
    verifyPsiOk: 'PageSpeed Insights API Key: valid and working.',
    verifyPsiFail: (msg) => `PageSpeed Insights API Key: ${msg}`,
    verifyRunningTests: 'Running plugin integrity test suite...',
    verifyTestsOk: 'All plugin integrity tests passed!',
    verifyTestsFail: 'Some plugin integrity tests failed.',

    doneTitle: '🎉 Setup completed successfully!',
    doneSummaryCore: (dir) => `Plugin installed at: ${dir}`,
    doneReconfigureTip: (cmd) => `To update credentials later: ${cmd}`,
    doneReloadHints: {
      antigravity: 'Antigravity: reload the IDE window (Cmd/Ctrl + Shift + P -> "Developer: Reload Window") or restart agy.',
      claude: 'Claude Code: start a new `claude` session (MCP servers & skills/agents loaded automatically).',
      codex: 'Codex CLI: start a new `codex` session (MCP servers & .agents/skills active).'
    }
  }
};

function detectDefaultLang() {
  const envLang = (process.env.LC_ALL || process.env.LANG || '').toLowerCase();
  if (envLang.startsWith('it')) return 'it';
  return 'en';
}

function getMessages(lang) {
  return MESSAGES[lang === 'it' ? 'it' : 'en'];
}

module.exports = {
  MESSAGES,
  detectDefaultLang,
  getMessages
};
