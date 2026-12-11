// Server: load, memory, disk and uptime of the machine that runs the assistant.
// It also keeps a small history (data/server-history.json) for the chart.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteFileSync, readJsonStore } from '../storage.js';

export default {
  id: 'server',
  title: 'Server',
  icon: 'server',
  order: 40,
  ttl: 60,
  async load({ data }) {
    const load = os.loadavg()[0] / os.cpus().length * 100;
    const mem = (1 - os.freemem() / os.totalmem()) * 100;
    let disk = null;
    try {
      const s = fs.statfsSync('/');
      disk = (1 - s.bavail / s.blocks) * 100;
    } catch {}
    const file = path.join(data, 'server-history.json');
    const history = readJsonStore(file, []).filter(p => p.at > Date.now() - 86400000);
    history.push({ at: Date.now(), load: Math.round(load), mem: Math.round(mem) });
    atomicWriteFileSync(file, JSON.stringify(history.slice(-1440)));
    const tone = v => v > 90 ? 'bad' : v > 75 ? 'warn' : 'ok';
    return {
      summary: `CPU ${Math.round(load)}%, memory ${Math.round(mem)}%`,
      cards: [
        { type: 'stats', items: [
          { label: 'CPU load', value: `${Math.round(load)}%`, tone: tone(load) },
          { label: 'Memory', value: `${Math.round(mem)}%`, tone: tone(mem) },
          ...(disk == null ? [] : [{ label: 'Disk', value: `${Math.round(disk)}%`, tone: tone(disk) }]),
          { label: 'Up', value: `${Math.round(os.uptime() / 3600)} h` },
        ] },
        { type: 'line', title: 'Memory, last 24 hours (%)', series: history.map(p => ({
          label: new Date(p.at).toTimeString().slice(0, 5), value: p.mem })) },
      ],
    };
  },
};
