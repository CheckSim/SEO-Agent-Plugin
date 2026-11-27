/**
 * Automated Unit & Integration Test Suite for the Terminal Installer & Multi-Env Adapters
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ui = require('../installer/ui');
const { detectEnvironments } = require('../installer/env-detector');
const {
  mergeJsonMcpConfig,
  upsertCodexToml,
  adaptAgentForClaude,
  buildMcpServersMap
} = require('../installer/env-adapters');
const {
  validateServiceAccountJson,
  validateGa4PropertyId,
  inspectCredentialsStatus
} = require('../installer/credentials-wizard');

function runInstallerTests() {
  console.log('🧪 Avvio Test Suite Installer Multi-Ambiente...\n');

  // Test 1: Drag-and-drop path cleaning
  console.log('1. Test cleanDraggedPath()...');
  const home = '/tmp/mock-home';
  assert.strictEqual(ui.cleanDraggedPath("'/Users/me/My\\ Keys/key.json'", home), '/Users/me/My Keys/key.json');
  assert.strictEqual(ui.cleanDraggedPath('"/tmp/test file.json"', home), '/tmp/test file.json');
  assert.strictEqual(ui.cleanDraggedPath('~/Downloads/sa.json', home), path.join(home, 'Downloads/sa.json'));
  console.log('   ✅ OK: percorsi drag-and-drop, apici e ~ ripuliti correttamente.');

  // Test 2: Credential validators
  console.log('2. Test validatori Service Account JSON & GA4 Property ID...');
  const badType = validateServiceAccountJson({ type: 'authorized_user', project_id: 'p', client_email: 'a@b.c', private_key: '-----BEGIN PRIVATE KEY-----\nX\n-----END PRIVATE KEY-----' });
  assert.strictEqual(badType.valid, false);

  const validSa = validateServiceAccountJson({
    type: 'service_account',
    project_id: 'my-seo-proj',
    client_email: 'mcp@my-seo-proj.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nABC123\n-----END PRIVATE KEY-----\n'
  });
  assert.strictEqual(validSa.valid, true);

  const ga4Meas = validateGa4PropertyId('G-12345ABCDE');
  assert.strictEqual(ga4Meas.valid, false);
  assert.strictEqual(ga4Meas.reason, 'measurementId');

  const ga4Ok = validateGa4PropertyId('123456789');
  assert.strictEqual(ga4Ok.valid, true);
  assert.strictEqual(ga4Ok.value, '123456789');

  const status = inspectCredentialsStatus({
    type: 'service_account',
    project_id: 'my-seo-proj',
    client_email: 'mcp@my-seo-proj.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nABC123\n-----END PRIVATE KEY-----\n',
    ga4_property_id: '123456789',
    google_api_key: 'YOUR_GOOGLE_CLOUD_API_KEY'
  });
  assert.strictEqual(status.hasServiceAccount, true);
  assert.strictEqual(status.hasGa4, true);
  assert.strictEqual(status.hasGoogleApiKey, false);
  console.log('   ✅ OK: validatori Service Account e GA4 Property ID funzionanti.');

  // Test 3: Environment auto-detection
  console.log('3. Test detectEnvironments() con directory simulate...');
  const mockEnvRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-detect-'));
  try {
    const mockHome = path.join(mockEnvRoot, 'home');
    const mockCwd = path.join(mockEnvRoot, 'project');
    fs.mkdirSync(path.join(mockHome, '.claude'), { recursive: true });
    fs.mkdirSync(path.join(mockHome, '.gemini', 'config'), { recursive: true });
    fs.mkdirSync(mockCwd, { recursive: true });

    const detected = detectEnvironments({
      homeDir: mockHome,
      cwd: mockCwd,
      pathEnv: '',
      checkApps: false
    });
    const byId = Object.fromEntries(detected.map(d => [d.id, d]));
    assert.strictEqual(byId.antigravity.detected, true);
    assert.strictEqual(byId.claude.detected, true);
    assert.strictEqual(byId.codex.detected, false);
    console.log('   ✅ OK: rilevati correttamente Antigravity e Claude Code (escluso Codex assente).');
  } finally {
    fs.rmSync(mockEnvRoot, { recursive: true, force: true });
  }

  // Test 4: Non-destructive JSON & TOML adapters (idempotency)
  console.log('4. Test adapter JSON (.mcp.json) & TOML (config.toml) idempotenti...');
  const mockAdapterDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-adapter-'));
  try {
    const mcpJsonPath = path.join(mockAdapterDir, '.mcp.json');
    fs.writeFileSync(mcpJsonPath, JSON.stringify({
      customField: 'keep-me',
      mcpServers: {
        'existing-server': { command: 'npx', args: ['existing-mcp'] }
      }
    }, null, 2), 'utf8');

    mergeJsonMcpConfig(mcpJsonPath, buildMcpServersMap('./.agents/plugins/seo-growth-specialist/runner.js'));
    const mergedJson = JSON.parse(fs.readFileSync(mcpJsonPath, 'utf8'));
    assert.strictEqual(mergedJson.customField, 'keep-me');
    assert.ok(mergedJson.mcpServers['existing-server'], 'Existing MCP server must be preserved');
    assert.ok(mergedJson.mcpServers['google-search-console'], 'GSC server must be added');
    assert.ok(mergedJson.mcpServers['seo-growth-tools'], 'seo-growth-tools must be added');

    const initialToml = [
      'model = "o3"',
      '',
      '[mcp_servers.other_tool]',
      'command = "npx"',
      'args = ["-y", "other-tool"]',
      '',
      '[mcp_servers.google-search-console]',
      'command = "old-node"',
      'args = ["old.js"]'
    ].join('\n');

    const firstToml = upsertCodexToml(initialToml, '/abs/path/runner.js');
    const secondToml = upsertCodexToml(firstToml, '/abs/path/runner.js');
    assert.strictEqual(firstToml, secondToml, 'TOML upsert must be idempotent');
    assert.ok(secondToml.includes('model = "o3"'), 'Unrelated top-level TOML key preserved');
    assert.ok(secondToml.includes('[mcp_servers.other_tool]'), 'Other MCP server preserved');
    assert.strictEqual(
      (secondToml.match(/\[mcp_servers\.google-search-console\]/g) || []).length,
      1,
      'Must replace legacy section without duplicates'
    );

    const adaptedAgent = adaptAgentForClaude('---\nname: seo\ndescription: "Test"\nmainAgent: true\nplugins:\n  - seo-growth-specialist\n---\n\n# Body\n');
    assert.ok(adaptedAgent.includes('name: seo'));
    assert.ok(!adaptedAgent.includes('mainAgent:'));
    assert.ok(adaptedAgent.includes('# Body'));
    console.log('   ✅ OK: merge JSON e TOML non distruttivi e idempotenti.');
  } finally {
    fs.rmSync(mockAdapterDir, { recursive: true, force: true });
  }

  // Test 5: End-to-end non-interactive CLI installation into temp project
  console.log('5. Test E2E CLI installation in progetto temporaneo (--project --env=all)...');
  const e2eProjDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-e2e-proj-'));
  const cliPath = path.resolve(__dirname, '../../../../bin/cli.js');
  try {
    const cliRes = spawnSync('node', [
      cliPath,
      '--lang=en',
      '--env=all',
      '--project',
      '--skip-install',
      '--skip-credentials',
      '--skip-verify'
    ], {
      cwd: e2eProjDir,
      encoding: 'utf8'
    });

    assert.strictEqual(cliRes.status, 0, `CLI exited with ${cliRes.status}:\n${cliRes.stdout}\n${cliRes.stderr}`);

    const installedPluginDir = path.join(e2eProjDir, '.agents', 'plugins', 'seo-growth-specialist');
    assert.ok(fs.existsSync(path.join(installedPluginDir, 'plugin.json')), 'plugin.json copied');
    assert.ok(fs.existsSync(path.join(installedPluginDir, 'runner.js')), 'runner.js copied');
    assert.ok(fs.existsSync(path.join(installedPluginDir, 'mcp_config.json')), 'mcp_config.json generated');
    assert.ok(fs.existsSync(path.join(installedPluginDir, 'credentials.json')), 'credentials.json initialized from template');

    // Verify source secrets were NOT leaked (must match template placeholders)
    const installedCreds = JSON.parse(fs.readFileSync(path.join(installedPluginDir, 'credentials.json'), 'utf8'));
    assert.strictEqual(installedCreds.project_id, 'your-gcp-project-id', 'Must initialize from template, never leak source credentials');

    // Verify Claude Code files
    assert.ok(fs.existsSync(path.join(e2eProjDir, '.mcp.json')), '.mcp.json created');
    assert.ok(fs.existsSync(path.join(e2eProjDir, '.claude', 'skills', 'seo-growth-specialist', 'SKILL.md')), 'Claude skill copied');
    assert.ok(fs.existsSync(path.join(e2eProjDir, '.claude', 'agents', 'seo.md')), 'Claude agent created');

    // Verify Codex CLI files
    assert.ok(fs.existsSync(path.join(e2eProjDir, '.codex', 'config.toml')), '.codex/config.toml created');
    assert.ok(fs.existsSync(path.join(e2eProjDir, '.agents', 'skills', 'seo-growth-specialist', 'SKILL.md')), 'Codex skill copied');

    console.log('   ✅ OK: installazione E2E multi-ambiente completata e isolata.');
  } finally {
    fs.rmSync(e2eProjDir, { recursive: true, force: true });
  }

  console.log('\n🎉 TUTTI I TEST DELL\'INSTALLER COMPLETATI CON SUCCESSO!\n');
}

runInstallerTests();
