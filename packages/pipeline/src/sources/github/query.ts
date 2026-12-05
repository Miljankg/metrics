// GitHub GraphQL queries for the GitHub source adapter (research R1 of 001, R2–R4 of 006).
// Bump RAW_SCHEMA_VERSION whenever the selected fields change: the collector then re-collects each
// repository's history once, so every raw record carries the new fields.

export const RAW_SCHEMA_VERSION = 4;

const ACTOR = `__typename login ... on User { id } ... on Bot { id } ... on Mannequin { id } ... on Organization { id }`;

export const PULL_REQUESTS_QUERY = `
query PullRequests($owner: String!, $name: String!, $first: Int!, $after: String) {
  rateLimit { cost remaining resetAt }
  repository(owner: $owner, name: $name) {
    defaultBranchRef { name }
    pullRequests(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id number title state isDraft createdAt updatedAt mergedAt closedAt
        baseRefName headRefName headRepositoryOwner { login } additions deletions changedFiles
        author { ${ACTOR} }
        labels(first: 30) { nodes { name } }
        commits(first: 1) { totalCount nodes { commit { authoredDate committedDate } } }
        comments(first: 50) { totalCount nodes { id createdAt author { ${ACTOR} } } }
        reviews(first: 100) {
          nodes { id state submittedAt body comments { totalCount } author { ${ACTOR} } }
        }
        timelineItems(itemTypes: [READY_FOR_REVIEW_EVENT], last: 10) {
          nodes { ... on ReadyForReviewEvent { createdAt } }
        }
      }
    }
  }
}`;

// Release.author is a User (not an Actor), so the actor fragments don't apply here.
export const RELEASES_QUERY = `
query Releases($owner: String!, $name: String!, $first: Int!, $after: String) {
  rateLimit { cost remaining resetAt }
  repository(owner: $owner, name: $name) {
    releases(first: $first, after: $after, orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes { id tagName name isPrerelease isDraft createdAt publishedAt author { __typename login id } }
    }
  }
}`;

export interface GithubActor {
  __typename: string;
  login: string;
  id?: string;
}

/**
 * One pull request node as returned by PULL_REQUESTS_QUERY — stored unchanged as the raw payload.
 * Fields marked optional are absent from schema-version 1 records (collected before 006).
 */
export interface PullRequestNode {
  id: string;
  number: number;
  title?: string;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  baseRefName?: string;
  /** Source branch and the owner of its repository (a fork's owner), schema version 4 (017). */
  headRefName?: string;
  headRepositoryOwner?: { login: string } | null;
  additions?: number;
  deletions?: number;
  changedFiles?: number;
  author: GithubActor | null;
  labels: { nodes: { name: string }[] };
  commits?: {
    totalCount: number;
    nodes: { commit: { authoredDate: string; committedDate: string } }[];
  };
  comments?: {
    totalCount: number;
    nodes: { id: string; createdAt: string; author: GithubActor | null }[];
  };
  reviews: {
    nodes: {
      id: string;
      state: string;
      submittedAt: string | null;
      /** Review summary text (schema version 3). */
      body?: string;
      comments?: { totalCount: number };
      author: GithubActor | null;
    }[];
  };
  timelineItems: { nodes: ({ createdAt?: string } | null)[] };
  /** Added by the collector from the page's `repository.defaultBranchRef` (schema version 2). */
  defaultBranch?: string;
}

export interface ReleaseNode {
  id: string;
  tagName: string;
  name: string | null;
  isPrerelease: boolean;
  isDraft: boolean;
  createdAt: string;
  publishedAt: string | null;
  author: GithubActor | null;
}

export interface RateLimit {
  cost: number;
  remaining: number;
  resetAt: string;
}

export interface Connection<T> {
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: T[];
}

export interface PullRequestsPage {
  rateLimit: RateLimit;
  repository: {
    defaultBranchRef?: { name: string } | null;
    pullRequests: Connection<PullRequestNode>;
  } | null;
}

export interface ReleasesPage {
  rateLimit: RateLimit;
  repository: { releases: Connection<ReleaseNode> } | null;
}
