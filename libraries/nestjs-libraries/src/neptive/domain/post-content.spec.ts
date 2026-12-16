import { unwrapComposerContent } from './post-content';

const REAL =
  '[{"content":"Duetto, luci e un salto che toglie il fiato. ✨","id":"","image":[{"id":"3d6c6590-7fa0-4e39-9702-a2a934061b11","path":"https://portal.neptive.com/uploads/auroraperf_ped2026_i04_gypsy_1.jpg","thumbnail":null,"alt":"x"}]}]';

describe('unwrapComposerContent', () => {
  it('unwraps the real production example', () => {
    expect(unwrapComposerContent(REAL)).toBe('Duetto, luci e un salto che toglie il fiato. ✨');
  });

  it('tolerates surrounding whitespace and keeps newlines / HTML of the caption', () => {
    expect(unwrapComposerContent(`  \n[{"content":"<p>a</p>\\n\\nb","id":""}]\n`)).toBe('<p>a</p>\n\nb');
  });

  it('returns an empty caption as is (still a string)', () => {
    expect(unwrapComposerContent('[{"content":"","id":""}]')).toBe('');
  });

  it('uses only the first element of a multi-element array', () => {
    expect(unwrapComposerContent('[{"content":"first"},{"content":"second"}]')).toBe('first');
  });

  it.each([
    ['plain text', 'Ciao a tutti'],
    ['plain text starting like a list', '[Nuovo] reel in arrivo'],
    ['HTML', '<p>Ciao</p>'],
    ['invalid JSON', '[{"content":"x"'],
    ['empty array', '[]'],
    ['array of strings', '["a","b"]'],
    ['mixed array (object, string)', '[{"content":"a"},"b"]'],
    ['array with null', '[null]'],
    ['array of arrays', '[[{"content":"a"}]]'],
    ['single object in a string', '{"content":"a"}'],
    ['first element without content', '[{"id":""},{"content":"b"}]'],
    ['content not a string', '[{"content":42}]'],
    ['content null', '[{"content":null}]'],
    ['empty string', ''],
  ])('leaves %s unchanged', (_name, value) => {
    expect(unwrapComposerContent(value)).toBe(value);
  });

  it('leaves non-strings unchanged', () => {
    expect(unwrapComposerContent(null)).toBeNull();
    expect(unwrapComposerContent(undefined)).toBeUndefined();
    const arr = [{ content: 'a' }];
    expect(unwrapComposerContent(arr as any)).toBe(arr);
    const obj = { content: 'a' };
    expect(unwrapComposerContent(obj as any)).toBe(obj);
    expect(unwrapComposerContent(5 as any)).toBe(5);
  });

  it('is idempotent', () => {
    const once = unwrapComposerContent(REAL);
    expect(unwrapComposerContent(once)).toBe(once);
  });
});
