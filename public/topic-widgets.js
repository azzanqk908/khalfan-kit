window.createTopicWidgets = function({el: el, btn: btn, api: api, post: post, dialog: dialog, openThread: openThread, scrollEdges: scrollEdges, snack: snack, metricsPaused: metricsPaused, onTasksChanged: onTasksChanged, source: source}) {
 const finite = v => typeof v === "number" && Number.isFinite(v), num = (v, d = 0) => finite(v) ? v.toLocaleString("en-GB", {
  maximumFractionDigits: d
 }) : "No data";
 const svg = (tag, attrs = {}) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
 };
 const reduced = matchMedia("(prefers-reduced-motion: reduce)");
 let generation = 0, timer = null, request = null, active = null, paused = false, taskFilter = "open", taskAccount = "all", taskLimit = 20;
 const accountName = a => ({
  work: "Work email",
  gmail: "Gmail",
  whatsapp: "WhatsApp"
 }[a] || a);
 const person = name => String(name || "").replace(/\s*<[^>]+>\s*$/, "").replace(/^"(.*)"$/, "$1").trim() || name;
 const ago = at => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 6e4));
  return m < 1 ? "Just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.floor(m / 60) + "h ago" : Math.floor(m / 1440) + "d ago";
 };
 const localTime = (at, tz = window.KK_CONFIG.timeZone, options = {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
 }) => {
  if (at == null) return "No data";
  try {
   return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    ...options
   }).format(new Date(typeof at === "number" && at < 1e11 ? at * 1e3 : at));
  } catch {
   return "No data";
  }
 };
 function section(source, title, cls = "") {
  const n = el("section", "fn-section tw-section " + cls);
  n.dataset.source = source;
  if (title) n.append(el("h2", "", title));
  return n;
 }
 function weatherName(code) {
  if (code == null) return "Forecast unavailable";
  if (code === 0) return "Clear";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([ 45, 48 ].includes(code)) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67 || code >= 80 && code <= 82) return "Rain";
  if (code >= 71 && code <= 77 || [ 85, 86 ].includes(code)) return "Snow";
  if (code >= 95) return "Thunderstorms";
  return "Cloudy";
 }
 function weatherIconName(code, day = 1) {
  if (code === 0 || code === 1) return day === 0 ? "clear-night" : "clear-day";
  if (code === 2) return day === 0 ? "partly-cloudy-night" : "partly-cloudy-day";
  return {
   Fog: "fog",
   Drizzle: "drizzle",
   Rain: "rain",
   Snow: "snow",
   Thunderstorms: "thunderstorms"
  }[weatherName(code)] || "overcast";
 }
 function weatherIcon(code, day = 1, large = false) {
  const image = el("img", "tw-weather-icon" + (large ? " large" : ""));
  image.alt = weatherName(code);
  image.width = large ? 140 : 44;
  image.height = image.width;
  image.dataset.weatherIcon = weatherIconName(code, day);
  image.dataset.animated = large ? "1" : "0";
  image.src = "/icons/weather/" + (large && !reduced.matches ? "animated" : "static") + "/" + image.dataset.weatherIcon + ".svg";
  return image;
 }
 reduced.addEventListener?.("change", () => document.querySelectorAll('[data-animated="1"]').forEach(n => n.src = "/icons/weather/" + (reduced.matches ? "static" : "animated") + "/" + n.dataset.weatherIcon + ".svg"));
 function missing(n, text = "This forecast is unavailable right now.") {
  n.append(el("p", "fn-empty", text));
  return n;
 }
 function weatherCurrent(s, data) {
  const w = data.weather, n = section(s.source, "", "tw-weather-hero");
  if (!w) return missing(n);
  const backgrounds = {
   Clear: "sunny",
   "Mostly clear": "mostly",
   "Partly cloudy": "partly",
   Overcast: "overcast",
   Fog: "fog",
   Drizzle: "lightrain",
   Rain: "rain",
   Snow: "snow",
   Thunderstorms: "storm"
  };
  n.style.backgroundImage = `linear-gradient(110deg,rgba(5,35,45,.78),rgba(5,35,45,.28)),url('/icons/wx/wx-${backgrounds[weatherName(w.code)] || "cloudy"}.jpg')`;
  if (w.isDay === 0) n.classList.add("night");
  n.append(el("p", "tw-weather-place", data.place || "Current location"), el("p", "tw-weather-time", localTime(w.updatedAt, data.tz, {
   weekday: "long",
   day: "numeric",
   month: "short",
   hour: "2-digit",
   minute: "2-digit",
   hourCycle: "h23"
  })));
  const main = el("div", "tw-weather-main"), reading = el("div");
  reading.append(el("div", "tw-weather-temp", finite(w.temp) ? num(w.temp) + "°" : "No data"), el("h2", "tw-weather-desc", w.desc || weatherName(w.code)));
  main.append(reading, weatherIcon(w.code, w.isDay, true));
  n.append(main);
  n.append(el("p", "tw-weather-feels", "Feels like " + (finite(w.feels) ? num(w.feels) + "°" : "unavailable") + " · High " + (finite(w.hi) ? num(w.hi) + "°" : "unavailable") + " / Low " + (finite(w.lo) ? num(w.lo) + "°" : "unavailable")));
  const bottom = el("div", "tw-weather-summary");
  for (const [label, value] of [ [ "Rain chance", finite(w.rain) ? num(w.rain) + "%" : "No data" ], [ "Wind", finite(w.wind) ? num(w.wind) + " km/h" : "No data" ], [ "UV max today", num(w.uv) ] ]) {
   const item = el("div");
   item.append(el("span", "", label), el("strong", "", value));
   bottom.append(item);
  }
  n.append(bottom);
  if (Date.now() - Date.parse(w.updatedAt) > 2 * 36e5) n.append(el("p", "tw-weather-old", "Showing the last available forecast."));
  return n;
 }
 function weatherHourly(s, data) {
  const n = section(s.source, "Next 24 hours", "tw-hourly"), hours = data.data || [];
  if (!hours.length) return missing(n);
  n.append(el("p", "tw-caption", "Temperature and chance of rain"));
  const strip = el("div", "tw-hourly-scroll");
  strip.setAttribute("tabindex", "0");
  strip.setAttribute("aria-label", "Hourly forecast. Scroll horizontally for later hours.");
  const measured = hours.map(h => h.temp).filter(finite), lo = Math.min(...measured), hi = Math.max(...measured);
  const pointY = temp => 30.5 - (temp - lo) / (hi - lo || 1) * 24;
  const nowTemp = (source?.("weather.current")?.data || []).find(x => /^temperature/i.test(x.label || ""))?.value;
  for (const [i, h] of hours.entries()) {
   const isNow = Date.now() / 1e3 >= h.at && Date.now() / 1e3 - h.at < 3600, item = el("div", "tw-hour"), time = el("span", "tw-hour-time", isNow ? "Now" : localTime(h.at, data.tz)), temp = isNow && finite(nowTemp) ? nowTemp : h.temp;
   item.append(time, weatherIcon(h.code, h.isDay), el("strong", "tw-hour-temp", finite(temp) ? num(temp) + "°" : "No data"));
   const track = el("div", "tw-hour-track"), dot = el("span", "tw-hour-point");
   if (finite(h.temp)) {
    const next = hours[i + 1];
    if (finite(next?.temp)) {
     const line = svg("svg", {
      viewBox: "0 0 61 42",
      "aria-hidden": "true",
      class: "tw-hour-line"
     });
     line.append(svg("path", {
      d: `M30.5 ${pointY(h.temp)} L91.5 ${pointY(next.temp)}`
     }));
     track.append(line);
    }
    dot.style.bottom = 8 + (h.temp - lo) / (hi - lo || 1) * 24 + "px";
    track.append(dot);
   }
   item.append(track, el("span", "tw-hour-rain" + (h.rain >= 30 ? " likely" : ""), finite(h.rain) ? num(h.rain) + "%" : "No data"));
   strip.append(item);
  }
  n.append(strip);
  return n;
 }
 function weatherDaily(s, data) {
  const n = section(s.source, "7-day forecast", "tw-daily"), days = data.data || [];
  if (!days.length) return missing(n);
  const range = days.flatMap(d => [ d.high, d.low ]).filter(finite), low = Math.min(...range), high = Math.max(...range), span = high - low || 1;
  const dateOptions = {
   year: "numeric",
   month: "2-digit",
   day: "2-digit"
  }, today = localTime(Date.now(), data.tz, dateOptions);
  days.forEach(d => {
   const row = el("div", "tw-forecast-day"), label = el("div", "tw-day-name");
   label.append(el("strong", "", localTime(d.at, data.tz, dateOptions) === today ? "Today" : localTime(d.at, data.tz, {
    weekday: "short"
   })), el("span", d.rain >= 30 ? "likely" : "", finite(d.rain) ? num(d.rain) + "% rain" : "Rain unavailable"));
   row.append(label, weatherIcon(d.code), el("span", "tw-day-low", finite(d.low) ? num(d.low) + "°" : "·"));
   const bar = el("div", "tw-range");
   bar.setAttribute("aria-label", weatherName(d.code) + ", low " + num(d.low) + ", high " + num(d.high));
   if (finite(d.low) && finite(d.high)) {
    const fill = el("span");
    fill.style.left = (d.low - low) / span * 100 + "%";
    fill.style.width = Math.max(4, (d.high - d.low) / span * 100) + "%";
    bar.append(fill);
   }
   row.append(bar, el("strong", "tw-day-high", finite(d.high) ? num(d.high) + "°" : "·"));
   n.append(row);
  });
  n.append(el("p", "fn-note", "Forecast times follow " + (data.tz || "UTC").replaceAll("_", " ") + "."));
  return n;
 }
 function weatherDetails(s, data) {
  const n = el("div", "tw-weather-details");
  n.dataset.source = s.source;
  const w = data.weather;
  if (!w) return missing(n);
  const grid = el("div", "tw-detail-grid");
  function card(title, value, note) {
   const c = el("section", "fn-section tw-condition");
   c.append(el("h3", "", title), el("strong", "tw-condition-value", value));
   if (note) c.append(el("p", "tw-caption", note));
   grid.append(c);
   return c;
  }
  const uv = finite(w.currentUv) ? w.currentUv : w.uv, uvCard = card(finite(w.currentUv) ? "UV index now" : "UV index today", num(uv, 1), finite(uv) ? uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme" : "Unavailable");
  const uvBar = el("div", "tw-uv-bar");
  if (finite(uv)) {
   const marker = el("i");
   marker.style.left = Math.min(100, uv / 12 * 100) + "%";
   uvBar.append(marker);
  }
  uvCard.append(uvBar);
  const direction = finite(w.windDirection) ? [ "N", "NE", "E", "SE", "S", "SW", "W", "NW" ][Math.round(w.windDirection / 45) % 8] : null;
  const toward = finite(w.windDirection) ? [ "N", "NE", "E", "SE", "S", "SW", "W", "NW" ][(Math.round(w.windDirection / 45) + 4) % 8] : null;
  const wind = card("Wind", finite(w.wind) ? num(w.wind) + " km/h" : "No data", [ direction ? "From " + direction + " toward " + toward : "", finite(w.gusts) ? "Gusts " + num(w.gusts) + " km/h" : "" ].filter(Boolean).join(" · "));
  const compass = el("div", "tw-compass");
  compass.setAttribute("role", "img");
  compass.setAttribute("aria-label", direction ? "Wind blows from " + direction + " toward " + toward : "Wind direction unavailable");
  for (const point of [ "N", "E", "S", "W" ]) compass.append(el("span", "tw-compass-" + point.toLowerCase(), point));
  if (finite(w.windDirection)) {
   const needle = el("i", "tw-compass-needle");
   needle.style.transform = "rotate(" + (w.windDirection + 180) % 360 + "deg)";
   compass.append(needle);
  }
  wind.append(compass);
  const humidity = card("Humidity", finite(w.humidity) ? num(w.humidity) + "%" : "No data");
  card("Visibility", finite(w.visibility) ? num(w.visibility / 1e3, 1) + " km" : "No data", "Forecast visibility");
  card("Pressure", finite(w.pressure) ? num(w.pressure) + " hPa" : "No data", "At sea level");
  const cloud = card("Cloud cover", finite(w.cloudCover) ? num(w.cloudCover) + "%" : "No data");
  for (const [c, v] of [ [ humidity, w.humidity ], [ cloud, w.cloudCover ] ]) if (finite(v)) {
   const bar = el("div", "tw-condition-meter"), fill = el("span");
   fill.style.width = Math.max(0, Math.min(100, v)) + "%";
   bar.append(fill);
   c.append(bar);
  }
  n.append(grid);
  const sun = section("", "Sunrise & sunset", "tw-sun");
  delete sun.dataset.source;
  if (finite(w.sunrise) && finite(w.sunset) && w.sunset > w.sunrise) {
   const arc = svg("svg", {
    viewBox: "0 0 320 116",
    role: "img",
    "aria-label": "Daylight progress"
   });
   arc.append(svg("line", {
    x1: 20,
    y1: 96,
    x2: 300,
    y2: 96,
    class: "tw-sun-horizon"
   }), svg("path", {
    d: "M28 96 Q160 -55 292 96",
    class: "tw-sun-arc"
   }));
   const p = Math.max(0, Math.min(1, (Date.now() / 1e3 - w.sunrise) / (w.sunset - w.sunrise))), x = 28 + 264 * p, y = 96 - 302 * p * (1 - p);
   arc.append(svg("path", {
    d: `M28 96 Q${28 + 132 * p} ${96 - 151 * p} ${x} ${y}`,
    class: "tw-sun-progress"
   }), svg("circle", {
    cx: x,
    cy: y,
    r: 8,
    class: "tw-sun-position"
   }));
   sun.append(arc);
   const labels = el("div", "tw-sun-labels");
   for (const [label, at] of [ [ "Sunrise", w.sunrise ], [ "Sunset", w.sunset ] ]) {
    const v = el("div");
    v.append(el("span", "", label), el("strong", "", localTime(at, data.tz)));
    labels.append(v);
   }
   sun.append(labels, el("p", "tw-caption", Math.floor((w.sunset - w.sunrise) / 3600) + "h " + Math.round((w.sunset - w.sunrise) % 3600 / 60) + "m of daylight"));
   const until = (p === 0 ? w.sunrise : w.sunset) - Date.now() / 1e3, minutes = Math.ceil(until / 60);
   sun.append(el("p", "tw-sun-status", p === 1 ? "The sun has set" : (p === 0 ? "Sunrise" : "Sunset") + " in " + (minutes >= 60 ? Math.floor(minutes / 60) + "h " : "") + minutes % 60 + "m"));
  } else sun.append(el("p", "fn-empty", "Sunrise and sunset are unavailable for this forecast."));
  const credit = el("p", "tw-weather-credit");
  for (const [text, url] of [ [ "Forecast: Open-Meteo", "https://open-meteo.com/" ], [ "Icons: Meteocons", "https://github.com/basmilius/meteocons" ] ]) {
   const link = el("a", "", text);
   link.href = url;
   link.target = "_blank";
   link.rel = "noopener noreferrer";
   credit.append(link);
  }
  n.append(sun, credit);
  return n;
 }
 function graph(samples, keys, {min: min = 0, max: max = 100, unit: unit = "", label: label = "", scale: scale = 1} = {}) {
  const node = svg("svg", {
   viewBox: "0 0 320 112",
   role: "img",
   "aria-label": label + " in " + unit,
   class: "tw-graph"
  }), x0 = 46, y0 = 8, bottom = 88, right = 314;
  const first = samples[0]?.t, last = samples.at(-1)?.t, span = Math.max(1, (last || 0) - (first || 0)), y = v => bottom - (v - min) / (max - min || 1) * (bottom - y0);
  for (let i = 0; i < 3; i++) {
   const value = min + (max - min) * i / 2, lineY = y(value);
   node.append(svg("line", {
    x1: x0,
    y1: lineY,
    x2: right,
    y2: lineY,
    class: "tw-grid-line"
   }));
   const text = svg("text", {
    x: x0 - 6,
    y: lineY + 3,
    "text-anchor": "end",
    class: "tw-axis"
   });
   text.textContent = num(value, max < 10 ? 1 : 0) + (i === 2 ? " " + unit : "");
   node.append(text);
  }
  keys.forEach((key, index) => {
   let points = [], previous = null;
   const flush = () => {
    if (!points.length) return;
    const d = points.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
    if (index === 0) node.append(svg("path", {
     d: d + ` L${points.at(-1)[0]} ${bottom} L${points[0][0]} ${bottom} Z`,
     class: "tw-graph-area"
    }));
    node.append(svg("path", {
     d: d,
     class: "tw-graph-line" + (index ? " secondary" : ""),
     fill: "none"
    }));
    if (points.length === 1) node.append(svg("circle", {
     cx: points[0][0],
     cy: points[0][1],
     r: 2,
     class: "tw-graph-point"
    }));
    points = [];
   };
   for (const sample of samples) {
    const value = sample[key];
    if (!finite(value)) {
     flush();
     previous = null;
     continue;
    }
    if (previous != null && sample.t - previous >= 1e4) flush();
    points.push([ x0 + (sample.t - first) / span * (right - x0), y(Math.max(min, Math.min(max, value / scale))) ]);
    previous = sample.t;
   }
   flush();
  });
  for (const [time, x, anchor] of [ [ first, x0, "start" ], [ last, right, "end" ] ]) {
   const text = svg("text", {
    x: x,
    y: 108,
    "text-anchor": anchor,
    class: "tw-axis"
   });
   text.textContent = time ? localTime(time, undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
   }) : "";
   node.append(text);
  }
  return node;
 }
 function serversLive(s, data) {
  const n = el("div", "tw-server-live");
  n.dataset.source = s.source;
  const rt = data.telemetry || {}, samples = rt.samples || data.data || [], last = samples.at(-1) || {}, header = el("div", "tw-live-heading");
  const stale = !last.t || Date.now() - last.t > 15e3, minutes = Math.max(1, Math.round(((last.t || 0) - (samples[0]?.t || 0)) / 6e4));
  header.append(el("h2", "", "Resource history"), el("span", "tw-live-status" + (stale ? " stale" : ""), stale ? "Waiting for measurements" : "Live · last " + (minutes === 1 ? "minute" : minutes + " minutes")));
  n.append(header);
  const grid = el("div", "tw-server-grid");
  const percentScale = key => Math.min(100, Math.max(10, Math.ceil(Math.max(0, ...samples.map(x => x[key]).filter(finite)) * 1.25 / 10) * 10));
  const networkPeak = Math.max(0, ...samples.flatMap(x => [ x.rx, x.tx ]).filter(finite)), networkScale = networkPeak >= 1e6 ? 1e6 : 1e3, networkUnit = networkScale === 1e6 ? "MB/s" : "KB/s";
  const configs = [ {
   title: "CPU",
   keys: [ "cpu" ],
   unit: "%",
   value: finite(last.cpu) ? num(last.cpu, 1) + "%" : "Unavailable",
   max: percentScale("cpu"),
   note: finite(rt.cores) ? rt.cores + " logical cores" : "Core count unavailable"
  }, {
   title: "GPU",
   keys: [ "gpu" ],
   unit: "%",
   value: finite(last.gpu) ? num(last.gpu, 1) + "%" : "Unavailable",
   max: percentScale("gpu"),
   note: (last.gpu === 0 ? "Idle · " : "") + (rt.gpuName || "GPU data unavailable")
  }, {
   title: "Memory",
   keys: [ "mem" ],
   unit: "GB",
   value: finite(last.mem) ? num(last.mem / 1073741824, 1) + " GB" : "Unavailable",
   max: Math.ceil((rt.memTotal || 1073741824) / 1073741824 / 4) * 4,
   scale: 1073741824,
   note: finite(rt.memTotal) ? "of " + num(rt.memTotal / 1073741824, 1) + " GB" : "Capacity unavailable"
  }, {
   title: "Network",
   keys: [ "rx", "tx" ],
   unit: networkUnit,
   value: finite(last.rx) ? "↓ " + num(last.rx / networkScale, 1) + " " + networkUnit : "Unavailable",
   max: Math.max(1, networkPeak / networkScale) * 1.15,
   scale: networkScale,
   note: finite(last.tx) ? "↑ " + num(last.tx / networkScale, 1) + " " + networkUnit : "Upload unavailable"
  } ];
  for (const c of configs) {
   const card = section("", c.title, "tw-resource");
   delete card.dataset.source;
   card.append(el("strong", "tw-resource-value", c.value), el("p", "tw-caption", c.note));
   if (samples.some(x => c.keys.some(k => finite(x[k])))) card.append(graph(samples, c.keys, {
    ...c,
    label: c.title + " history"
   })); else card.append(el("p", "tw-graph-empty", "No measurements available"));
   if (c.keys.length === 2) {
    const legend = el("div", "tw-legend");
    legend.append(el("span", "", "Download"), el("span", "secondary", "Upload"));
    card.append(legend);
   }
   grid.append(card);
  }
  n.append(grid);
  n.append(topProcesses(rt));
  return n;
 }
 let procSort = "cpu";
 const procOpen = new Set;
 function topProcesses(rt) {
  const p = rt.procs, box = section("", "", "tw-procs");
  delete box.dataset.source;
  const head = el("div", "tw-procs-head");
  head.append(el("h2", "", "Top processes"));
  box.append(head);
  if (!p) {
   box.append(el("p", "fn-empty", "Process readings are unavailable."));
   return box;
  }
  const sort = procSort === "cpu" && !p.byCpu ? "mem" : procSort, switcher = el("div", "tw-procs-sort");
  switcher.setAttribute("role", "group");
  switcher.setAttribute("aria-label", "Sort processes by");
  for (const [key, label] of [ [ "cpu", "CPU" ], [ "mem", "Memory" ] ]) {
   const b = btn(label, () => {
    if (procSort === key) return;
    procSort = key;
    box.replaceWith(topProcesses(rt));
    document.querySelector('.tw-procs-sort button[data-key="' + key + '"]')?.focus({
     preventScroll: true
    });
   }, "tw-procs-switch");
   b.dataset.key = key;
   b.setAttribute("aria-pressed", String(sort === key));
   if (key === "cpu" && !p.byCpu) b.disabled = true;
   switcher.append(b);
  }
  head.append(switcher);
  const gb = v => v >= 1073741824 ? (v / 1073741824).toFixed(1) + " GB" : Math.round(v / 1048576) + " MB", kinds = {
   container: "Container",
   service: "Service",
   kernel: "Kernel",
   process: "Program"
  };
  const rows = [ ...new Map([ ...p.byCpu || [], ...p.byMem || [] ].map(r => [ r.name, r ])).values() ].sort((a, b) => b[sort] - a[sort]).slice(0, 6), top = Math.max(...rows.map(r => r[sort])) || 1;
  const table = el("div", "tw-procs-table"), cols = el("div", "tw-proc-row tw-procs-cols");
  cols.setAttribute("aria-hidden", "true");
  cols.append(el("span", "", "Name"), el("span", "", sort === "cpu" ? "CPU ▾" : "CPU"), el("span", "", sort === "mem" ? "Memory ▾" : "Memory"));
  table.append(cols);
  for (const r of rows) {
   const d = el("details", "tw-proc"), sum = el("summary", "tw-proc-row"), name = el("span", "tw-proc-name"), bar = el("i", "tw-proc-bar");
   bar.style.width = Math.max(2, r[sort] / top * 100) + "%";
   name.append(el("strong", "", r.name), bar);
   sum.append(name, el("span", "tw-proc-cpu" + (sort === "cpu" ? " sorted" : ""), p.byCpu ? r.cpu.toFixed(1) + "%" : "…"), el("span", "tw-proc-mem" + (sort === "mem" ? " sorted" : ""), gb(r.mem)));
   d.append(sum);
   d.append(el("p", "tw-caption tw-proc-parts", kinds[r.kind] + " · " + r.count + (r.count === 1 ? " process" : " processes") + (r.parts?.length ? ": " + r.parts.join(", ") : "")));
   d.open = procOpen.has(r.name);
   d.addEventListener("toggle", () => {
    if (d.open) procOpen.add(r.name); else procOpen.delete(r.name);
   });
   table.append(d);
  }
  box.append(table, el("p", "tw-caption tw-procs-foot", (p.byCpu ? "CPU: share of all " + (finite(rt.cores) ? rt.cores + " " : "") + "cores" : "Measuring CPU use") + " · " + num(p.processes) + " processes"));
  return box;
 }
 function diskUsage(s, data) {
  const n = section(s.source, s.title, "tw-disks");
  if (!data.data) return missing(n, "Disk readings are unavailable.");
  for (const r of data.data) {
   const d = r.detailData || {}, pct = finite(d.used) && finite(d.total) && d.total > 0 ? Math.max(0, Math.min(100, d.used / d.total * 100)) : null, item = el("div", "tw-meter-item"), head = el("div", "tw-meter-label");
   head.append(el("strong", "", r.title), el("span", "", pct == null ? "Unavailable" : num(pct) + "% used"));
   item.append(head);
   const meter = el("div", "tw-meter" + (pct > 90 ? " high" : ""));
   if (pct != null) {
    const fill = el("span");
    fill.style.width = pct + "%";
    meter.append(fill);
   }
   const divisor = d.total >= 1e12 ? 1e12 : 1e9, unit = d.total >= 1e12 ? " TB" : " GB";
   item.append(meter, el("p", "tw-caption", finite(d.total) && finite(d.used) ? num(d.used / divisor, 1) + " / " + num(d.total / divisor, 1) + unit : "No current reading"));
   n.append(item);
  }
  return n;
 }
 function serverUsage(s, data) {
  const n = section(s.source, s.title, "tw-usage");
  if (!data.data) return missing(n, "Usage readings are unavailable.");
  for (const r of data.data) {
   const item = el("div", "tw-meter-item"), head = el("div", "tw-meter-label");
   head.append(el("strong", "", r.title), el("span", "", r.value));
   item.append(head);
   const w = r.detailData;
   if (w && finite(w.utilization)) {
    const meter = el("div", "tw-meter"), fill = el("span");
    fill.style.width = Math.max(0, Math.min(100, w.utilization)) + "%";
    meter.append(fill);
    item.append(meter, el("p", "tw-caption", "Resets " + localTime(w.resetsAt, undefined, {
     weekday: "short",
     hour: "2-digit",
     minute: "2-digit",
     hourCycle: "h23"
    })));
   }
   n.append(item);
  }
  const activity = Object.entries(data.activity || {});
  if (activity.length) {
   n.append(el("h3", "tw-subheading", "Your messages this week"));
   const bars = el("div", "tw-activity"), max = Math.max(1, ...activity.map(([, v]) => v.user));
   for (const [date, value] of activity) {
    const col = el("div"), bar = el("i");
    bar.style.height = value.user / max * 65 + "px";
    col.append(el("strong", "", String(value.user)), bar, el("span", "", localTime(date + "T12:00:00Z", undefined, {
     weekday: "short"
    })));
    bars.append(col);
   }
   n.append(bars);
  }
  return n;
 }
 const taskBusy = new Set, taskFeedback = new Map, taskUndo = [];
 let taskRevision = 0;
 const TASK_ICONS = {
  check: "M5 12l4 4L19 6",
  box: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  clock: "M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  dismiss: "M6 6l12 12M6 18 18 6",
  restore: "M4 10a8 8 0 1 1 1 8M4 4v6h6",
  flag: "M5 21V4m0 0c5-5 9 5 14 0v10c-5 5-9-5-14 0",
  low: "m6 9 6 6 6-6",
  mail: "M3 6h18v12H3zM3 6l9 7 9-7",
  work: "M8 6V3h8v3M3 6h18v14H3zM3 11c6 4 12 4 18 0M10 12h4v3h-4z",
  whatsapp: "M21 11.5a9 9 0 0 1-13.4 7.8L3 21l1.7-4.6A9 9 0 1 1 21 11.5M8 7c0 4 2 6 6 7l2-2-3-1-1 1-2-2 1-1-1-3-2 1Z",
  filter: "M4 7h16M7 12h10M10 17h4",
  refresh: "M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18a8 8 0 0 1-13-3",
  info: "M12 11v6M12 7h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  open: "M14 3h7v7M21 3 12 12M10 4H4v16h16v-6"
 };
 function taskIcon(name, label) {
  const icon = svg("svg", {
   viewBox: "0 0 24 24",
   width: 20,
   height: 20,
   fill: "none",
   stroke: "currentColor",
   "stroke-width": name === "more" ? 3.5 : 1.7,
   "stroke-linecap": "round",
   "stroke-linejoin": "round"
  });
  icon.append(svg("path", {
   d: TASK_ICONS[name] || TASK_ICONS.info
  }));
  if (label) {
   icon.setAttribute("role", "img");
   icon.setAttribute("aria-label", label);
   const title = svg("title");
   title.textContent = label;
   icon.append(title);
  } else icon.setAttribute("aria-hidden", "true");
  return icon;
 }
 function taskIconButton(label, icon, fn, cls = "") {
  const b = btn("", fn, "quiet tw-task-icon " + cls);
  b.setAttribute("aria-label", label);
  b.title = label;
  if ([ "more", "filter", "info" ].includes(icon)) b.setAttribute("aria-haspopup", "dialog");
  b.append(taskIcon(icon));
  return b;
 }
 function taskMenuItem(menu, label, icon, fn, detail) {
  const b = btn("", fn, "tw-task-menu-item");
  b.append(taskIcon(icon));
  const text = el("span");
  text.append(el("span", "", label));
  if (detail) text.append(el("small", "", detail));
  b.append(text);
  menu.append(b);
  return b;
 }
 function taskDate(at) {
  return localTime(at, undefined, {
   day: "numeric",
   month: "short",
   hour: "2-digit",
   minute: "2-digit",
   hourCycle: "h23"
  });
 }
 function latestTasks() {
  return active?.sources["tasks.actions"];
 }
 function actionItems(s, data) {
  const n = section(s.source, "", "tw-tasks"), scan = data.scan || {}, items = data.data || [];
  n.dataset.kind = "records";
  const head = el("div", "tw-task-heading");
  head.append(el("h2", "", "Your next actions"));
  const info = taskIconButton("About your tasks", "info", () => taskCoverage(scan));
  head.append(info);
  const refresh = taskIconButton(scan.status === "running" ? "Checking conversations" : "Check for new tasks", "refresh", async () => {
   refresh.disabled = true;
   try {
    await post("/api/action-items/refresh", {});
    await refreshTasks();
   } catch (e) {
    snack(e.message);
    refresh.disabled = false;
   }
  });
  refresh.disabled = scan.status === "running";
  refresh.classList.toggle("is-checking", scan.status === "running");
  head.append(refresh);
  n.append(head);
  if (data.savedOnly) {
   n.append(el("p", "fn-empty", "Connect to load your email and WhatsApp actions."));
   return n;
  }
  const controls = el("div", "tw-task-controls"), view = el("select", "tw-task-view");
  view.setAttribute("aria-label", "Task view");
  for (const [value, label] of [ [ "open", "To do" ], [ "later", "Later" ], [ "snoozed", "Snoozed" ], [ "waiting", "Waiting" ], [ "handled", "Looks done" ], [ "older", "Older" ], [ "done", "Done" ], [ "dismissed", "Dismissed" ] ]) {
   const count = items.filter(t => (t.displayStatus || t.status) === value).length, option = el("option", "", label + (count ? " · " + count : ""));
   option.value = value;
   view.append(option);
  }
  view.value = taskFilter;
  view.onchange = () => {
   taskFilter = view.value;
   taskLimit = 20;
   replaceTasks(data, true);
  };
  controls.append(view);
  const source = taskIconButton("Filter task sources" + (taskAccount === "all" ? "" : ": " + accountName(taskAccount)), "filter", () => taskSources(data), "tw-task-source");
  if (taskAccount !== "all") source.append(el("span", "", accountName(taskAccount)));
  controls.append(source);
  n.append(controls);
  const filtered = items.filter(t => (t.displayStatus || t.status) === taskFilter && (taskAccount === "all" || t.account === taskAccount));
  if (!filtered.length) n.append(el("p", "fn-empty", scan.status === "running" ? "Checking your conversations for actions." : {
   open: "Nothing needs you right now. Less pressing tasks are under Later in the view menu.",
   later: "Nothing is queued behind your To do list.",
   handled: "Nothing to confirm. Tasks that look finished, but lack proof, wait here for your tick.",
   older: "Nothing has been filed here.",
   snoozed: "Snoozed tasks will wait here until you need them.",
   waiting: "Nothing waiting on others.",
   done: "Completed tasks will appear here.",
   dismissed: "Dismissed tasks will appear here."
  }[taskFilter] || "Nothing here yet."));
  for (const t of filtered.slice(0, taskLimit)) {
   const closed = [ "done", "dismissed" ].includes(t.status), row = el("article", "tw-task");
   row.dataset.taskId = t.id;
   const check = taskIconButton((closed ? "Restore task: " : "Complete task: ") + t.title, closed ? "restore" : "box", () => setTask(t, {
    status: closed ? "open" : "done"
   }), "tw-task-check");
   if (!closed) {
    check.setAttribute("role", "checkbox");
    check.setAttribute("aria-checked", "false");
   }
   row.append(check);
   const body = el("button", "tw-task-body");
   body.type = "button";
   body.setAttribute("aria-label", [ t.title, accountName(t.account), t.priority === "high" ? "High priority" : "", t.displayStatus === "snoozed" ? "Snoozed until " + taskDate(t.snoozedUntil) : t.dueDate ? "Due " + t.dueDate : "" ].filter(Boolean).join(". "));
   body.onclick = () => taskDetail(t);
   body.append(el("h3", "", t.title));
   const meta = el("div", "tw-task-meta");
   meta.append(taskIcon(t.account === "work" ? "work" : t.account === "whatsapp" ? "whatsapp" : "mail", accountName(t.account)));
   if ([ "open", "later", "waiting" ].includes(t.displayStatus) && t.priority !== "normal") {
    const priority = el("span", "tw-task-priority " + t.priority);
    priority.append(taskIcon(t.priority === "high" ? "flag" : "low", t.priority === "high" ? "High priority" : "Low priority"));
    meta.append(priority);
   }
   meta.append(el("span", "tw-task-person", person(t.thread?.name)));
   if (t.displayStatus === "snoozed") {
    const when = el("span", "tw-task-when");
    when.append(taskIcon("clock"), document.createTextNode(taskDate(t.snoozedUntil)));
    meta.append(when);
   } else if (t.dueDate && !closed && t.displayStatus !== "older") {
    const due = el("span", "tw-task-when" + (t.dueDate < new Intl.DateTimeFormat("en-CA", {
     timeZone: window.KK_CONFIG.timeZone
    }).format(new Date) ? " overdue" : ""));
    due.title = "Due " + t.dueDate;
    due.append(taskIcon("clock"), document.createTextNode(localTime(t.dueDate + "T12:00:00Z", "UTC", {
     day: "numeric",
     month: "short"
    })));
    meta.append(due);
   } else meta.append(el("span", "tw-task-age", ago(closed ? t.statusChangedAt || t.updatedAt || t.sourceAt : t.sourceAt)));
   body.append(meta);
   row.append(body, taskIconButton("Actions for " + t.title, "more", () => taskActions(t), "tw-task-more"));
   if (taskBusy.has(t.id)) {
    row.setAttribute("aria-busy", "true");
    row.querySelectorAll("button").forEach(b => b.disabled = true);
   }
   n.append(row);
  }
  if (filtered.length > taskLimit) n.append(btn("Show more · " + (filtered.length - taskLimit) + " remaining", () => {
   taskLimit += 30;
   replaceTasks(data, true);
  }, "quiet fn-more"));
  return n;
 }
 function taskSources(data) {
  const {d: d, body: body} = dialog("Task sources"), menu = el("div", "tw-task-menu");
  for (const [value, label] of [ [ "all", "All sources" ], [ "work", "Work email" ], [ "gmail", "Gmail" ], [ "whatsapp", "WhatsApp" ] ]) {
   const b = taskMenuItem(menu, label, value === "all" ? "filter" : value === "work" ? "work" : value === "gmail" ? "mail" : "whatsapp", () => {
    taskAccount = value;
    taskLimit = 20;
    d.close();
    replaceTasks(latestTasks() || data, true);
   });
   if (taskAccount === value) b.append(taskIcon("check", "Selected"));
  }
  body.append(menu);
 }
 function taskCoverage(scan) {
  const {body: body} = dialog("About your tasks");
  body.append(el("p", "fn-note", "To do is a short list: at most ten tasks that need you now, no more than two from one sender, sorted by priority, deadline and recent activity. Everything else that is still current waits under Later and moves up as you clear the list or a deadline nears. Tasks that look finished without proof wait under Looks done for your tick. Repeats, meetings already on your calendar, live household asks, short questions that go quiet, chatter and automated notices are filed under Older with the reason, and inactive tasks join them after 14 days. Only proof closes a task: a clear answer, a receipt or file, a signed or paid confirmation, or a booked meeting. Every hour Khalfan also checks each current task against what happened after it in every channel, including what you passed on to colleagues and your Claude sessions. It closes a task that is done or handed over, and dismisses one you said you will not or cannot do; the task keeps the evidence, and Restore brings it back. Use Move to To do or Still relevant on anything placed wrongly. Tap a task for its original message; use its ⋯ menu to snooze or dismiss it."), el("p", "fn-note", scan.lastSuccessAt ? "Last checked " + taskDate(scan.lastSuccessAt) + ". Checks run every 30 minutes." : "Your first conversation check is pending."));
  if ([ "failed", "partial", "interrupted" ].includes(scan.status)) body.append(el("p", "fn-note", scan.message || "Some conversations still need another check. Saved tasks are intact."));
  if (scan.missingAudio) body.append(el("p", "fn-note", scan.missingAudio + " voice notes do not have transcripts available."));
  for (const [account, source] of Object.entries(scan.sources || {})) body.append(el("p", "fn-note", accountName(account) + ": " + (source.ok ? "Connected." : "Could not read all messages.")));
  if (scan.remaining) body.append(el("p", "fn-note", scan.remaining + " more conversations are queued."));
  const check = scan.doneCheck;
  if (check?.finishedAt) body.append(el("p", "fn-note", check.status === "failed" ? "The last done check failed: " + (check.message || "it will try again next hour.") : "Done check " + taskDate(check.finishedAt) + ": " + (check.checked || 0) + " tasks checked, " + (check.closed || 0) + " closed, " + (check.likely || 0) + " moved to Looks done."));
 }
 function taskActions(t) {
  const {d: d, body: body} = dialog("Task actions");
  body.append(el("p", "tw-menu-title", t.title));
  const menu = el("div", "tw-task-menu"), closed = [ "done", "dismissed" ].includes(t.status), change = patch => {
   d.close();
   void setTask(t, patch);
  };
  if (t.displayStatus === "snoozed") taskMenuItem(menu, "Bring back now", "restore", () => change({
   snoozedUntil: null
  }), "Snoozed until " + taskDate(t.snoozedUntil));
  if (!closed) taskMenuItem(menu, t.displayStatus === "snoozed" ? "Change snooze" : "Snooze", "clock", () => {
   d.close();
   taskSnooze(t);
  });
  if ([ "older", "handled" ].includes(t.displayStatus)) taskMenuItem(menu, "Still relevant", "restore", () => change({
   reconfirm: true
  }), t.staleReason);
  if (t.displayStatus === "later") taskMenuItem(menu, "Move to To do", "restore", () => change({
   reconfirm: true
  }), "Keeps it on your short list for 14 days");
  taskMenuItem(menu, closed ? "Restore task" : "Mark done", closed ? "restore" : "check", () => change({
   status: closed ? "open" : "done"
  }));
  if (!closed) taskMenuItem(menu, "Dismiss", "dismiss", () => change({
   status: "dismissed"
  }));
  taskMenuItem(menu, "Priority", "flag", () => {
   d.close();
   taskPriority(t);
  }, t.manualImportance ? "Set by you: " + t.manualImportance : "Automatic: " + t.priority);
  taskMenuItem(menu, t.account === "whatsapp" ? "Open conversation" : "Open email", "open", () => {
   d.close();
   openThread(t.thread);
  });
  body.append(menu);
 }
 function taskPriority(t) {
  const {d: d, body: body} = dialog("Task priority"), menu = el("div", "tw-task-menu");
  for (const [value, label, icon] of [ [ null, "Automatic", "refresh" ], [ "high", "High", "flag" ], [ "normal", "Normal", "info" ], [ "low", "Low", "low" ] ]) {
   const b = taskMenuItem(menu, label, icon, () => {
    d.close();
    void setTask(t, {
     importance: value
    });
   });
   if ((t.manualImportance || null) === value) b.append(taskIcon("check", "Selected"));
  }
  body.append(menu);
 }
 function taskSnooze(t) {
  const {d: d, body: body} = dialog("Snooze task");
  body.append(el("p", "tw-menu-title", t.title));
  const menu = el("div", "tw-task-menu"), day = new Intl.DateTimeFormat("en-CA", {
   timeZone: window.KK_CONFIG.timeZone
  }).format(new Date), morning = days => Date.parse(day + "T09:00:00" + window.KK_CONFIG.offsetStr()) + days * 864e5;
  for (const [label, until] of [ [ "In 3 hours", Date.now() + 3 * 36e5 ], [ "Tomorrow morning", morning(1) ], [ "Next week", morning(7) ] ]) taskMenuItem(menu, label, "clock", () => {
   d.close();
   void setTask(t, {
    snoozedUntil: until
   });
  }, taskDate(until));
  taskMenuItem(menu, "Choose date and time", "clock", () => {
   menu.remove();
   const label = el("label", "fn-note", "Return to your list (local time)"), input = el("input", "fn-input");
   input.type = "datetime-local";
   input.setAttribute("aria-label", "Snooze until (local time)");
   const localInput = time => new Date(time + window.KK_CONFIG.tzOffsetMs()).toISOString().slice(0, 16);
   input.value = localInput(morning(1));
   input.min = localInput(Date.now() + 6e4);
   input.max = localInput(Date.now() + 364 * 864e5);
   label.append(input);
   const error = el("p", "fn-note");
   error.setAttribute("role", "alert");
   body.append(label, error, btn("Snooze", () => {
    const until = Date.parse(input.value + ":00" + window.KK_CONFIG.offsetStr());
    if (!input.checkValidity() || !Number.isFinite(until) || until <= Date.now()) {
     error.textContent = "Choose a future date and time.";
     return;
    }
    d.close();
    void setTask(t, {
     snoozedUntil: until
    });
   }, "primary"));
   input.focus();
  });
  body.append(menu);
 }
 function taskDetail(t) {
  const {d: d, body: body} = dialog(t.title), head = d.querySelector(".fn-dialog-head");
  head.insertBefore(taskIconButton("Task actions", "more", () => {
   d.close();
   taskActions(t);
  }), head.lastElementChild);
  body.append(el("p", "tw-caption", accountName(t.account) + " · " + (t.thread?.name || "")), el("p", "tw-caption", "Message: " + taskDate(t.sourceAt)), el("blockquote", "tw-task-quote", t.quote));
  if (t.displayStatus === "snoozed") body.append(el("p", "fn-note", "Snoozed until " + taskDate(t.snoozedUntil)));
  if (t.staleReason || t.listReason) body.append(el("p", "fn-note", t.staleReason || t.listReason));
  body.append(el("p", "fn-note", "Priority: " + (t.priority || "normal") + ". " + (t.priorityReason || "")));
  if (t.relevanceAt > t.sourceAt && t.relevanceQuote && t.relevanceQuote !== t.quote) body.append(el("p", "fn-note", "Latest task update: " + t.relevanceQuote));
  if (t.dueText) body.append(el("p", "fn-note", "Deadline in the message: " + t.dueText));
  if (t.resolution?.by === "checker") body.append(el("p", "fn-note", (t.status === "dismissed" ? "Dismissed by Khalfan: " : "Closed by Khalfan: ") + t.resolution.reason)); else if ([ "open", "waiting" ].includes(t.status) && t.doneCheck?.reason && t.doneCheck.verdict !== "done" && !/^Nothing has happened/.test(t.doneCheck.reason)) body.append(el("p", "fn-note", "Latest check: " + t.doneCheck.reason));
  if (t.resolutionQuote) body.append(el("p", "fn-note", "Completion evidence: " + t.resolutionQuote));
  const open = btn(t.account === "whatsapp" ? "Open conversation" : "Open email", () => {
   d.close();
   openThread(t.thread);
  }, "quiet tw-task-open");
  open.prepend(taskIcon("open"));
  body.append(open);
  return d;
 }
 async function openTask(id) {
  try {
   const result = await api("/api/action-items"), t = result.items.find(x => x.id === id);
   if (!t) {
    snack("That task is no longer in your list.");
    return;
   }
   taskFilter = t.displayStatus || t.status;
   taskAccount = "all";
   taskLimit = Math.max(20, result.items.filter(x => (x.displayStatus || x.status) === taskFilter).findIndex(x => x.id === id) + 1);
   const data = {
    data: result.items,
    scan: result.scan,
    savedOnly: false
   };
   if (active?.sources["tasks.actions"]) active.sources["tasks.actions"] = {
    ...active.sources["tasks.actions"],
    ...data
   };
   replaceTasks(data, true);
   taskDetail(t).addEventListener("close", () => taskRow(id)?.scrollIntoView({
    block: "center"
   }), {
    once: true
   });
  } catch (e) {
   snack("Could not open that task.");
  }
 }
 function updateTaskData(updated) {
  const data = latestTasks();
  if (data) data.data = data.data.map(t => t.id === updated.id ? updated : t);
 }
 function taskRow(id) {
  return [ ...document.querySelectorAll(".tw-task") ].find(n => n.dataset.taskId === id);
 }
 function showTaskUndo(entry) {
  snack(entry.message, "Undo", () => undoTask(entry), 1e4);
 }
 async function undoTask(entry) {
  if (taskBusy.has(entry.id)) return;
  taskBusy.add(entry.id);
  taskRevision++;
  try {
   const updated = await api("/api/action-items/" + entry.id, {
    method: "PATCH",
    headers: {
     "Content-Type": "application/json"
    },
    body: JSON.stringify({
     undoToken: entry.token
    })
   });
   taskRevision++;
   taskFeedback.delete(entry.id);
   updateTaskData(updated);
   onTasksChanged?.([ updated ]);
   taskUndo.splice(taskUndo.indexOf(entry), 1);
   const previous = taskUndo.at(-1);
   if (previous) showTaskUndo(previous); else snack("Undone. Task restored.");
   void refreshTasks().catch(() => {});
  } catch (e) {
   snack(e.message);
  } finally {
   taskBusy.delete(entry.id);
   if (latestTasks()) replaceTasks(latestTasks());
  }
 }
 async function setTask(task, patch) {
  if (taskBusy.has(task.id)) return;
  taskBusy.add(task.id);
  taskRevision++;
  const row = taskRow(task.id);
  if (row) {
   row.setAttribute("aria-busy", "true");
   row.querySelectorAll("button").forEach(b => b.disabled = true);
  }
  try {
   const updated = await api("/api/action-items/" + task.id, {
    method: "PATCH",
    headers: {
     "Content-Type": "application/json"
    },
    body: JSON.stringify(patch)
   });
   taskRevision++;
   updateTaskData(updated);
   onTasksChanged?.([ updated ]);
   const message = patch.status === "done" ? "Completed · moved to Done" : patch.status === "dismissed" ? "Dismissed · saved in Dismissed" : patch.snoozedUntil ? "Snoozed until " + taskDate(patch.snoozedUntil) : patch.snoozedUntil === null || patch.reconfirm ? "Back on your To do list" : Object.hasOwn(patch, "importance") ? "Priority updated" : "Task restored";
   if (updated.undoToken) {
    const entry = {
     id: task.id,
     token: updated.undoToken,
     message: message
    };
    for (let i = taskUndo.length - 1; i >= 0; i--) if (taskUndo[i].id === task.id) taskUndo.splice(i, 1);
    taskUndo.push(entry);
    if (taskUndo.length > 20) taskUndo.shift();
    showTaskUndo(entry);
   } else snack(message);
   if (row && ([ "done", "dismissed" ].includes(patch.status) || patch.snoozedUntil)) {
    taskFeedback.set(task.id, true);
    row.classList.add("is-saved");
    if (patch.status === "done") {
     row.classList.add("is-complete");
     const check = row.querySelector(".tw-task-check");
     check.replaceChildren(taskIcon("check"));
     check.setAttribute("aria-checked", "true");
    }
    const meta = row.querySelector(".tw-task-meta");
    meta.replaceChildren(el("span", "tw-task-saved", message));
    setTimeout(() => {
     taskFeedback.delete(task.id);
     if (latestTasks()) replaceTasks(latestTasks());
    }, 850);
   }
   void refreshTasks().catch(() => {});
  } catch (e) {
   snack("Could not save. " + e.message, "Retry", () => setTask(task, patch), 1e4);
  } finally {
   taskBusy.delete(task.id);
   if (latestTasks() && !taskFeedback.size) replaceTasks(latestTasks());
  }
 }
 function replaceTasks(data, force = false) {
  const current = document.querySelector(".tw-tasks");
  if (!current || !force && taskFeedback.size) return;
  const scroller = document.getElementById("content"), top = scroller?.getBoundingClientRect().top || 0, anchors = [ ...current.querySelectorAll(".tw-task") ].filter(n => n.getBoundingClientRect().top >= top).map(n => [ n.dataset.taskId, n.getBoundingClientRect().top ]);
  const focused = document.activeElement, focusId = focused?.closest(".tw-task")?.dataset.taskId, focusClass = focused?.classList.contains("tw-task-more") ? "tw-task-more" : "tw-task-check", viewFocus = focused?.classList.contains("tw-task-view");
  current.replaceWith(actionItems({
   source: "tasks.actions"
  }, data));
  if (!force && scroller) {
   for (const [id, y] of anchors) {
    const row = taskRow(id);
    if (row) {
     scroller.scrollTop += row.getBoundingClientRect().top - y;
     break;
    }
   }
  }
  if (focusId) (taskRow(focusId)?.querySelector("." + focusClass) || document.querySelector(".tw-task-check") || document.querySelector(".tw-task-view"))?.focus({
   preventScroll: true
  }); else if (viewFocus) document.querySelector(".tw-task-view")?.focus({
   preventScroll: true
  });
 }
 async function refreshTasks(signal) {
  const revision = taskRevision, result = await api("/api/action-items", signal ? {
   signal: signal
  } : undefined);
  if (revision !== taskRevision || taskBusy.size) return result;
  const data = {
   data: result.items,
   scan: result.scan,
   savedOnly: false
  };
  if (active?.sources["tasks.actions"]) active.sources["tasks.actions"] = {
   ...active.sources["tasks.actions"],
   ...data
  };
  replaceTasks(data);
  return result;
 }
 function leave() {
  generation++;
  clearTimeout(timer);
  request?.abort();
  request = null;
  active = null;
 }
 function activate(topic, model) {
  leave();
  active = {
   topic: topic,
   sources: model.sources
  };
  schedule(250);
 }
 function schedule(delay = 2500) {
  clearTimeout(timer);
  if (active && !document.hidden && !paused) timer = setTimeout(tick, delay);
 }
 async function tick() {
  if (!active || document.hidden || paused || document.body.dataset.screen !== "you") return;
  const current = generation, live = active.topic.sections.some(s => s.source === "servers.live"), tasks = active.topic.sections.some(s => s.source === "tasks.actions");
  request = new AbortController;
  try {
   if (live) {
    if (metricsPaused?.()) {
     const label = document.querySelector(".tw-live-status");
     if (label) label.textContent = "Paused on cellular";
    } else {
     const rt = await api("/api/dashboard/rt", {
      signal: request.signal
     });
     if (generation !== current) return;
     const data = {
      telemetry: rt,
      data: rt.samples
     };
     active.sources["servers.live"] = {
      ...active.sources["servers.live"],
      ...data
     };
     const old = document.querySelector(".tw-server-live");
     if (old) old.replaceWith(serversLive({
      source: "servers.live"
     }, data));
    }
   }
   if (tasks && !taskBusy.size && Date.now() >= (active.nextTaskAt || 0)) {
    const revision = taskRevision, result = await api("/api/action-items", {
     signal: request.signal
    });
    if (generation !== current || revision !== taskRevision) return;
    active.nextTaskAt = Date.now() + 1e4;
    const data = {
     data: result.items,
     scan: result.scan,
     savedOnly: false
    };
    active.sources["tasks.actions"] = {
     ...active.sources["tasks.actions"],
     ...data
    };
    const signature = JSON.stringify(result);
    if (active.tasksSignature !== signature) {
     replaceTasks(data);
     active.tasksSignature = signature;
    }
   }
  } catch (e) {
   if (generation !== current || e.name === "AbortError") return;
   const status = document.querySelector(".tw-live-status");
   if (status) {
    status.textContent = "Update unavailable · showing saved measurements";
    status.classList.add("stale");
   }
   if (tasks) {
    const status = document.querySelector(".tw-task-heading button");
    if (status) {
     status.title = "Update unavailable · showing saved tasks";
     status.setAttribute("aria-label", "Task status: update unavailable");
    }
   }
  } finally {
   if (generation === current) schedule(live ? 2500 : tasks ? 1e4 : 3e5);
  }
 }
 document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
   generation++;
   clearTimeout(timer);
   request?.abort();
  } else schedule(100);
 });
 document.addEventListener("pause", () => {
  paused = true;
  generation++;
  clearTimeout(timer);
  request?.abort();
 });
 document.addEventListener("resume", () => {
  paused = false;
  schedule(100);
 });
 window.Capacitor?.Plugins?.App?.addListener("appStateChange", ({isActive: isActive}) => {
  paused = !isActive;
  if (paused) {
   generation++;
   clearTimeout(timer);
   request?.abort();
  } else schedule(100);
 })?.catch?.(() => {});
 const renderers = {
  "weather.current": weatherCurrent,
  "weather.hourly": weatherHourly,
  "weather.forecast": weatherDaily,
  "weather.details": weatherDetails,
  "servers.live": serversLive,
  "servers.disks": diskUsage,
  "servers.usage": serverUsage,
  "tasks.actions": actionItems
 };
 return {
  render: (s, data) => renderers[s.source]?.(s, data),
  activate: activate,
  leave: leave,
  openTask: openTask,
  showView: view => {
   taskFilter = view;
   taskAccount = "all";
   taskLimit = 20;
  }
 };
};
