/**
 * Auto-detection of installed AI coding environments:
 * - Google Antigravity (IDE / agy CLI)
 * - Claude Code (claude CLI / ~/.claude)
 * - OpenAI Codex CLI (codex CLI / ~/.codex)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Checks whether a command exists in PATH without spawning a subshell.
 */
function commandExists(binName, pathEnv = process.env.PATH || '', platform = process.platform) {
  if (!binName || !pathEnv) return false;
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  const exts = platform === 'win32'
    ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean)
    : [''];

  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = path.join(dir, platform === 'win32' ? `${binName}${ext}` : binName);
      try {
        fs.accessSync(candidate, platform === 'win32' ? fs.constants.F_OK : fs.constants.X_OK);
        if (fs.statSync(candidate).isFile()) {
          return true;
        }
      } catch {
        // Not found or not executable in this PATH segment
      }
    }
  }
  return false;
}

function existsSafe(p) {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

/**
 * Detects installed environments on the current machine and workspace.
 * Accepts optional overrides for testing (`homeDir`, `cwd`, `pathEnv`, `platform`, `appPaths`).
 */
function detectEnvironments(options = {}) {
  const homeDir = options.homeDir || os.homedir();
  const cwd = options.cwd || process.cwd();
  const pathEnv = options.pathEnv !== undefined ? options.pathEnv : (process.env.PATH || '');
  const platform = options.platform || process.platform;
  const checkApps = options.checkApps !== false;

  // 1. Google Antigravity
  const agyReasons = [];
  if (commandExists('agy', pathEnv, platform)) agyReasons.push('CLI "agy"');
  if (existsSafe(path.join(homeDir, '.gemini', 'antigravity-cli'))) agyReasons.push('~/.gemini/antigravity-cli');
  if (existsSafe(path.join(homeDir, '.gemini', 'config'))) agyReasons.push('~/.gemini/config');
  if (checkApps && platform === 'darwin') {
    if (existsSafe('/Applications/Antigravity.app') || existsSafe(path.join(homeDir, 'Applications', 'Antigravity.app'))) {
      agyReasons.push('Antigravity.app');
    }
  }
  if (existsSafe(path.join(cwd, '.agents', 'plugins'))) agyReasons.push('.agents/plugins');

  // 2. Claude Code
  const claudeReasons = [];
  if (commandExists('claude', pathEnv, platform)) claudeReasons.push('CLI "claude"');
  if (existsSafe(path.join(homeDir, '.claude'))) claudeReasons.push('~/.claude');
  if (existsSafe(path.join(homeDir, '.claude.json'))) claudeReasons.push('~/.claude.json');
  if (existsSafe(path.join(cwd, '.claude')) || existsSafe(path.join(cwd, '.mcp.json'))) {
    claudeReasons.push('project .claude/.mcp.json');
  }

  // 3. OpenAI Codex CLI
  const codexReasons = [];
  if (commandExists('codex', pathEnv, platform)) codexReasons.push('CLI "codex"');
  if (existsSafe(path.join(homeDir, '.codex'))) codexReasons.push('~/.codex');
  if (existsSafe(path.join(cwd, '.codex'))) codexReasons.push('project .codex');

  return [
    {
      id: 'antigravity',
      name: 'Google Antigravity',
      detected: agyReasons.length > 0,
      reasons: agyReasons
    },
    {
      id: 'claude',
      name: 'Claude Code',
      detected: claudeReasons.length > 0,
      reasons: claudeReasons
    },
    {
      id: 'codex',
      name: 'OpenAI Codex CLI',
      detected: codexReasons.length > 0,
      reasons: codexReasons
    }
  ];
}

module.exports = {
  commandExists,
  detectEnvironments
};
