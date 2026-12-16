// Ingress: PostContent.content in composer-array form is unwrapped before sanitizing.
jest.mock('isomorphic-dompurify', () => ({ __esModule: true, default: { sanitize: (x: string) => x, addHook: () => undefined } }));

import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { PostContent } from '@gitroom/nestjs-libraries/dtos/posts/create.post.dto';

describe('PostContent DTO transform', () => {
  const make = (content: unknown) => plainToInstance(PostContent, { content, image: [] }).content;

  it('unwraps a composer array before sanitizing', () => {
    expect(make('[{"content":"Ciao ✨","id":""}]')).toContain('Ciao ✨');
    expect(make('[{"content":"Ciao ✨","id":""}]')).not.toContain('"content"');
  });

  it('keeps ordinary content as before', () => {
    expect(make('<p>Ciao</p>')).toContain('Ciao');
    expect(make('[Nuovo] reel')).toContain('[Nuovo] reel');
  });
});
