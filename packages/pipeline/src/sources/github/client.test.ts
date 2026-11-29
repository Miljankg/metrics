import { describe, expect, it, vi } from 'vitest';
import { GithubClient } from './client.ts';

const page = {
  rateLimit: { cost: 2, remaining: 4990, resetAt: '2026-11-29T21:00:00Z' },
  repository: { pullRequests: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } },
};

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe('GithubClient', () => {
  it('sends the token and repository variables', async () => {
    const fetch = fakeFetch(200, { data: page });
    await new GithubClient({ token: 't0k', fetch }).pullRequestsPage('vitejs/vite', 'CUR');
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).authorization).toBe('bearer t0k');
    expect(JSON.parse(init.body as string).variables).toEqual({
      owner: 'vitejs',
      name: 'vite',
      first: 50,
      after: 'CUR',
    });
  });

  it('returns the page with its rate-limit information', async () => {
    const result = await new GithubClient({
      token: 't',
      fetch: fakeFetch(200, { data: page }),
    }).pullRequestsPage('vitejs/vite', null);
    expect(result.rateLimit.remaining).toBe(4990);
  });

  it('names the repository on HTTP, GraphQL and not-found errors', async () => {
    const call = (status: number, body: unknown) =>
      new GithubClient({ token: 't', fetch: fakeFetch(status, body) }).pullRequestsPage(
        'acme/nope',
        null,
      );
    await expect(call(401, { message: 'Bad credentials' })).rejects.toThrow(/401 for acme\/nope/);
    await expect(call(200, { errors: [{ message: 'boom' }] })).rejects.toThrow(/acme\/nope: boom/);
    await expect(call(200, { data: { ...page, repository: null } })).rejects.toThrow(
      /acme\/nope not found/,
    );
  });
});
