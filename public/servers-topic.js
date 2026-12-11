"use strict";

(function() {
 window.KhalfanTopicPlugins = window.KhalfanTopicPlugins || [];
 window.KhalfanTopicPlugins.push(ctx => {
  const V = ctx.viz;
  if (!V) return null;
  const {el: el, fmt: fmt, finite: finite} = V;
  const GiB = 1073741824, GB = 1e9;
  const level = pct => pct >= 90 ? [ "critical", "Very high" ] : pct >= 75 ? [ "warn", "High" ] : [ "accent", "" ];
  const uptime = s => {
   if (!finite(s)) return "";
   const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
   return d >= 1 ? "up " + d + (d === 1 ? " day" : " days") : "up " + h + (h === 1 ? " hour" : " hours");
  };
  function gauge(label, pct, note) {
   const box = el("div", "sv-gauge");
   const [tone, word] = level(pct);
   box.append(V.ring({
    value: finite(pct) ? pct : 0,
    max: 100,
    size: 84,
    stroke: 8,
    tone: tone,
    text: finite(pct) ? fmt.num(pct) + "%" : "Not read",
    aria: label + (finite(pct) ? " " + fmt.num(pct) + "%" : " not read")
   }));
   box.append(el("span", "sv-gauge-label", label));
   box.append(el("span", "sv-gauge-note" + (word ? " high" : ""), word || note || ""));
   if (word && note) box.append(el("span", "sv-gauge-note", note));
   return box;
  }
  function system(s, data) {
   const m = Object.fromEntries((Array.isArray(data.data) ? data.data : []).map(x => [ x.label, x ]));
   const d = data.detail || {};
   const n = V.card(s, data, "hero sv-hero");
   n.append(el("h2", "", s.title));
   V.notice(n, data);
   if (data.data == null) {
    n.append(V.empty("The server figures could not be read right now."));
    return n;
   }
   const cores = d.cores ?? (parseInt(m["Load avg (1 min)"]?.note, 10) || null);
   n.append(el("p", "vz-sub", [ d.host || data.label, uptime(d.uptimeS), cores ? cores + " cores" : "" ].filter(Boolean).join(" · ")));
   const memTotal = d.memTotal ?? (finite(m["Memory total"]?.value) ? m["Memory total"].value * GiB : null);
   const memPct = finite(d.memUsed) && finite(memTotal) && memTotal > 0 ? d.memUsed / memTotal * 100 : null;
   const diskPct = d.disk ? d.disk.used / d.disk.total * 100 : null;
   const rings = el("div", "sv-rings");
   rings.append(gauge("CPU", finite(d.cpuPct) ? Math.round(d.cpuPct) : null, cores ? "Across " + cores + " cores" : ""), gauge("Memory", finite(memPct) ? Math.round(memPct) : null, finite(d.memUsed) && finite(memTotal) ? fmt.num(d.memUsed / GiB, 1) + " of " + fmt.num(memTotal / GiB, 1) + " GB" : ""), gauge(d.disk?.label === "System" || !d.disk ? "System disk" : d.disk.label, finite(diskPct) ? Math.round(diskPct) : null, d.disk ? fmt.num(d.disk.used / GB, 0) + " of " + fmt.num(d.disk.total / GB, 0) + " GB" : ""));
   n.append(rings);
   const cpuTemp = V.finite(m["CPU temp"]?.value) ? m["CPU temp"].value : d.cpuTemp, gpuTemp = d.gpuTemp;
   const temps = el("div", "vz-meters");
   const tempTone = t => t >= 80 ? "critical" : t >= 70 ? "warn" : "accent";
   if (finite(cpuTemp)) temps.append(V.meter({
    label: "CPU temperature",
    value: cpuTemp,
    max: 100,
    text: fmt.num(cpuTemp) + " °C" + (cpuTemp >= 80 ? ", hot" : ""),
    tone: tempTone(cpuTemp),
    mark: 80,
    sub: "The morning card warns from 80 °C."
   }));
   if (finite(gpuTemp)) temps.append(V.meter({
    label: "GPU temperature",
    value: gpuTemp,
    max: 100,
    text: fmt.num(gpuTemp) + " °C" + (gpuTemp >= 80 ? ", hot" : ""),
    tone: tempTone(gpuTemp),
    sub: [ d.gpuName, finite(d.gpuPct) ? "busy " + fmt.num(d.gpuPct) + "%" : "" ].filter(Boolean).join(" · ")
   }));
   if (temps.children.length) n.append(temps);
   const load = [ V.finite(m["Load avg (1 min)"]?.value) ? m["Load avg (1 min)"].value : d.load?.[0], d.load?.[1], d.load?.[2] ];
   const containers = finite(m["Containers"]?.value) ? m["Containers"].value : d.containers;
   n.append(V.stats([ {
    label: "Load average",
    value: finite(load[0]) ? fmt.dec(load[0], 2) : "Not read",
    quiet: !finite(load[0]),
    note: finite(load[1]) && finite(load[2]) ? "5 min " + fmt.dec(load[1], 2) + " · 15 min " + fmt.dec(load[2], 2) : "1 minute"
   }, {
    label: "Containers",
    value: finite(containers) ? fmt.num(containers) : "Not read",
    quiet: !finite(containers),
    note: "Running in Docker"
   } ]));
   return n;
  }
  return {
   render(s, data) {
    return s.source === "servers.system" ? system(s, data) : null;
   }
  };
 });
})();
