#!/usr/bin/env node

/**
 * In-plugin standalone setup & reconfiguration script.
 * Runs directly inside the installed plugin folder without requiring the root repository.
 */

const fs = require('fs');
const path = require('path');

const pluginDir = __dirname;
const ui = require(path.resolve(pluginDir, 'installer/ui'));
const { detectDefaultLang, getMessages } = require(path.resolve(pluginDir, 'installer/i18n'));
const {
  ensureMcpConfig,
  cleanupLegacyRootConfig,
  ensureRunnerExecutable,
  installDependencies
} = require(path.resolve(pluginDir, 'installer/plugin-setup'));
const { runCredentialsWizard } = require(path.resolve(pluginDir, 'installer/credentials-wizard'));
const { runVerification } = require(path.resolve(pluginDir, 'installer/verify'));

function parseArgs(argv) {
  const args = {
    lang: null,
    reconfigure: argv.includes('--reconfigure'),
    skipInstall: argv.includes('--skip-install'),
    skipCredentials: argv.includes('--skip-credentials'),
    skipVerify: argv.includes('--skip-verify')
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--lang=')) args.lang = argv[i].slice('--lang='.length).toLowerCase();
    else if (argv[i] === '--lang' && argv[i + 1]) args.lang = argv[++i].toLowerCase();
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prompter = ui.createPrompter();

  try {
    let lang = args.lang;
    if (lang !== 'it' && lang !== 'en') {
      if (args.skipCredentials && args.skipVerify) {
        lang = detectDefaultLang();
      } else {
        const def = detectDefaultLang() === 'it' ? 0 : 1;
        lang = await prompter.askChoice('Seleziona la lingua / Select language', [
          { value: 'it', label: 'Italiano' },
          { value: 'en', label: 'English' }
        ], def);
      }
    }

    const m = getMessages(lang);
    ui.printBanner(m.bannerTitle, m.reconfigureSubtitle);

    if (!args.reconfigure) {
      ensureMcpConfig(pluginDir);
      cleanupLegacyRootConfig(path.resolve(pluginDir, '../../..'));
      ensureRunnerExecutable(pluginDir);

      if (!args.skipInstall && !fs.existsSync(path.resolve(pluginDir, 'node_modules'))) {
        ui.info(m.installingDeps);
        const depRes = installDependencies(pluginDir);
        if (depRes.ok) {
          ui.success(m.depsInstalled);
        } else {
          ui.warn(m.depsWarning);
          const firstErr = (depRes.stderr || '').split(/\r?\n/).find(l => l.trim());
          if (firstErr) console.log(`   ${ui.c.dim}${firstErr.trim()}${ui.c.reset}`);
        }
      }
    }

    const credResult = await runCredentialsWizard({
      pluginDir,
      prompter,
      m,
      skipInteractive: args.skipCredentials,
      reconfigure: args.reconfigure
    });

    const testsOk = await runVerification({
      pluginDir,
      creds: credResult.creds,
      prompter,
      m,
      skipVerify: args.skipVerify || args.skipCredentials
    });

    if (testsOk) {
      console.log('');
      ui.success(m.doneTitle);
      console.log(`  📍 ${m.doneSummaryCore(pluginDir)}`);
      console.log(`  👉 ${m.doneReloadHints.antigravity}\n`);
    } else {
      process.exitCode = 1;
    }
  } finally {
    prompter.close();
  }
}

main().catch(err => {
  ui.error(err.message || String(err));
  process.exit(1);
});
