// The user guide's structure (Diátaxis), shared by the sidebar and the llms.txt generator so both
// list the same pages in the same order. IDs are paths under docs/ without the .md extension.

export interface GuideSection {
  label: string;
  /** One line for llms.txt: what the section is for. */
  purpose: string;
  items: string[];
}

export const GUIDE_HOME = 'guide/README';

export const GUIDE: GuideSection[] = [
  { label: 'Tutorial', purpose: 'Learn by doing.', items: ['guide/get-started'] },
  {
    label: 'How-to guides',
    purpose: 'Steps for one task each.',
    items: [
      'guide/how-to/find-a-bottleneck',
      'guide/how-to/compare-periods',
      'guide/how-to/filter-the-dashboard',
      'guide/how-to/share-a-view',
      'guide/how-to/track-repositories',
      'guide/how-to/track-a-ci-pipeline',
      'guide/how-to/choose-metrics',
      'guide/how-to/set-up-teams',
      'guide/how-to/refresh-data',
      'guide/how-to/add-a-metric',
      'guide/how-to/change-a-tier-scale',
    ],
  },
  {
    label: 'Concepts',
    purpose: 'Why the numbers are what they are.',
    items: [
      'guide/concepts/how-data-flows',
      'guide/concepts/cycle-time',
      'guide/concepts/deployments-and-failures',
      'guide/concepts/tiers',
      'guide/concepts/using-metrics-well',
    ],
  },
  {
    label: 'Reference',
    purpose: 'Exact facts: controls, metrics, config, schema, commands, terms.',
    items: [
      'guide/reference/dashboard',
      'guide/reference/metrics',
      'guide/reference/installation-config',
      'guide/reference/metric-definition',
      'guide/reference/cli',
      'guide/reference/glossary',
    ],
  },
];

/** Engineering docs listed under "Optional" in llms.txt. */
export const ENGINEERING_DOCS = ['architecture', 'roadmap', 'adr/README'];
