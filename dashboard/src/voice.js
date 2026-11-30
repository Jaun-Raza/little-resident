let speaking = false;
const listeners = new Set();

function setSpeaking(value) {
  speaking = value;
  listeners.forEach((fn) => fn(value));
}

export const isSpeaking = () => speaking;

export function onSpeaking(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const PREFERRED = [
  /(aria|jenny|sonia|libby|ava|emma).*natural/i,
  /natural|neural/i,
  /google uk english female/i,
  /samantha|zira|aria|jenny/i,
  /female/i
];

function pickVoice() {
  const voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));

  for (const pattern of PREFERRED) {
    const found = voices.find((v) => pattern.test(v.name));
    if (found) return found;
  }

  return voices[0] || null;
}

function clean(text) {
  return String(text)
    .replace(/https?:\/\/\S+/g, "link")
    .replace(/[*_`#>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function speak(text) {
  if (!("speechSynthesis" in window)) return;

  const spoken = clean(text);

  if (!spoken) return;

  speechSynthesis.cancel();

  const utter = new SpeechSynthesisUtterance(spoken);
  const voice = pickVoice();

  if (voice) utter.voice = voice;

  utter.rate = 0.98;
  utter.pitch = 1.05;
  utter.onstart = () => setSpeaking(true);
  utter.onend = () => setSpeaking(false);
  utter.onerror = () => setSpeaking(false);

  speechSynthesis.speak(utter);
}