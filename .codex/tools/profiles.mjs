import {definitionsFor} from './schema.mjs';
import {terminology} from './standards.mjs';
import {lstatSync, readFileSync, readdirSync} from 'node:fs';

const available = readdirSync(new URL('./profiles/', import.meta.url))
  .filter(file => /^[a-z]+(?:-[a-z]+)*\.json$/.test(file))
  .map(file => file.slice(0,-5));

// A portable installation has exactly one profile. Source clients share one server entry.
export function selectProfile(args) {
  const selected = args.filter(arg => arg.startsWith('--profile='));
  if (selected.length > 1) throw new Error('Specify only one CLIFF profile.');
  const fallback = available.length === 1 ? available[0] :
    args.includes('--antigravity') ? 'antigravity-app' : args.includes('--compact') ? 'mcp' : 'codex';
  const name = selected.length ? selected[0].slice('--profile='.length) : fallback;
  if (!available.includes(name)) throw new Error('Unknown CLIFF profile: ' + name);
  return name;
}

export function promptFor(name) {
  if (!available.includes(name)) throw new Error('Unknown CLIFF profile: ' + name);
  const read = file => {
    const path = new URL('../' + file, import.meta.url);
    if (!lstatSync(path).isFile()) throw new Error('Expected a regular CLIFF prompt: ' + file);
    return readFileSync(path, 'utf8');
  };
  if (available.length === 1) return read('translator.md');
  const sections = [name, 'core', 'protocol'].map(id => read('prompts/' + id + '.md').trim());
  if (sections.some(section => !section)) throw new Error('Incomplete CLIFF prompt: ' + name);
  const [adapter, workflow, protocol] = sections;
  const parts = [adapter, workflow, terminology, protocol];
  // Restricted agents can construct lazy calls without general filesystem access.
  if (name === 'antigravity' || name === 'antigravity-app') {
    const signature = schema => {
      if (schema.items) return '[' + signature(schema.items) + ']';
      if (!schema.properties) return '';
      return '{' + Object.entries(schema.properties).map(([key, value]) =>
        key + (schema.required?.includes(key) ? '' : '?') + signature(value)).join(',') + '}';
    };
    const calls = definitionsFor(name).filter(tool => tool.name !== 'scan').map(tool => {
      const input = tool.inputSchema;
      if (tool.name === 'checkpoint') {
        for (const field of ['ticket', 'answer', ...(name === 'antigravity' ? ['run','cancel'] : [])])
          delete input.properties[field];
      }
      if (tool.name === 'apply' && name === 'antigravity') delete input.properties.native;
      return tool.name + signature(input);
    });
    parts.push('Lazy argument guide (? optional, [] array, cases use bare variable names): ' + calls.join(' '));
  }
  return parts.join('\n\n') + '\n';
}
