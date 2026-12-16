/**
 * `Post.content` is the caption as the provider must receive it (plain text or the
 * editor's HTML). Rows loaded by SQL used to carry the "composer array" instead, a JSON
 * string `[{"content":"<caption>","id":"","image":[...]}]`, and the orchestrator sent the
 * whole JSON to Instagram / Facebook as the caption.
 *
 * Returns the caption of the first element when `content` is exactly that shape
 * (a string whose trimmed form starts with `[` and parses to a non-empty array of
 * objects, the first with a string `content`). Anything else comes back unchanged.
 * Only the first element is used: one Post row is one caption; the rest of a multi-element
 * array would be other posts of a thread, which live in their own rows.
 */
export function unwrapComposerContent<T>(content: T): T | string {
  if (typeof content !== 'string') {
    return content;
  }
  if (!content.trim().startsWith('[')) {
    return content;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return content;
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    !parsed.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))
  ) {
    return content;
  }
  const first = (parsed[0] as { content?: unknown }).content;
  return typeof first === 'string' ? first : content;
}
