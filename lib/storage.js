import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Rename on the same filesystem: readers see a complete old or new document.
export function atomicWriteFileSync(file, data, options) {
  const temp = path.join(path.dirname(file), `.${path.basename(file)}.${crypto.randomUUID()}.tmp`);
  let fd;
  try {
    fd = fs.openSync(temp, 'wx', 0o600);
    fs.writeFileSync(fd, data, options);
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd = undefined;
    if (file.endsWith('.json') && fs.existsSync(file)) {
      const previous = fs.readFileSync(file);
      try { JSON.parse(previous); atomicWriteFileSync(file + '.bak', previous); } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
    fs.renameSync(temp, file);
    const dir = fs.openSync(path.dirname(file), 'r');
    try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

export function readJsonStore(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    try {
      const recovered = JSON.parse(fs.readFileSync(file + '.bak', 'utf8'));
      console.warn(`Recovered ${path.basename(file)} from its last valid backup.`);
      return recovered;
    } catch {
      if (error.code === 'ENOENT') return fallback;
      throw new Error(`Cannot read ${path.basename(file)} or its backup; refusing to replace it with empty data.`);
    }
  }
}
