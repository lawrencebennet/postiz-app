// Ingress: PostContent.content in composer-array form is unwrapped before sanitizing.
jest.mock('isomorphic-dompurify', () => ({ __esModule: true, default: { sanitize: (x: string) => x, addHook: () => undefined } }));

import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { PostContent } from '@gitroom/nestjs-libraries/dtos/posts/create.post.dto';

describe('PostContent DTO transform', () => {
  const make = (content: unknown) => plainToInstance(PostContent, { content, image: [] }).content;

  it('unwraps a composer array before sanitizing', () => {
    expect(make('[{"content":"Ciao ✨","id":"","image":[]}]')).toBe(make('Ciao ✨'));
    expect(make('[{"content":"Ciao ✨","id":"","image":[]}]')).toBe('Ciao ✨');
    expect(make('\uFEFF[{"content":"Ciao ✨","id":"","image":[]}]')).toBe('Ciao ✨');
  });

  it('keeps ordinary content and legitimate JSON text as before', () => {
    expect(make('<p>Ciao</p>')).toBe('<p>Ciao</p>');
    expect(make('[Nuovo] reel')).toBe('[Nuovo] reel');
    expect(make('[{"content":"x","id":"1"}]')).toBe('[{"content":"x","id":"1"}]');
  });
});
