// Which programs use the CPU and the memory, read from /proc. CPU is the share of the whole
// machine, measured between two snapshots. Memory is resident memory (RSS). Processes are grouped
// by a Docker container name, a systemd service name, or else the program name.
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';

const TICK = 100, PAGE = 4096; // CLK_TCK and PAGESIZE on most Linux machines
const INTERPRETERS = new Set(['node', 'python', 'python3', 'bash', 'sh', 'ruby', 'perl', 'php', 'deno', 'bun']);

const meta = new Map(); // `${pid}:${start}` -> { group, kind, label }
let containers = new Map(), containersAt = 0, prev = null;

function refreshContainers() {
  if (Date.now() - containersAt < 60000) return;
  containersAt = Date.now();
  execFile('docker', ['ps', '--no-trunc', '--format', '{{.ID}} {{.Names}}'], { timeout: 5000 }, (err, out) => {
    if (err) return;
    const map = new Map();
    for (const line of out.trim().split('\n')) { const [id, name] = line.split(' '); if (id && name) map.set(id, name); }
    containers = map;
    for (const [k, m] of meta) if (m.kind === 'container' && !m.named) meta.delete(k); // name them on the next read
  });
}

// The program a person would recognise: "node server.js" says more than "node".
export function processLabel(comm, argv) {
  if (!INTERPRETERS.has(comm) || argv.length < 2) return comm;
  let script = null;
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (['-c', '-e', '--eval', '-p'].includes(a)) return comm; // inline code, not a file
    if (a === '-m' && argv[i + 1]) return comm + ' -m ' + argv[i + 1].slice(0, 40);
    if (!a.startsWith('-')) { script = a; break; }
  }
  if (!script || /[\s"'(){};]/.test(script)) return comm;
  const parts = script.split('/').filter(Boolean);
  const tail = parts.length > 1 && /^(index|main|server|app|cli)\.\w+$/.test(parts.at(-1)) ? parts.slice(-2).join('/') : parts.at(-1);
  return comm + ' ' + (tail || script).slice(0, 40);
}

export function groupOf(cgroup, label, containerNames = containers) {
  const p = (cgroup.split('\n').find(l => l.startsWith('0::')) || '').slice(3).trim();
  const docker = p.match(/docker-([0-9a-f]{64})\.scope/) || p.match(/\/docker\/([0-9a-f]{64})/);
  if (docker) { const name = containerNames.get(docker[1]); return { group: name || 'container ' + docker[1].slice(0, 12), kind: 'container', named: !!name }; }
  const last = p.split('/').filter(Boolean).at(-1) || '';
  // cron and ssh only start other programs: name what they started, not the launcher.
  if (/^(cron|crond|anacron|ssh|sshd|atd)\.service$/.test(last)) return { group: label, kind: 'process' };
  if (last.endsWith('.service') && !/^user@\d+\.service$/.test(last)) return { group: last.replace(/\.service$/, ''), kind: 'service' };
  return { group: label, kind: 'process' };
}

async function snapshot() {
  refreshContainers();
  const pids = (await fs.readdir('/proc')).filter(n => /^\d+$/.test(n));
  const rows = await Promise.all(pids.map(async pid => {
    try {
      const stat = await fs.readFile(`/proc/${pid}/stat`, 'utf8');
      const close = stat.lastIndexOf(')'), comm = stat.slice(stat.indexOf('(') + 1, close), f = stat.slice(close + 2).split(' ');
      const ppid = Number(f[1]), ticks = Number(f[11]) + Number(f[12]), start = f[19], rss = Number(f[21]) * PAGE;
      const key = pid + ':' + start;
      let m = meta.get(key);
      if (!m) {
        if (pid === '2' || ppid === 2) m = { group: 'Linux kernel', kind: 'kernel', label: comm };
        else {
          const [cmd, cg] = await Promise.all([fs.readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => ''), fs.readFile(`/proc/${pid}/cgroup`, 'utf8').catch(() => '')]);
          const argv = cmd.split('\0').filter(Boolean), label = processLabel(comm, argv);
          m = { ...groupOf(cg, label), label };
        }
        meta.set(key, m);
      }
      return { key, ticks, rss, ...m };
    } catch { return null; } // the process ended while we read it
  }));
  const live = rows.filter(Boolean), seen = new Set(live.map(r => r.key));
  for (const k of meta.keys()) if (!seen.has(k)) meta.delete(k);
  return { at: Date.now(), rows: live };
}

function rank(cur, old, cores, limit) {
  const before = new Map((old?.rows || []).map(r => [r.key, r.ticks]));
  const secs = old ? (cur.at - old.at) / 1000 : 0;
  const groups = new Map();
  for (const r of cur.rows) {
    const g = groups.get(r.group) || { name: r.group, kind: r.kind, cpu: 0, mem: 0, count: 0, members: new Map() };
    const cpu = secs > 0 && before.has(r.key) ? Math.max(0, (r.ticks - before.get(r.key)) / TICK / secs / cores * 100) : 0;
    g.cpu += cpu; g.mem += r.rss; g.count++;
    const mm = g.members.get(r.label) || { label: r.label, cpu: 0, mem: 0, count: 0 };
    mm.cpu += cpu; mm.mem += r.rss; mm.count++; g.members.set(r.label, mm);
    groups.set(r.group, g);
  }
  const all = [...groups.values()];
  const view = (key) => all.filter(g => g[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, limit).map(g => ({
    name: g.name, kind: g.kind, cpu: Math.round(g.cpu * 10) / 10, mem: g.mem, count: g.count,
    // The programs inside the group that use the most, for the line under its name.
    parts: [...g.members.values()].sort((a, b) => b[key] - a[key]).slice(0, 3).map(m => m.label + (m.count > 1 ? ' ×' + m.count : '')),
  }));
  return { at: cur.at, windowS: Math.round(secs * 10) / 10, processes: cur.rows.length, byCpu: secs > 0 ? view('cpu') : null, byMem: view('mem') };
}

let busy = null, last = null;
// Fresh figures at most every few seconds. A cold call takes two snapshots one second apart,
// because CPU use needs a time window.
export async function topProcesses({ maxAgeMs = 4000, limit = 6 } = {}) {
  if (last && Date.now() - last.at < maxAgeMs) return last;
  if (busy) return busy;
  busy = (async () => {
    try {
      if (!prev || Date.now() - prev.at > 30000) { prev = await snapshot(); await new Promise(r => setTimeout(r, 1000)); }
      const cur = await snapshot();
      last = rank(cur, prev, os.cpus().length, limit);
      prev = cur;
      return last;
    } finally { busy = null; }
  })();
  return busy;
}
