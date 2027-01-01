import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const source = fileURLToPath(new URL('../../../cliff-translation-kit.mjs', import.meta.url));

test('interactive single-file installer accepts piped input without arguments', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'cliff-interactive-'));
  t.after(() => rmSync(temp, {recursive:true, force:true, maxRetries:5}));
  const installer = join(temp, 'setup.mjs');
  const home = join(temp, 'test home');
  mkdirSync(home);
  const env = {...process.env, HOME:home, USERPROFILE:home};
  execFileSync(process.execPath, [source, 'build', installer], {cwd:temp, windowsHide:true, timeout:15000});

  function run(cwd, input, checks) {
    mkdirSync(cwd, {recursive:true});
    const result = spawnSync(process.execPath, [installer],
      {cwd, input, env, encoding:'utf8', windowsHide:true, timeout:20000});
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, 0, output);
    assert.match(output, /Interactive setup/);
    assert.match(output, /Choose one or more AI clients/);
    assert.equal(output.match(/Check passed/g)?.length ?? 0, checks, output);
    if (checks) {
      assert.match(output, /Choose a workspace directory/);
      assert.match(output, /Install and check local MCP services/);
      assert.match(output, /Launch from the workspace root/);
    } else {
      assert.match(output, /Installation canceled/);
    }
    return output;
  }

  await t.test('mixed keys and numbers deduplicate and install into a quoted Unicode path', () => {
    const cwd = join(temp, 'multi');
    const dir = join(cwd, '翻译 #1');
    const output = run(cwd, `1，dsh,4 opencode 6 1\r\n"${dir}"\r\n`, 4);
    assert.deepEqual(readdirSync(dir).sort(), ['.cliff', '.codex', '.dsh', '.opencode', 'projects']);
    assert.match(output, /dsh web --patch \.dsh\/cliff\.yml/);
    assert.match(output, /opencode --agent cliff/);
    assert.match(output, /config mcp|mcpServers/);
  });

  await t.test('unknown and conflicting selections reprompt before asking for a path', () => {
    const cwd = join(temp, 'retry');
    const output = run(cwd, '4 unknown\n2,3\n2\nworkspace\n', 1);
    assert.match(output, /Unknown selection: unknown/);
    assert.match(output, /Antigravity App and CLI share \.agents/);
    assert.deepEqual(readdirSync(cwd), ['workspace']);
    const dir = join(cwd, 'workspace');
    assert.deepEqual(readdirSync(dir).sort(), ['.agents', 'projects']);
    const agent = readFileSync(join(dir, '.agents/agents/cliff-translator.md'), 'utf8');
    assert.match(agent, /--profile=antigravity-app/);
    assert.match(output, /cliff-translator/);
  });

  await t.test('a conflict on the last platform leaves the entire first destination untouched', () => {
    const cwd = join(temp, 'conflict');
    const taken = join(cwd, 'existing');
    mkdirSync(join(taken, '.cliff'), {recursive:true});
    const settings = join(taken, '.cliff/settings.json');
    writeFileSync(settings, '{"keep":true}');
    const output = run(cwd, '3 6\nexisting\nfresh\n', 2);
    assert.deepEqual(readdirSync(taken), ['.cliff']);
    assert.deepEqual(readdirSync(join(taken, '.cliff')), ['settings.json']);
    assert.equal(readFileSync(settings, 'utf8'), '{"keep":true}');
    assert.deepEqual(readdirSync(join(cwd, 'fresh')).sort(), ['.agents', '.cliff', 'projects']);
    assert.match(output, /agy --agent cliff-translator/);
  });

  await t.test('the default workspace uses the home directory and preserves existing projects', () => {
    const cwd = join(temp, 'back');
    const dir = join(home, 'cliff-translate');
    const projects = join(dir, 'projects');
    mkdirSync(projects, {recursive:true});
    writeFileSync(join(projects, 'demo.md'), '# Draft\n');
    const output = run(cwd, '1\nb\n6\n\n', 1);
    assert.ok(output.split(/\r?\n/).includes('Default directory: ' + dir), output);
    assert.deepEqual(readdirSync(cwd), []);
    assert.deepEqual(readdirSync(dir).sort(), ['.cliff', 'projects']);
    assert.deepEqual(readdirSync(projects), ['demo.md']);
    assert.equal(readFileSync(join(projects, 'demo.md'), 'utf8'), '# Draft\n');
    assert.ok(output.includes(projects));
  });

  await t.test('a conflicting OpenCode config or invalid projects path blocks all writes', () => {
    const cwd = join(temp, 'unsafe');
    for (const file of ['opencode.json', 'opencode.jsonc', 'projects']) {
      const dir = join(cwd, file + '-dir');
      mkdirSync(dir, {recursive:true});
      writeFileSync(join(dir, file), 'keep');
      run(cwd, '1 5\n' + dir + '\nq\n', 0);
      assert.deepEqual(readdirSync(dir), [file]);
      assert.equal(readFileSync(join(dir, file), 'utf8'), 'keep');
    }
  });

  await t.test('Copilot and Grok reserve desktop and CLI files before writing anything', () => {
    const cwd = join(temp, 'hosts');
    for (const file of ['.github', '.mcp.json', '.cursor', '.grok']) {
      const dir = join(cwd, file + '-dir');
      mkdirSync(dir, {recursive:true});
      writeFileSync(join(dir, file), 'preserve');
      run(cwd, '1 copilot grok\n' + dir + '\nq\n', 0);
      assert.deepEqual(readdirSync(dir), [file]);
      assert.equal(readFileSync(join(dir, file), 'utf8'), 'preserve');
    }
    const output = run(cwd, '7 8 grok copilot\nshared\n', 2);
    assert.deepEqual(readdirSync(join(cwd, 'shared')).sort(), ['.cursor','.github','.grok','projects']);
    assert.match(output, /copilot --agent cliff-translator/);
    assert.match(output, /node \.grok\/launch\.mjs/);
  });

  await t.test('q and EOF at either prompt cancel without writing', () => {
    const cwd = join(temp, 'cancel');
    for (const input of ['q\n', '', '7\nq\n', '7\n']) {
      run(cwd, input, 0);
      assert.deepEqual(readdirSync(cwd), []);
    }
  });
});
