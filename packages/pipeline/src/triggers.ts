// What started a pipeline run (017), in source-independent categories. The model derives a run's
// trigger from its source event; the installation config names default triggers by code.

export const TRIGGERS = {
  merge: 'Merge to default branch',
  pull_request: 'Pull request',
  merge_queue: 'Merge queue',
  push: 'Push to other branch',
  release: 'Release',
  schedule: 'Scheduled',
  manual: 'Manual',
  other: 'Other',
} as const;

export type TriggerCode = keyof typeof TRIGGERS;
export const TRIGGER_CODES = Object.keys(TRIGGERS) as [TriggerCode, ...TriggerCode[]];
