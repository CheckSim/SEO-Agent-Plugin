/**
 * Environment-specific adapters for:
 * - Google Antigravity
 * - Claude Code
 * - OpenAI Codex CLI
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { copyDirFiltered, ensureMcpConfig, cleanupLegacyRootConfig } = require('./plugin-setup');

const SERVER_SPECS = [
  ['google-search-console', 'gsc'],
  ['google-analytics', 'ga4'],
  ['pagespeed-insights', 'pagespeed'],
  ['seo-growth-tools', 'tools']
];

const MANAGED_TOML_BEGIN = '# BEGIN seo-growth-specialist MCP';
const MANAGED_TOML_END = '# END seo-growth-specialist MCP';

function buildMcpServersMap(runnerCmdPath) {
  const servers = {};
  for (const [name, arg] of SERVER_SPECS) {
    servers[name] = {
      command: 'node',
      args: [runnerCmdPath, arg]
    };
  }
  return servers;
}

function mergeJsonMcpConfig(configPath, serversMap) {
  let data = {};
  if (fs.existsSync(configPath)) {
    const raw = fs.readFileSync(configPath, 'utf8').trim();
    if (raw) {
      data = JSON.parse(raw);
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Invalid JSON object in ${configPath}`);
  }
  data.mcpServers = {
    ...(data.mcpServers && typeof data.mcpServers === 'object' ? data.mcpServers : {}),
    ...serversMap
  };

  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return configPath;
}

function escapeTomlString(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Removes existing sections matching [mcp_servers.<ourKey>] (or quoted key)
 * and our managed marker block, preserving all unrelated TOML content.
 */
function upsertCodexToml(existingToml, runnerCmdPath) {
  let content = existingToml || '';

  // 1. Strip previous managed block
  const blockRegex = new RegExp(
    `\\n?${MANAGED_TOML_BEGIN}[\\s\\S]*?${MANAGED_TOML_END}\\n?`,
    'g'
  );
  content = content.replace(blockRegex, '\n');

  // 2. Strip any manual/legacy sections for our 4 server keys
  const ourNames = new Set(SERVER_SPECS.map(([name]) => name));
  const lines = content.split(/\r?\n/);
  const keptLines = [];
  let skipping = false;

  for (const line of lines) {
    const sectionMatch = /^\s*\[([^\]]+)\]\s*(?:#.*)?$/.exec(line);
    if (sectionMatch) {
      const header = sectionMatch[1].trim();
      const mcpMatch = /^mcp_servers\.(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+))$/.exec(header);
      if (mcpMatch) {
        const keyName = mcpMatch[1] || mcpMatch[2] || mcpMatch[3];
        if (ourNames.has(keyName)) {
          skipping = true;
          continue;
        }
      }
      skipping = false;
    }
    if (!skipping) {
      keptLines.push(line);
    }
  }

  let cleaned = keptLines.join('\n').trimEnd();
  const escapedRunner = escapeTomlString(runnerCmdPath);

  const blocks = SERVER_SPECS.map(([name, arg]) => [
    `[mcp_servers.${name}]`,
    `command = "node"`,
    `args = ["${escapedRunner}", "${arg}"]`
  ].join('\n')).join('\n\n');

  const managedBlock = `${MANAGED_TOML_BEGIN}\n${blocks}\n${MANAGED_TOML_END}\n`;
  if (!cleaned) {
    return managedBlock;
  }
  return `${cleaned}\n\n${managedBlock}`;
}

function adaptAgentForClaude(agentMarkdown) {
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(agentMarkdown);
  if (!fmMatch) return agentMarkdown;

  const rawFrontmatter = fmMatch[1];
  const body = fmMatch[2];
  const keptLines = rawFrontmatter
    .split(/\r?\n/)
    .filter(line => /^(name|description)\s*:/.test(line.trim()));

  if (keptLines.length === 0) return agentMarkdown;
  return `---\n${keptLines.join('\n')}\n---\n${body}`;
}

function resolveRunnerPathForProject(coreDir, projectRoot) {
  const runnerAbs = path.resolve(coreDir, 'runner.js');
  const rel = path.relative(projectRoot, runnerAbs);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    const posixRel = rel.split(path.sep).join('/');
    return posixRel.startsWith('.') ? posixRel : `./${posixRel}`;
  }
  return runnerAbs;
}

function applyEnvironmentAdapters({ selectedEnvs, scope, coreDir, projectRoot, homeDir = os.homedir() }) {
  const results = [];
  const skillSrc = path.resolve(coreDir, 'skills', 'seo-growth-specialist');
  const agentSrc = path.resolve(coreDir, 'agents', 'seo.md');
  const runnerAbs = path.resolve(coreDir, 'runner.js');

  for (const envId of selectedEnvs) {
    if (envId === 'antigravity') {
      ensureMcpConfig(coreDir);
      if (scope === 'project' && projectRoot) {
        cleanupLegacyRootConfig(projectRoot);
      }
      results.push({
        id: 'antigravity',
        name: 'Google Antigravity',
        details: path.join(coreDir, 'mcp_config.json')
      });
    } else if (envId === 'claude') {
      const mcpPath = scope === 'project'
        ? path.join(projectRoot, '.mcp.json')
        : path.join(homeDir, '.claude.json');
      const runnerCmd = scope === 'project'
        ? resolveRunnerPathForProject(coreDir, projectRoot)
        : runnerAbs;

      mergeJsonMcpConfig(mcpPath, buildMcpServersMap(runnerCmd));

      const claudeBase = scope === 'project'
        ? path.join(projectRoot, '.claude')
        : path.join(homeDir, '.claude');
      const skillDest = path.join(claudeBase, 'skills', 'seo-growth-specialist');
      if (fs.existsSync(skillSrc)) {
        copyDirFiltered(skillSrc, skillDest, { filter: false });
      }
      if (fs.existsSync(agentSrc)) {
        const agentsDir = path.join(claudeBase, 'agents');
        fs.mkdirSync(agentsDir, { recursive: true });
        const adapted = adaptAgentForClaude(fs.readFileSync(agentSrc, 'utf8'));
        fs.writeFileSync(path.join(agentsDir, 'seo.md'), adapted, 'utf8');
      }

      results.push({
        id: 'claude',
        name: 'Claude Code',
        details: `${mcpPath} + ${claudeBase}`
      });
    } else if (envId === 'codex') {
      const codexConfigPath = scope === 'project'
        ? path.join(projectRoot, '.codex', 'config.toml')
        : path.join(homeDir, '.codex', 'config.toml');
      const existingToml = fs.existsSync(codexConfigPath)
        ? fs.readFileSync(codexConfigPath, 'utf8')
        : '';
      const updatedToml = upsertCodexToml(existingToml, runnerAbs);
      fs.mkdirSync(path.dirname(codexConfigPath), { recursive: true });
      fs.writeFileSync(codexConfigPath, updatedToml, 'utf8');

      const skillDest = scope === 'project'
        ? path.join(projectRoot, '.agents', 'skills', 'seo-growth-specialist')
        : path.join(homeDir, '.agents', 'skills', 'seo-growth-specialist');
      if (fs.existsSync(skillSrc)) {
        copyDirFiltered(skillSrc, skillDest, { filter: false });
      }

      results.push({
        id: 'codex',
        name: 'OpenAI Codex CLI',
        details: `${codexConfigPath} + ${skillDest}`
      });
    }
  }

  return results;
}

module.exports = {
  SERVER_SPECS,
  buildMcpServersMap,
  mergeJsonMcpConfig,
  upsertCodexToml,
  adaptAgentForClaude,
  applyEnvironmentAdapters
};
