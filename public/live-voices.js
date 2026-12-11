export const LIVE_VOICES = [ {
 id: "meridian",
 label: "Meridian · masculine (default)"
}, {
 id: "vesper",
 label: "Vesper · masculine, British"
}, {
 id: "stone",
 label: "Stone · masculine, Irish"
}, {
 id: "ripple",
 label: "Ripple · masculine, Australian"
}, {
 id: "beacon",
 label: "Beacon · masculine, Filipino influence"
}, {
 id: "cinder",
 label: "Cinder · masculine, Southern U.S."
}, {
 id: "tempo",
 label: "Tempo · masculine, Brazilian Portuguese"
} ];

export const DEFAULT_LIVE_VOICE = "meridian";

export const isLiveVoice = value => LIVE_VOICES.some(voice => voice.id === value);
