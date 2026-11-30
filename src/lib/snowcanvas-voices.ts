// ElevenLabs voices offered for SnowCanvas narration (host = v0, co-host = v1).
export interface ScVoice { id: string; label: string; gender: "male" | "female" }
export const SC_VOICES: ScVoice[] = [
  { id: "JoO1ffng9KCBCxnnHZ4C", label: "Mark Deprez (my voice)", gender: "male" },
  { id: "EXAVITQu4vr4xnSDxMaL", label: "Bella — female", gender: "female" },
  { id: "pNInz6obpgDQGcFmaJgB", label: "Adam — male", gender: "male" },
];
export const SC_DEFAULT_VOICES: [string, string] = [SC_VOICES[0].id, SC_VOICES[1].id];
