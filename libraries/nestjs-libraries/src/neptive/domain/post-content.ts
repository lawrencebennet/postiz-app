/**
 * `Post.content` is the caption as the provider must receive it (plain text or the
 * editor's HTML). Rows loaded by SQL used to carry the "composer array" instead, a JSON
 * string `[{"content":"<caption>","id":"","image":[...]}]`, and the orchestrator sent the
 * whole JSON to Instagram / Facebook as the caption.
 *
 * Returns the caption of the first element only for the real composer shape: a string that,
 * trimmed (a leading BOM counts as whitespace for `trim`, and `JSON.parse` would reject it,
 * so the parse runs on the trimmed copy), is JSON for a non-empty array of objects, the first
 * with a string `content` AND an `image` key holding an array (possibly empty). Anything else
 * comes back unchanged, the original string (BOM included) intact: in particular legitimate
 * JSON text such as `[{"content":"x"}]` or `[{"content":"x","id":"1"}]` is not touched.
 * Only the first element is used: one Post row is one caption; the rest of a multi-element
 * array would be other posts of a thread, which live in their own rows.
 * Double-serialized strings and nested arrays are deliberately not decoded.
 */
export function unwrapComposerContent<T>(content: T): T | string {
  if (typeof content !== 'string') {
    return content;
  }
  const candidate = content.trim();
  if (!candidate.startsWith('[')) {
    return content;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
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
  const first = parsed[0] as { content?: unknown; image?: unknown };
  return typeof first.content === 'string' && Array.isArray(first.image) ? first.content : content;
}
