#!/usr/bin/env node

/**
 * SEO & Growth Specialist — Multi-Environment Terminal Installer & Credential Wizard
 * Supports remote execution via `npx github:CheckSim/SEO-and-Growth-Agent-Plugin`
 * and local setup via `npm run setup`.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const SOURCE_PLUGIN_DIR = path.resolve(__dirname, '../.agents/plugins/seo-growth-specialist');
const REPO_ROOT_DIR = path.resolve(__dirname, '..');

const ui = require(path.join(SOURCE_PLUGIN_DIR, 'installer/ui'));
const { detectDefaultLang, getMessages } = require(path.join(SOURCE_PLUGIN_DIR, 'installer/i18n'));
const { detectEnvironments } = require(path.join(SOURCE_PLUGIN_DIR, 'installer/env-detector'));
const {
  copyDirFiltered,
  ensureRunnerExecutable,
  installDependencies,
  needsGitignoreRule,
  addGitignoreRule
} = require(path.join(SOURCE_PLUGIN_DIR, 'installer/plugin-setup'));
const { applyEnvironmentAdapters } = require(path.join(SOURCE_PLUGIN_DIR, 'installer/env-adapters'));
const { runCredentialsWizard } = require(path.join(SOURCE_PLUGIN_DIR, 'installer/credentials-wizard'));
const { runVerification } = require(path.join(SOURCE_PLUGIN_DIR, 'installer/verify'));

function parseArgs(argv) {
  const args = {
    help: false,
    lang: null,
    env: null,
    project: false,
    global: false,
    dir: null,
    reconfigure: false,
    skipInstall: false,
    skipCredentials: false,
    skipVerify: false
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--project') args.project = true;
    else if (a === '--global') args.global = true;
    else if (a === '--reconfigure') args.reconfigure = true;
    else if (a === '--skip-install') args.skipInstall = true;
    else if (a === '--skip-credentials') args.skipCredentials = true;
    else if (a === '--skip-verify') args.skipVerify = true;
    else if (a.startsWith('--lang=')) args.lang = a.slice('--lang='.length).toLowerCase();
    else if (a === '--lang' && argv[i + 1]) args.lang = argv[++i].toLowerCase();
    else if (a.startsWith('--env=')) args.env = a.slice('--env='.length).toLowerCase();
    else if (a === '--env' && argv[i + 1]) args.env = argv[++i].toLowerCase();
    else if (a.startsWith('--dir=')) args.dir = a.slice('--dir='.length);
    else if (a === '--dir' && argv[i + 1]) args.dir = argv[++i];
  }

  return args;
}

function printHelp() {
  console.log(`
SEO & Growth Specialist — Terminal Installer & Credential Wizard

Usage:
  npx github:CheckSim/SEO-and-Growth-Agent-Plugin [options]
  npm run setup -- [options]

Options:
  --lang=it|en                 Interface language (default: interactive)
  --env=antigravity,claude,... Target environments (antigravity, claude, codex, or all)
  --project                    Install in the current project directory
  --global                     Install globally in user home directory
  --dir=<path>                 Install into a custom directory
  --reconfigure                Update credentials.json on an existing installation
  --skip-install               Skip npm install in target plugin directory
  --skip-credentials           Create credentials.json from template without prompting
  --skip-verify                Skip live Google API checks
  -h, --help                   Show this help message
`);
}

function getGlobalCoreDir(selectedEnvs, homeDir = os.homedir()) {
  if (selectedEnvs.includes('antigravity')) {
    return path.join(homeDir, '.gemini', 'config', 'plugins', 'seo-growth-specialist');
  }
  return path.join(homeDir, '.seo-growth-specialist');
}

function parseEnvFlag(envFlag, allEnvs) {
  const validIds = new Set(allEnvs.map(e => e.id));
  if (envFlag === 'all') return allEnvs.map(e => e.id);
  const parts = envFlag.split(',').map(s => s.trim()).filter(Boolean);
  const selected = parts.filter(p => validIds.has(p));
  return selected.length > 0 ? Array.from(new Set(selected)) : null;
}

async function selectLanguage(args, prompter) {
  if (args.lang === 'it' || args.lang === 'en') {
    return args.lang;
  }
  if (args.skipCredentials && args.skipVerify) {
    return detectDefaultLang();
  }
  const def = detectDefaultLang() === 'it' ? 0 : 1;
  return await prompter.askChoice('Seleziona la lingua / Select language', [
    { value: 'it', label: 'Italiano' },
    { value: 'en', label: 'English' }
  ], def);
}

async function selectEnvironments(args, prompter, m, cwd) {
  const envs = detectEnvironments({ cwd });

  if (args.env) {
    const parsed = parseEnvFlag(args.env, envs);
    if (parsed) return parsed;
  }

  ui.printSection(m.detectingEnvs);
  const detected = envs.filter(e => e.detected);

  if (detected.length === 0) {
    ui.warn(m.noEnvsDetected);
    return await prompter.askMultiChoice(
      m.chooseEnvsAllQuestion,
      envs.map(e => ({ value: e.id, label: e.name })),
      [0],
      m.multiSelectHint
    );
  }

  for (const e of detected) {
    ui.success(`${e.name} ${ui.c.dim}(${m.detectedLabel}: ${e.reasons.join(', ')})${ui.c.reset}`);
  }
  console.log('');

  const options = detected.map(e => ({
    value: e.id,
    label: e.name,
    description: e.reasons.join(', ')
  }));

  const hasUndetected = detected.length < envs.length;
  if (hasUndetected) {
    options.push({
      value: '__show_all__',
      label: m.showAllEnvsOption
    });
  }

  const chosen = await prompter.askMultiChoice(
    m.chooseEnvsQuestion,
    options,
    [0],
    m.multiSelectHint
  );

  if (chosen.includes('__show_all__')) {
    return await prompter.askMultiChoice(
      m.chooseEnvsAllQuestion,
      envs.map(e => ({
        value: e.id,
        label: e.name,
        description: e.detected ? `${m.detectedLabel}: ${e.reasons.join(', ')}` : ''
      })),
      [0],
      m.multiSelectHint
    );
  }

  return chosen;
}

async function resolveTargetDestination(args, prompter, m, selectedEnvs, cwd, homeDir) {
  const isRunningInRepo = path.resolve(cwd) === path.resolve(REPO_ROOT_DIR);

  if (args.dir) {
    const cleaned = ui.cleanDraggedPath(args.dir, homeDir);
    return {
      scope: 'custom',
      coreDir: path.resolve(cleaned),
      projectRoot: cwd
    };
  }

  if (args.global) {
    return {
      scope: 'global',
      coreDir: getGlobalCoreDir(selectedEnvs, homeDir),
      projectRoot: null
    };
  }

  if (args.project) {
    return {
      scope: 'project',
      coreDir: path.join(cwd, '.agents', 'plugins', 'seo-growth-specialist'),
      projectRoot: cwd
    };
  }

  const globalDir = getGlobalCoreDir(selectedEnvs, homeDir);
  const projectDir = path.join(cwd, '.agents', 'plugins', 'seo-growth-specialist');

  const options = isRunningInRepo
    ? [
        { value: 'inplace', label: m.scopeInPlace, description: m.scopeInPlaceDesc(SOURCE_PLUGIN_DIR) },
        { value: 'global', label: m.scopeGlobal, description: m.scopeGlobalDesc(globalDir) },
        { value: 'other_project', label: m.scopeCustom }
      ]
    : [
        { value: 'project', label: m.scopeProject, description: m.scopeProjectDesc(projectDir) },
        { value: 'global', label: m.scopeGlobal, description: m.scopeGlobalDesc(globalDir) },
        { value: 'custom', label: m.scopeCustom }
      ];

  const choice = await prompter.askChoice(m.chooseScope, options, 0);

  if (choice === 'inplace' || choice === 'project') {
    return {
      scope: 'project',
      coreDir: projectDir,
      projectRoot: cwd
    };
  }

  if (choice === 'global') {
    return {
      scope: 'global',
      coreDir: globalDir,
      projectRoot: null
    };
  }

  while (true) {
    const raw = await prompter.ask(m.askCustomDir);
    const cleaned = ui.cleanDraggedPath(raw, homeDir);
    if (!cleaned) {
      ui.warn(m.invalidDir);
      continue;
    }
    const targetBase = path.resolve(cleaned);
    if (choice === 'other_project') {
      return {
        scope: 'project',
        coreDir: path.join(targetBase, '.agents', 'plugins', 'seo-growth-specialist'),
        projectRoot: targetBase
      };
    }
    return {
      scope: 'custom',
      coreDir: targetBase,
      projectRoot: cwd
    };
  }
}

async function resolveReconfigureTarget(args, prompter, m, cwd, homeDir) {
  if (args.dir) {
    return path.resolve(ui.cleanDraggedPath(args.dir, homeDir));
  }
  if (args.project) {
    return path.join(cwd, '.agents', 'plugins', 'seo-growth-specialist');
  }
  if (args.global) {
    const agyDir = path.join(homeDir, '.gemini', 'config', 'plugins', 'seo-growth-specialist');
    const altDir = path.join(homeDir, '.seo-growth-specialist');
    if (fs.existsSync(path.join(altDir, 'runner.js')) && !fs.existsSync(path.join(agyDir, 'runner.js'))) {
      return altDir;
    }
    return agyDir;
  }

  const candidates = Array.from(new Set([
    path.join(cwd, '.agents', 'plugins', 'seo-growth-specialist'),
    path.join(homeDir, '.gemini', 'config', 'plugins', 'seo-growth-specialist'),
    path.join(homeDir, '.seo-growth-specialist'),
    SOURCE_PLUGIN_DIR
  ])).filter(dir => fs.existsSync(path.join(dir, 'runner.js')));

  if (candidates.length === 1) {
    return candidates[0];
  }
  if (candidates.length > 1) {
    return await prompter.askChoice(
      m.chooseScope,
      candidates.map(dir => ({ value: dir, label: dir })),
      0
    );
  }
  return SOURCE_PLUGIN_DIR;
}

async function runCli() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  if (!fs.existsSync(path.join(SOURCE_PLUGIN_DIR, 'runner.js'))) {
    ui.error(`Plugin source not found at ${SOURCE_PLUGIN_DIR}`);
    process.exit(1);
  }

  const prompter = ui.createPrompter();
  const cwd = process.cwd();
  const homeDir = os.homedir();

  try {
    const lang = await selectLanguage(args, prompter);
    const m = getMessages(lang);

    ui.printBanner(m.bannerTitle, args.reconfigure ? m.reconfigureSubtitle : m.bannerSubtitle);

    let selectedEnvs = ['antigravity'];
    let scope = 'project';
    let coreDir;
    let projectRoot = cwd;

    if (args.reconfigure) {
      coreDir = await resolveReconfigureTarget(args, prompter, m, cwd, homeDir);
    } else {
      selectedEnvs = await selectEnvironments(args, prompter, m, cwd);
      const dest = await resolveTargetDestination(
        args,
        prompter,
        m,
        selectedEnvs,
        cwd,
        homeDir
      );
      scope = dest.scope;
      coreDir = dest.coreDir;
      projectRoot = dest.projectRoot;

      console.log('');
      ui.info(m.installingCore);
      if (path.resolve(coreDir) !== path.resolve(SOURCE_PLUGIN_DIR)) {
        copyDirFiltered(SOURCE_PLUGIN_DIR, coreDir);
      }
      ensureRunnerExecutable(coreDir);
      ui.success(m.coreInstalled(coreDir));

      if (args.skipInstall) {
        ui.info(m.depsSkipped);
      } else {
        ui.info(m.installingDeps);
        const depRes = installDependencies(coreDir);
        if (depRes.ok) {
          ui.success(m.depsInstalled);
        } else {
          ui.warn(m.depsWarning);
          const firstErr = (depRes.stderr || '').split(/\r?\n/).find(l => l.trim());
          if (firstErr) console.log(`   ${ui.c.dim}${firstErr.trim()}${ui.c.reset}`);
        }
      }

      ui.info(m.configuringAdapters);
      const adapterResults = applyEnvironmentAdapters({
        selectedEnvs,
        scope,
        coreDir,
        projectRoot,
        homeDir
      });
      for (const r of adapterResults) {
        ui.success(m.adapterConfigured(r.name, r.details));
      }

      if (scope === 'project' && projectRoot && needsGitignoreRule(projectRoot)) {
        const addGi = args.skipCredentials
          ? false
          : await prompter.askYesNo(m.gitignorePrompt, true);
        if (addGi) {
          addGitignoreRule(projectRoot);
          ui.success(m.gitignoreUpdated);
        }
      }
    }

    const credResult = await runCredentialsWizard({
      pluginDir: coreDir,
      prompter,
      m,
      skipInteractive: args.skipCredentials,
      reconfigure: args.reconfigure
    });

    const testsOk = await runVerification({
      pluginDir: coreDir,
      creds: credResult.creds,
      prompter,
      m,
      skipVerify: args.skipVerify || args.skipCredentials
    });

    console.log('');
    if (testsOk) {
      ui.success(m.doneTitle);
      console.log(`  📍 ${m.doneSummaryCore(coreDir)}`);
      console.log(`  🔑 ${m.doneReconfigureTip(`cd "${coreDir}" && npm run reconfigure`)}`);
      if (!args.reconfigure) {
        console.log('');
        for (const envId of selectedEnvs) {
          if (m.doneReloadHints[envId]) {
            console.log(`  👉 ${m.doneReloadHints[envId]}`);
          }
        }
      }
      console.log('');
    } else {
      process.exitCode = 1;
    }
  } finally {
    prompter.close();
  }
}

runCli().catch(err => {
  ui.error(err.message || String(err));
  process.exit(1);
});
