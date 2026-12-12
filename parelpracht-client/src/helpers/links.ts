export interface TextPart {
  text: string;
  isLink: boolean;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

function trimTrailingPunctuation(url: string): string {
  let result = url;
  while (/[.,;:!?'")\]}]$/.test(result)) {
    // Keep a closing bracket that belongs to the URL, like in /wiki/Pearl_(gem)
    if (result.endsWith(')') && result.split('(').length >= result.split(')').length) break;
    result = result.slice(0, -1);
  }
  return result;
}

export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(/\bhttps?:\/\/[^\s<>"]+/gi)) {
    const url = trimTrailingPunctuation(match[0]);
    if (!isValidHttpUrl(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index), isLink: false });
    parts.push({ text: url, isLink: true });
    end = match.index + url.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), isLink: false });
  return parts;
}
