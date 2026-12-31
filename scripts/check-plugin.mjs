import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Optional arguments are the full V2 tools and editing capabilities, keyed by name.
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (path) => readFileSync(path, 'utf8');
const json = (path) => JSON.parse(read(path));
const source = join(root, 'plugins/infinite-canvas');
const version = json(join(source, '.codex-plugin/plugin.json')).version;
const guide = read(join(source, 'skills/canvas/SKILL.md'));
const names = (text) => new Set(text.match(/canvas_[a-z0-9_]+/g));
const catalog = names(guide.split('\n').filter(line => line.startsWith('|')).join('\n'));
const references = join(source, 'skills/canvas/references');
const files = readdirSync(references).filter(f => f.endsWith('.md')).sort();
assert.deepEqual(new Set([...guide.matchAll(/\]\(references\/([^)]+)\)/g)].map(m => m[1])), new Set(files));
assert.equal(catalog.size, 43);
const clients = [
  ['infinite-canvas', '.codex-plugin/plugin.json', '.mcp.json'],
  ['claude-code', '.claude-plugin/plugin.json', '.mcp.json'],
  ['antigravity', 'plugin.json', 'mcp_config.json'],
  ['workbuddy', '.workbuddy-plugin/plugin.json', 'mcp.json', '.mcp.json'],
];

function checkNames(path) {
  const text = read(path);
  for (const name of names(text)) assert(catalog.has(name), path + ' refers to ' + name);
  assert.equal(text.match(/^ *```/gm)?.length % 2 || 0, 0, path);
}

for (const [name, manifest, ...configs] of clients) {
  const dir = join(root, 'plugins', name);
  assert.equal(json(join(dir, manifest)).version, version, name);
  for (const config of configs) {
    const servers = Object.values(json(join(dir, config)).mcpServers);
    assert.deepEqual(servers.map(s => s.url), ['https://nuvhub.vip/mcp'], name);
  }
  const skill = name === 'workbuddy' ? 'nuv-canvas' : 'canvas';
  const folder = join(dir, 'skills', skill);
  assert.equal(read(join(folder, 'SKILL.md')), guide.replace('name: canvas\n', 'name: ' + skill + '\n'), name);
  assert.deepEqual(readdirSync(join(folder, 'references')).filter(f => f.endsWith('.md')).sort(), files);
  for (const file of files) {
    assert.equal(read(join(folder, 'references', file)), read(join(references, file)), name + '/' + file);
  }
  for (const file of ['README.md', 'skills/open-canvas/SKILL.md', 'skills/' + skill + '/SKILL.md']) checkNames(join(dir, file));
}

for (const file of ['.claude-plugin/marketplace.json', '.workbuddy-plugin/marketplace.json']) {
  assert.equal(json(join(root, file)).plugins.find(p => p.name === 'nuv-canvas').version, version);
}
assert.equal(json(join(root, 'plugins/workbuddy/connector-meta.json')).version, version);
checkNames(join(root, 'plugins/deepseek-harness/index.js'));

const [, , toolsFile, opsFile] = process.argv;
const tools = toolsFile && json(toolsFile);
const ops = opsFile && json(opsFile);
if (tools) assert.deepEqual(new Set(Object.keys(tools)), catalog);
if (ops) {
  assert.equal(Object.keys(ops).length, 34);
  for (const [name, operation] of Object.entries(ops)) {
    assert.equal(operation.operation, name);
    assert.equal(operation.tool, 'canvas_apply_ops');
    assert.equal(operation.schema.properties.type.const, name);
  }
}
function checkFields(example, schema, file) {
  for (const name of schema.required ?? []) assert(name in example, file + ' requires ' + name);
  for (const [name, value] of Object.entries(example)) {
    const field = schema.properties[name];
    assert(field, file + ' has an unknown field ' + name);
    if (field.enum) assert(field.enum.includes(value), file + ' has an unknown ' + name);
  }
}

let examples = 0;
for (const file of files) {
  const path = join(references, file);
  checkNames(path);
  for (const [, body] of read(path).matchAll(/```json\s*\n([\s\S]*?)```/g)) {
    const example = JSON.parse(body);
    examples++;
    if (tools && example.canvasId) {
      const name = ({
        'color-suite.md': example.ops ? 'apply_ops' : 'color_suite',
        'creative-apps.md': 'run_creative_app',
        'layer-decompose.md': 'decompose_image_layers',
        'scalable-editing.md': 'get_state',
        'scene3d-actions.md': 'scene3d',
        'video-subtitle-erasure.md': 'video_subtitle_erasure',
      })[file];
      assert(name, 'Specify the tool used by ' + file);
      checkFields(example, tools['canvas_' + name].inputSchema, file);
    }
    if (ops) {
      for (const op of example.ops ?? (example.type ? [example] : [])) checkFields(op, ops[op.type].schema, file);
    }
  }
}
console.log({ version, clients: clients.length, references: files.length, examples, tools: tools ? catalog.size : 'offline', operations: ops && Object.keys(ops).length });
