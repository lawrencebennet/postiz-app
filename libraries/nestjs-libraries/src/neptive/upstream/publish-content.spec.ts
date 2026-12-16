// A Post.content in the composer-array form must reach the provider as plain text.
// Drives the real PostActivity.postSocial / postComment and the real PostsService.updateTags
// and stripHtmlValidation; fakes: repository, integration manager (the provider records the
// messages it receives), integration/subscription/temporal services.
jest.mock('@gitroom/nestjs-libraries/database/prisma/posts/posts.repository', () => ({ PostsRepository: class {} }));
jest.mock('@gitroom/nestjs-libraries/integrations/integration.manager', () => ({ IntegrationManager: class {} }));
jest.mock('@gitroom/nestjs-libraries/database/prisma/integrations/integration.service', () => ({
  IntegrationService: class {},
}));
jest.mock('@gitroom/nestjs-libraries/database/prisma/media/media.service', () => ({ MediaService: class {} }));
jest.mock('@gitroom/nestjs-libraries/short-linking/short.link.service', () => ({ ShortLinkService: class {} }));
jest.mock('@gitroom/nestjs-libraries/openai/openai.service', () => ({ OpenaiService: class {} }));
jest.mock('@gitroom/nestjs-libraries/integrations/refresh.integration.service', () => ({
  RefreshIntegrationService: class {},
}));
jest.mock('@gitroom/nestjs-libraries/integrations/social.abstract', () => ({
  RefreshToken: class {},
  BadBody: class {},
  Disconnect: class {},
  PublishedWithError: class {},
}));
jest.mock('@gitroom/nestjs-libraries/upload/upload.factory', () => ({
  UploadFactory: { createStorage: () => ({}) },
}));
jest.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({ ioRedis: {} }));
jest.mock('@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher', () => ({
  getSsrfSafeAxios: () => ({}),
  getSsrfSafeDispatcher: () => ({}),
}));
jest.mock('@gitroom/helpers/utils/posts.list.minify', () => ({ minifyPostsList: (x: unknown) => x, minifyPosts: (x: unknown) => x }));
jest.mock('@gitroom/nestjs-libraries/database/prisma/webhooks/webhooks.service', () => ({ WebhooksService: class {} }));
jest.mock('@gitroom/nestjs-libraries/database/prisma/notifications/notification.service', () => ({
  NotificationService: class {},
}));
jest.mock('@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service', () => ({
  SubscriptionService: class {},
}));
jest.mock('@gitroom/nestjs-libraries/temporal/temporal.heartbeat', () => ({
  setHeartbeatDetails: () => undefined,
  withHeartbeat: (fn: () => unknown) => fn(),
}));
jest.mock('@gitroom/nestjs-libraries/temporal/temporal.search.attribute', () => ({ organizationId: {}, postId: {} }));
jest.mock('@gitroom/helpers/utils/timer', () => ({ timer: async () => undefined }));
jest.mock('@sentry/nestjs', () => ({}));
jest.mock('isomorphic-dompurify', () => ({ __esModule: true, default: { sanitize: (x: string) => x, addHook: () => undefined } }));
jest.mock('sharp', () => () => ({}));
jest.mock('nestjs-temporal-core', () => ({
  TemporalService: class {},
  Activity: () => () => undefined,
  ActivityMethod: () => () => undefined,
}));
jest.mock('@temporalio/common', () => ({ TypedSearchAttributes: class {} }));

import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { PostActivity } from '../../../../../apps/orchestrator/src/activities/post.activity';

const CAPTION = 'Duetto, luci e un salto che toglie il fiato. ✨';
const ARRAY_FORM = JSON.stringify([
  { content: CAPTION, id: '', image: [{ id: 'x', path: 'https://portal.neptive.com/uploads/a.jpg', thumbnail: null, alt: 'x' }] },
]);

function row(id: string, content: string): any {
  return { id, content, settings: '{}', image: '[]', state: 'QUEUE' };
}

