// Server measurements for the Servers topic: a 2 s sampler (CPU, memory, network, GPU when
// nvidia-smi exists), disks, containers and the top programs. A sustained load over the alert
// threshold in Settings sends one push, then waits 30 minutes.
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { asyncRoute } from './runtime-safety.js';
import { topProcesses } from './proc-top.js';

const INTERVAL = 2000, KEEP = 300;

function readMem() {
  try {
    const m = Object.fromEntries(fs.readFileSync('/proc/meminfo', 'utf8').split('\n').map(l => l.split(':')).filter(p => p.length === 2).map(([k, v]) => [k.trim(), parseInt(v, 10) * 1024]));
    return { total: m.MemTotal, used: m.MemTotal - (m.MemAvailable ?? m.MemFree) };
  } catch { return { total: os.totalmem(), used: os.totalmem() - os.freemem() }; }
}
function readTemp() {
  try {
    for (const zone of fs.readdirSync('/sys/class/thermal')) {
      if (!zone.startsWith('thermal_zone')) continue;
      const v = Number(fs.readFileSync(`/sys/class/thermal/${zone}/temp`, 'utf8')) / 1000;
      if (v > 0 && v < 130) return Math.round(v);
    }
  } catch {}
  return null;
}
function disks() {
  const paths = [['/', 'System'], ...String(process.env.EXTRA_DISKS || '').split(',').map(s => s.trim()).filter(Boolean).map(p => [p, p])];
  return paths.map(([p, label]) => {
    try { const s = fs.statfsSync(p); return { label, path: p, total: s.blocks * s.bsize, used: (s.blocks - s.bfree) * s.bsize }; } catch { return null; }
  }).filter(Boolean);
}
const run = (cmd, args) => new Promise(resolve => execFile(cmd, args, { timeout: 5000 }, (err, out) => resolve(err ? null : String(out))));
function defaultIface() {
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').slice(1).find(l => l.split('\t')[1] === '00000000');
    return line ? line.split('\t')[0] : null;
  } catch { return null; }
}

export function createServerStats({ notify, settings, chatStats = () => null }) {
  const router = express.Router();
  const iface = process.env.NET_IFACE || defaultIface();
  const rt = { samples: [], prevCpu: null, prevNet: null, gpu: null, watchedAt: 0, tick: 0, startedAt: Date.now(), lastAlertAt: 0 };
  let gpuBusy = false;
  const pollGpu = () => {
    if (gpuBusy) return;
    gpuBusy = true;
    execFile('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used,memory.total,name', '--format=csv,noheader,nounits'], { timeout: 3000 }, (err, out) => {
      gpuBusy = false;
      if (err) { rt.gpu = null; return; }
      const p = out.trim().split(',').map(s => s.trim());
      rt.gpu = { util: Number(p[0]), memUsed: Number(p[1]), memTotal: Number(p[2]), name: p[3] || null };
    });
  };
  const cpuTimes = () => {
    const n = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
    return { idle: n[3] + (n[4] || 0), total: n.reduce((a, b) => a + b, 0) };
  };
  const netBytes = () => {
    if (!iface) return null;
    try { return { rx: Number(fs.readFileSync(`/sys/class/net/${iface}/statistics/rx_bytes`, 'utf8')), tx: Number(fs.readFileSync(`/sys/class/net/${iface}/statistics/tx_bytes`, 'utf8')) }; }
    catch { return null; }
  };
  function sample() {
    rt.tick++;
    const now = Date.now();
    if (now - rt.watchedAt < 15000 || rt.tick % 30 === 0) pollGpu();
    let cpuPct = null;
    try {
      const cpu = cpuTimes();
      if (rt.prevCpu) { const dt = cpu.total - rt.prevCpu.total, di = cpu.idle - rt.prevCpu.idle; if (dt > 0) cpuPct = Math.min(100, Math.max(0, (1 - di / dt) * 100)); }
      rt.prevCpu = cpu;
    } catch {}
    const net = netBytes();
    let rx = null, tx = null;
    if (net && rt.prevNet) { const dt = (now - rt.prevNet.at) / 1000; if (dt > 0) { rx = Math.max(0, Math.round((net.rx - rt.prevNet.rx) / dt)); tx = Math.max(0, Math.round((net.tx - rt.prevNet.tx) / dt)); } }
    if (net) rt.prevNet = { ...net, at: now };
    rt.samples.push({ t: now, cpu: cpuPct == null ? null : Math.round(cpuPct * 10) / 10, gpu: rt.gpu ? rt.gpu.util : null, mem: readMem().used, rx, tx });
    if (rt.samples.length > KEEP) rt.samples = rt.samples.slice(-KEEP);
    const WINDOW = Math.ceil(5 * 60000 / INTERVAL);
    if (rt.samples.length >= WINDOW && now - rt.lastAlertAt > 30 * 60000) {
      const win = rt.samples.slice(-WINDOW);
      for (const key of ['cpu', 'gpu']) {
        const vals = win.map(s => s[key]).filter(v => v != null);
        if (vals.length < WINDOW * 0.8) continue;
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length, limit = settings().alertThreshold;
        if (avg >= limit) {
          rt.lastAlertAt = now;
          notify('Server alert', `${key.toUpperCase()} at ${Math.round(avg)}% for 5 minutes (threshold ${limit}%).`, { kind: 'alert', critical: avg >= 95 }).catch(() => {});
          break;
        }
      }
    }
  }
  const timer = setInterval(sample, INTERVAL); timer.unref?.();

  async function rtView(watch = true) {
    if (watch) rt.watchedAt = Date.now();
    const procs = await topProcesses().catch(() => null);
    return { interval: INTERVAL, memTotal: os.totalmem(), cores: os.cpus().length, gpuMemTotal: rt.gpu?.memTotal ?? null, gpuName: rt.gpu?.name ?? null, iface, startedAt: rt.startedAt, samples: rt.samples, procs };
  }
  let cache = { at: 0, data: null };
  async function dashboard() {
    if (Date.now() - cache.at < 30000 && cache.data) return cache.data;
    const docker = await run('docker', ['ps', '-q']);
    const data = {
      at: Date.now(),
      claude: { error: 'Plan usage is not tracked in this kit.' },
      khalfan: chatStats(),
      server: { host: os.hostname(), uptime: os.uptime(), load: os.loadavg(), cores: os.cpus().length, mem: readMem(), disks: disks(), docker: docker == null ? null : docker.trim().split('\n').filter(Boolean).length, temp: readTemp(), gpuTemp: null },
    };
    cache = { at: Date.now(), data };
    return data;
  }
  router.get('/dashboard', asyncRoute(async (req, res) => res.json(await dashboard())));
  router.get('/dashboard/rt', asyncRoute(async (req, res) => res.json(await rtView(req.query.watch !== '0'))));
  return { router, dashboard, rtView, stop: () => clearInterval(timer) };
}
