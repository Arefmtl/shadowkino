export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

/**
 * Returns English voices available in the user's browser/OS.
 */
export function getEnglishVoices(): VoiceOption[] {
  if (!isSpeechSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith("en"))
    .map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
    }));
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

/**
 * Speaks an English phrase or sentence using the browser's Web Speech API.
 */
export function speakEnglish(
  text: string,
  options: { voiceURI?: string; rate?: number } = {}
): void {
  if (!isSpeechSupported()) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = "en-US";
  utterance.rate = options.rate ?? 0.95;

  if (options.voiceURI) {
    const match = window.speechSynthesis
      .getVoices()
      .find((v) => v.voiceURI === options.voiceURI);
    if (match) {
      utterance.voice = match;
      utterance.lang = match.lang;
    }
  }

  window.speechSynthesis.speak(utterance);
}
