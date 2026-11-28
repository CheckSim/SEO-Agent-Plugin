/**
 * Core plugin file installation, MCP config verification, permissions, and .gitignore helpers.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const EXCLUDED_NAMES = new Set([
  'credentials.json',
  'node_modules',
  '.DS_Store',
  '.env'
]);

function shouldExclude(name) {
  if (EXCLUDED_NAMES.has(name)) return true;
  if (name.startsWith('.env.')) return true;
  if (name.endsWith('.local.json')) return true;
  if (name.endsWith('.log')) return true;
  if (name.startsWith('._')) return true;
  return false;
}

/**
 * Recursively copies srcDir to destDir while skipping secrets, logs, and node_modules.
 */
function copyDirFiltered(srcDir, destDir, options = {}) {
  const { filter = true } = options;
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (filter && shouldExclude(entry.name)) {
      continue;
    }
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, destPath, options);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Ensures mcp_config.json inside the plugin directory is self-contained.
 */
function ensureMcpConfig(pluginDir) {
  const pluginMcpConfig = path.resolve(pluginDir, 'mcp_config.json');
  const selfContainedConfig = {
    mcpServers: {
      'google-search-console': { command: 'node', args: ['./runner.js', 'gsc'] },
      'google-analytics': { command: 'node', args: ['./runner.js', 'ga4'] },
      'pagespeed-insights': { command: 'node', args: ['./runner.js', 'pagespeed'] },
      'crescendo-tools': { command: 'node', args: ['./runner.js', 'tools'] }
    }
  };
  fs.writeFileSync(pluginMcpConfig, JSON.stringify(selfContainedConfig, null, 2) + '\n', 'utf8');
  return pluginMcpConfig;
}

/**
 * Removes legacy duplicate entries from <projectRoot>/.agents/mcp_config.json if present.
 */
function cleanupLegacyRootConfig(projectRoot) {
  const cfgPath = path.resolve(projectRoot, '.agents/mcp_config.json');
  if (!fs.existsSync(cfgPath)) return null;

  try {
    const data = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (!data.mcpServers) return null;

    const legacyKeys = ['google-search-console', 'google-analytics', 'pagespeed-insights', 'crescendo-tools', 'seo-growth-tools'];
    let changed = false;
    for (const k of legacyKeys) {
      if (data.mcpServers[k] && Array.isArray(data.mcpServers[k].args) && data.mcpServers[k].args.some(a => String(a).includes('crescendo') || String(a).includes('seo-growth-specialist'))) {
        delete data.mcpServers[k];
        changed = true;
      }
    }

    if (!changed) return null;

    if (Object.keys(data.mcpServers).length === 0) {
      fs.unlinkSync(cfgPath);
      return { action: 'removed', path: cfgPath };
    }
    fs.writeFileSync(cfgPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    return { action: 'cleaned', path: cfgPath };
  } catch {
    return null;
  }
}

function ensureRunnerExecutable(pluginDir) {
  const runnerPath = path.resolve(pluginDir, 'runner.js');
  if (fs.existsSync(runnerPath)) {
    try {
      fs.chmodSync(runnerPath, 0o755);
    } catch {
      // Ignore on filesystems that don't support chmod
    }
  }
  return runnerPath;
}

function installDependencies(pluginDir) {
  const result = spawnSync('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], {
    cwd: pluginDir,
    stdio: 'pipe',
    encoding: 'utf8',
    shell: process.platform === 'win32'
  });
  return {
    ok: result.status === 0,
    stderr: result.stderr || ''
  };
}

function needsGitignoreRule(projectRoot) {
  const gitDir = path.join(projectRoot, '.git');
  const gitignorePath = path.join(projectRoot, '.gitignore');
  if (!fs.existsSync(gitDir) && !fs.existsSync(gitignorePath)) {
    return false;
  }
  if (!fs.existsSync(gitignorePath)) {
    return true;
  }
  const content = fs.readFileSync(gitignorePath, 'utf8');
  const lines = content.split(/\r?\n/).map(l => l.trim());
  const coveredPatterns = [
    'credentials.json',
    '*/credentials.json',
    '**/credentials.json',
    '**/.agents/**/credentials.json',
    '.agents/plugins/crescendo/credentials.json'
  ];
  return !lines.some(line => coveredPatterns.includes(line));
}

function addGitignoreRule(projectRoot, rule = '.agents/plugins/crescendo/credentials.json') {
  const gitignorePath = path.join(projectRoot, '.gitignore');
  let existing = '';
  if (fs.existsSync(gitignorePath)) {
    existing = fs.readFileSync(gitignorePath, 'utf8');
  }
  const prefix = existing && !existing.endsWith('\n') ? '\n' : '';
  const addition = `${prefix}# Crescendo secrets\n${rule}\n`;
  fs.writeFileSync(gitignorePath, existing + addition, 'utf8');
  return gitignorePath;
}

module.exports = {
  copyDirFiltered,
  ensureMcpConfig,
  cleanupLegacyRootConfig,
  ensureRunnerExecutable,
  installDependencies,
  needsGitignoreRule,
  addGitignoreRule
};
