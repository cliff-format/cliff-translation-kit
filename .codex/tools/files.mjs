import * as fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import {requireThat} from './errors.mjs';
export {requireThat};

const ignored = new Set(['node_modules', 'vendor', 'dist', 'build', 'coverage', '__pycache__']);
const supported = /\.(cliff|mdx?)$/i;
const internalDoc = rel => /^readme\.md$/i.test(rel) || /^agents(?:\.override)?\.md$/i.test(path.posix.basename(rel));
export const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 20);

function safePart(name) {
  return name && name !== '.' && name !== '..' && !/[<>:"|?*\x00-\x1f]|[. ]$/.test(name)
    && !/^(?:CON|PRN|AUX|NUL|COM\d|LPT\d)(?:\.|$)/i.test(name);
}

export class Workspace {
  constructor(root) {
    this.root = fs.realpathSync(root);
  }

  // Check each component before reading. Permit relative dependencies within the root.
  locate(input, { base = '.', notes = false, create = false, directory = false } = {}) {
    requireThat(typeof input === 'string' && input && !/^(?:[\\/]|[a-z]:)/i.test(input),
      'Use a workspace-relative path.');
    const parts = base === '.' ? [] : base.split('/');
    for (const s of input.replaceAll('\\', '/').split('/')) {
      if (!s || s === '.') continue;
      if (s === '..') {
        requireThat(parts.length > 0, 'Path leaves the workspace.');
        parts.pop();
      } else {
        requireThat(safePart(s), 'Unsupported path component.');
        parts.push(s);
      }
    }
    let abs = this.root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].toLowerCase();
      requireThat((!part.startsWith('.') || (notes && part === '.translation'))
        && !ignored.has(part), 'Private or tooling path.');
      abs = path.join(abs, parts[i]);
      const info = fs.lstatSync(abs, { throwIfNoEntry: false });
      if (!info && create && i === parts.length - 1) continue;
      requireThat(info && !info.isSymbolicLink(), 'Missing path or link: ' + parts.slice(0, i + 1).join('/'));
      requireThat(path.relative(abs, fs.realpathSync(abs)) === '', 'Redirected paths are excluded.');
      if (i < parts.length - 1 || directory) requireThat(info.isDirectory(), 'Expected a directory.');
      else requireThat(info.isFile() && info.nlink === 1, 'Expected a regular, unshared file.');
    }
    const rel = parts.join('/') || '.';
    const qa = notes && /(?:^|\/)\.translation\/qa-[a-f0-9]{20}\.json$/.test(rel);
    requireThat(directory || qa || (supported.test(rel) && !internalDoc(rel)),
      'Expected a CLIFF, Markdown or MDX resource.');
    return { abs, rel };
  }

  *walk(folder = '.') {
    const {abs, rel} = this.locate(folder, {directory: true});
    const children = fs.readdirSync(abs, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of children) {
      const name = e.name.toLowerCase();
      if (e.isSymbolicLink() || name.startsWith('.') || ignored.has(name)) continue;
      const next = path.posix.join(rel, e.name);
      if (internalDoc(next)) continue;
      if (e.isDirectory()) yield* this.walk(next);
      else if (e.isFile() && supported.test(name)) yield next;
    }
  }

  read(file, options) {
    const entry = this.locate(file, options);
    const bytes = fs.readFileSync(entry.abs);
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    return { ...entry, text, revision: digest(bytes) };
  }

  // Stage next to the original, then check the on-disk revision again before the rename.
  save(name, original, updated, notes = false) {
    const {abs} = this.locate(name, {notes, create: !original});
    const temp = path.join(path.dirname(abs), '.cliff-' + randomUUID() + '.tmp');
    const fd = fs.openSync(temp, 'wx', original ? fs.statSync(abs).mode : 0o600);
    try {
      try {
        fs.writeFileSync(fd, updated, 'utf8');
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      if (original) {
        const current = this.read(name, {notes});
        requireThat(current.revision === original.revision, 'File changed. Read this file again.', 'STALE_BATCH');
        fs.renameSync(temp, abs);
      } else {
        // Exclusive creation also works where the host disallows hard links.
        fs.copyFileSync(temp, abs, fs.constants.COPYFILE_EXCL);
      }
    } finally {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
    const saved = this.read(name, {notes});
    requireThat(saved.text === updated, 'File changed after save. Re-read before continuing.', 'CHECK_SAVED');
    return saved;
  }

  // Sidecars share the same path and link checks as progress notes.
  record(folder, filename, create) {
    const dir = this.locate(folder, {directory:true});
    const sub = path.posix.join(dir.rel, '.translation');
    const rel = path.posix.join(sub, filename);
    const exists = fs.lstatSync(path.join(dir.abs, '.translation'), {throwIfNoEntry:false});
    if (!exists && !create) return {rel,old:null};
    if (!exists) fs.mkdirSync(path.join(dir.abs, '.translation'));
    this.locate(sub, {notes:true, directory:true});
    const {abs} = this.locate(rel, {notes:true, create:true});
    const old = fs.existsSync(abs) ? this.read(rel, {notes:true}) : null;
    return {rel,old};
  }

  notes(folder, name, append, offset = 0) {
    requireThat(/^[\p{L}\p{N}_-]{1,80}$/u.test(name), 'Choose a simple record name without extension.');
    const {rel,old} = this.record(folder,name+'.md',append!==undefined);
    const text = old?.text ?? '';
    if (append !== undefined) {
      const timestamp = new Date().toISOString();
      const note = append.replace(/^\d{4}-\d{2}-\d{2}[ \t]*\|[ \t]*/, '');
      requireThat(note.trim(), 'Supply a progress note.');
      const record = timestamp + ' | ' + note + '\n';
      const saved = this.save(rel, old, text + (text && !text.endsWith('\n') ? '\n' : '') + record, true);
      return {path:rel, revision:saved.revision, appended:true, timestamp};
    }
    let end = Math.min(text.length, offset+5000);
    if (end < text.length && /[\uD800-\uDBFF]/.test(text[end-1])) end--;
    return {path:rel, text:text.slice(offset,end), next:end<text.length ? end : null};
  }
}