function setup() {
  const sent: { post: any[]; comment: any[]; pending: any[] } = { post: [], comment: [], pending: [] };
  const provider = {
    editor: 'normal',
    mentionFormat: undefined,
    postPending: jest.fn(async (_i: string, _t: string, posts: any[]) => {
      sent.pending.push(...posts.map((p) => p.message));
      return posts.map((p) => ({ id: p.id, postId: 'p', releaseURL: 'u', status: 'ok' }));
    }),
    post: jest.fn(async (_i: string, _t: string, posts: any[]) => {
      sent.post.push(...posts.map((p) => p.message));
      return posts.map((p) => ({ id: p.id, postId: 'p', releaseURL: 'u', status: 'ok' }));
    }),
    comment: jest.fn(async (_i: string, _p: string, _l: string, _t: string, posts: any[]) => {
      sent.comment.push(...posts.map((p) => p.message));
      return posts.map((p) => ({ id: p.id, postId: 'c', releaseURL: 'u', status: 'ok' }));
    }),
  };
  const repository = { getPostUrls: jest.fn(async () => []) };
  const postsService = new PostsService(repository as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  (postsService as any).updateMedia = async () => [];
  const activity = new PostActivity(
    postsService,
    {} as any,
    { getSocialIntegration: () => provider } as any,
    { decryptTokens: async (i: any) => i } as any,
    {} as any,
    {} as any,
    { client: { getRawClient: () => ({ workflow: { start: async () => undefined } }) } } as any,
    {} as any
  );
  const integration: any = { id: 'i1', organizationId: 'o1', providerIdentifier: 'instagram', internalId: 'int', token: 't' };
  return { activity, integration, sent, provider };
}

describe('publish path: Post.content in composer-array form reaches the provider as plain text', () => {
  it('postSocial: root post', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', ARRAY_FORM)]);
    expect(sent.post).toEqual([CAPTION]);
  });

  it('postSocial: root and thread comments, each unwrapped', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', ARRAY_FORM), row('p2', '[{"content":"risposta","id":"","image":[]}]')]);
    expect(sent.post).toEqual([CAPTION, 'risposta']);
  });

  it('postSocialPending: root post and thread comment reach postPending unwrapped', async () => {
    const { activity, integration, sent, provider } = setup();
    await activity.postSocialPending(integration, [row('p1', ARRAY_FORM), row('p2', '[{"content":"risposta","id":"","image":[]}]')]);
    expect(provider.postPending).toHaveBeenCalledTimes(1);
    expect(provider.post).not.toHaveBeenCalled();
    expect(sent.pending).toEqual([CAPTION, 'risposta']);
  });

  it('a BOM-prefixed composer array is unwrapped on the way to the provider', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', '\uFEFF' + ARRAY_FORM)]);
    expect(sent.post).toEqual([CAPTION]);
  });

  it('legitimate JSON text without an image array is published as written', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', '[{"content":"x","id":"1"}]')]);
    expect(sent.post).toEqual(['[{"content":"x","id":"1"}]']);
  });

  it('postComment: comment posts', async () => {
    const { activity, integration, sent } = setup();
    await activity.postComment(integration, 'p1', 'last', [row('p2', '[{"content":"risposta","id":"","image":[]}]')]);
    expect(sent.comment).toEqual(['risposta']);
  });

  it('plain text and HTML posts are unchanged', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', 'Ciao a tutti'), row('p2', '[Nuovo] reel')]);
    expect(sent.post).toEqual(['Ciao a tutti', '[Nuovo] reel']);
  });

  it('unwraps before the (post:id) tag replacement', async () => {
    const { activity, integration, sent } = setup();
    await activity.postSocial(integration, [row('p1', '[{"content":"vedi (post:abc)","id":"","image":[]}]')]);
    expect(sent.post).toEqual(['vedi ']);
  });
});
