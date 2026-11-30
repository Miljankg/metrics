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
      first: 25,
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

  it('retries gateway errors with backoff, then gives up naming the repository', async () => {
    const sleep = vi.fn(async () => {});
    const flaky = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>504</html>', { status: 504 }))
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: page }), { status: 200 }));
    const result = await new GithubClient({ token: 't', fetch: flaky, sleep }).pullRequestsPage(
      'acme/web',
      null,
    );
    expect(result.rateLimit.remaining).toBe(4990);
    expect(sleep).toHaveBeenCalledTimes(2);

    const down = vi.fn(async () => new Response('<html>'.padEnd(5000, 'x'), { status: 504 }));
    const error = await new GithubClient({ token: 't', fetch: down, sleep })
      .pullRequestsPage('acme/web', null)
      .then(
        () => new Error('expected a failure'),
        (e: unknown) => e as Error,
      );
    expect(down).toHaveBeenCalledTimes(4);
    expect(error.message).toMatch(/^GitHub API 504 for acme\/web: /);
    expect(error.message.length).toBeLessThan(260);
  });

  it('does not retry client errors', async () => {
    const sleep = vi.fn(async () => {});
    const fetch = fakeFetch(401, { message: 'Bad credentials' });
    await expect(
      new GithubClient({ token: 't', fetch, sleep }).pullRequestsPage('acme/web', null),
    ).rejects.toThrow(/401/);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });
});
