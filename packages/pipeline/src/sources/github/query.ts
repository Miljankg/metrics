// Pull requests newest-updated first, with everything the M1 entities need (research R1).
// Bump RAW_SCHEMA_VERSION whenever the selected fields change.

export const RAW_SCHEMA_VERSION = 1;

const ACTOR = `__typename login ... on User { id } ... on Bot { id } ... on Mannequin { id } ... on Organization { id }`;

export const PULL_REQUESTS_QUERY = `
query PullRequests($owner: String!, $name: String!, $first: Int!, $after: String) {
  rateLimit { cost remaining resetAt }
  repository(owner: $owner, name: $name) {
    pullRequests(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id number state isDraft createdAt updatedAt mergedAt closedAt
        author { ${ACTOR} }
        labels(first: 30) { nodes { name } }
        reviews(first: 100) { nodes { id state submittedAt author { ${ACTOR} } } }
        timelineItems(itemTypes: [READY_FOR_REVIEW_EVENT], last: 10) {
          nodes { ... on ReadyForReviewEvent { createdAt } }
        }
      }
    }
  }
}`;

export interface GithubActor {
  __typename: string;
  login: string;
  id?: string;
}

/** One pull request node as returned by PULL_REQUESTS_QUERY — stored unchanged as the raw payload. */
export interface PullRequestNode {
  id: string;
  number: number;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  author: GithubActor | null;
  labels: { nodes: { name: string }[] };
  reviews: {
    nodes: { id: string; state: string; submittedAt: string | null; author: GithubActor | null }[];
  };
  timelineItems: { nodes: ({ createdAt?: string } | null)[] };
}

export interface PullRequestsPage {
  rateLimit: { cost: number; remaining: number; resetAt: string };
  repository: {
    pullRequests: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: PullRequestNode[];
    };
  } | null;
}
