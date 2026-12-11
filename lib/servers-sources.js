// Extra figures for the servers.system hero, which draws meters against their limits.
// dash is /api/dashboard and rt is /api/dashboard/rt (live samples every two seconds).
const num = v => typeof v === 'number' && Number.isFinite(v);
export function serverDetail(dash, rt) {
  const s = dash?.server;
  if (!s) return {};
  const last = Array.isArray(rt?.samples) ? rt.samples.at(-1) : null;
  const memTotal = num(rt?.memTotal) ? rt.memTotal : num(s.mem?.total) ? s.mem.total : null;
  const memUsed = num(last?.mem) ? last.mem : num(s.mem?.used) ? s.mem.used : null;
  const system = (s.disks || []).find(d => d.path === '/') || s.disks?.[0] || null;
  return {
    detail: {
      host: s.host || null,
      uptimeS: num(s.uptime) ? Math.round(s.uptime) : null,
      cores: num(s.cores) ? s.cores : num(rt?.cores) ? rt.cores : null,
      load: Array.isArray(s.load) ? s.load.slice(0, 3).map(v => num(v) ? Math.round(v * 100) / 100 : null) : null,
      cpuPct: num(last?.cpu) ? last.cpu : null,
      memUsed, memTotal,
      gpuPct: num(last?.gpu) ? last.gpu : null, gpuName: rt?.gpuName || null,
      cpuTemp: num(s.temp) ? s.temp : null, gpuTemp: num(s.gpuTemp) ? s.gpuTemp : null,
      containers: num(s.docker) ? s.docker : null,
      disk: system && num(system.used) && num(system.total) ? { label: system.label || 'System', used: system.used, total: system.total } : null,
      sampledAt: num(last?.t) ? new Date(last.t).toISOString() : null,
    },
  };
}
