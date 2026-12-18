export interface CaptionLanguage {
  language: string;
  enabled: boolean;
}

export const DEFAULT_CAPTION_LANGUAGE: CaptionLanguage = { language: "en", enabled: true };

const languages = new Map<string, CaptionLanguage>();

export function getCaptionLanguage(userId: string): CaptionLanguage {
  return { ...DEFAULT_CAPTION_LANGUAGE, ...languages.get(userId) };
}

export function setCaptionLanguage(userId: string, patch: Partial<CaptionLanguage>): CaptionLanguage {
  const next = { ...getCaptionLanguage(userId), ...patch };
  languages.set(userId, next);
  return next;
}

export function clearCaptionLanguages(): void {
  languages.clear();
}
