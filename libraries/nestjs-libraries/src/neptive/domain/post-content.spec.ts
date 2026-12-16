import { unwrapComposerContent } from './post-content';

const REAL =
  '[{"content":"Duetto, luci e un salto che toglie il fiato. ✨","id":"","image":[{"id":"3d6c6590-7fa0-4e39-9702-a2a934061b11","path":"https://portal.neptive.com/uploads/auroraperf_ped2026_i04_gypsy_1.jpg","thumbnail":null,"alt":"x"}]}]';

describe('unwrapComposerContent', () => {
  it('unwraps the real production example', () => {
    expect(unwrapComposerContent(REAL)).toBe('Duetto, luci e un salto che toglie il fiato. ✨');
  });

  it('accepts an empty image array', () => {
    expect(unwrapComposerContent('[{"content":"caption","id":"","image":[]}]')).toBe('caption');
  });

  it('tolerates surrounding whitespace and keeps newlines / HTML of the caption', () => {
    expect(unwrapComposerContent(`  \n[{"content":"<p>a</p>\\n\\nb","id":"","image":[]}]\n`)).toBe('<p>a</p>\n\nb');
  });

  it('unwraps when the string starts with a BOM (with or without whitespace after it)', () => {
    expect(unwrapComposerContent('\uFEFF[{"content":"caption","id":"","image":[]}]')).toBe('caption');
    expect(unwrapComposerContent('\uFEFF \n[{"content":"caption","id":"","image":[]}]\n')).toBe('caption');
  });

  it('returns the original, BOM included, when a BOM string is not the composer form', () => {
    for (const value of ['\uFEFF[{"content":"x"}]', '\uFEFFCiao', '\uFEFF[{"content":"x"']) {
      expect(unwrapComposerContent(value)).toBe(value);
    }
  });

  it('returns an empty caption as is (still a string)', () => {
    expect(unwrapComposerContent('[{"content":"","id":"","image":[]}]')).toBe('');
  });

  it('uses only the first element of a multi-element array', () => {
    expect(unwrapComposerContent('[{"content":"first","image":[]},{"content":"second","image":[]}]')).toBe('first');
  });

  it.each([
    ['plain text', 'Ciao a tutti'],
    ['plain text starting like a list', '[Nuovo] reel in arrivo'],
    ['HTML', '<p>Ciao</p>'],
    ['invalid JSON', '[{"content":"x","image":[]'],
    ['empty array', '[]'],
    ['array of strings', '["a","b"]'],
    ['mixed array (object, string)', '[{"content":"a","image":[]},"b"]'],
    ['array with null', '[null]'],
    ['array of arrays', '[[{"content":"a","image":[]}]]'],
    ['single object in a string', '{"content":"a","image":[]}'],
    ['first element without content', '[{"id":"","image":[]},{"content":"b","image":[]}]'],
    ['content not a string', '[{"content":42,"image":[]}]'],
    ['content null', '[{"content":null,"image":[]}]'],
    ['empty string', ''],
  ])('leaves %s unchanged', (_name, value) => {
    expect(unwrapComposerContent(value)).toBe(value);
  });

  it.each([
    ['content only', '[{"content":"x"}]'],
    ['content and id, no image', '[{"content":"x","id":"1"}]'],
    ['image is null', '[{"content":"x","image":null}]'],
    ['image is a string', '[{"content":"x","image":"a.jpg"}]'],
    ['image is an object', '[{"content":"x","image":{}}]'],
  ])('leaves legitimate JSON text unchanged: %s', (_name, value) => {
    expect(unwrapComposerContent(value)).toBe(value);
  });

  it('leaves non-strings unchanged', () => {
    expect(unwrapComposerContent(null)).toBeNull();
    expect(unwrapComposerContent(undefined)).toBeUndefined();
    const arr = [{ content: 'a', image: [] }];
    expect(unwrapComposerContent(arr as any)).toBe(arr);
    const obj = { content: 'a', image: [] };
    expect(unwrapComposerContent(obj as any)).toBe(obj);
    expect(unwrapComposerContent(5 as any)).toBe(5);
  });

  it('is idempotent', () => {
    const once = unwrapComposerContent(REAL);
    expect(unwrapComposerContent(once)).toBe(once);
  });
});
