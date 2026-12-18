export type CaptionFontSize = "small" | "medium" | "large";
export type CaptionBackground = "black" | "semi-transparent" | "none";
export type CaptionTextColor = "white" | "yellow" | "green";

export interface CaptionStyle {
  font_size: CaptionFontSize;
  background: CaptionBackground;
  text_color: CaptionTextColor;
}

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
  font_size: "medium",
  background: "black",
  text_color: "white",
};

const styles = new Map<string, CaptionStyle>();

export function getCaptionStyle(userId: string): CaptionStyle {
  return { ...DEFAULT_CAPTION_STYLE, ...styles.get(userId) };
}

export function setCaptionStyle(userId: string, patch: Partial<CaptionStyle>): CaptionStyle {
  const next = { ...getCaptionStyle(userId), ...patch };
  styles.set(userId, next);
  return next;
}

export function clearCaptionStyles(): void {
  styles.clear();
}
