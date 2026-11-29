import { PULL_REQUESTS_QUERY, type PullRequestsPage } from './query.ts';

export interface GithubClientOptions {
  token: string;
  fetch?: typeof fetch;
  endpoint?: string;
}

/** Minimal GitHub GraphQL client over fetch; errors name the repository they concern. */
export class GithubClient {
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly endpoint: string;

  constructor(options: GithubClientOptions) {
    this.token = options.token;
    this.fetchImpl = options.fetch ?? fetch;
    this.endpoint = options.endpoint ?? 'https://api.github.com/graphql';
  }

  async pullRequestsPage(
    repo: string,
    after: string | null,
    first = 50,
  ): Promise<PullRequestsPage & { repository: NonNullable<PullRequestsPage['repository']> }> {
    const [owner, name] = repo.split('/');
    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        authorization: `bearer ${this.token}`,
        'content-type': 'application/json',
        'user-agent': 'metrics-collector',
      },
      body: JSON.stringify({
        query: PULL_REQUESTS_QUERY,
        variables: { owner, name, first, after },
      }),
    });
    if (!response.ok) {
      throw new Error(`GitHub API ${response.status} for ${repo}: ${await response.text()}`);
    }
    const body = (await response.json()) as {
      data?: PullRequestsPage;
      errors?: { message: string }[];
    };
    if (body.errors?.length) {
      throw new Error(
        `GitHub GraphQL error for ${repo}: ${body.errors.map((e) => e.message).join('; ')}`,
      );
    }
    if (!body.data?.repository) {
      throw new Error(`Repository ${repo} not found or not readable with this token`);
    }
    return body.data as PullRequestsPage & {
      repository: NonNullable<PullRequestsPage['repository']>;
    };
  }
}
