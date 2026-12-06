import type * as Docs from '@docusaurus/plugin-content-docs';
import type * as Preset from '@docusaurus/preset-classic';
import type { Config } from '@docusaurus/types';
import { themes as prismThemes } from 'prism-react-renderer';
import llmsTxt from './src/plugins/llms-txt.ts';

// Docusaurus's default excludes, plus the agent instruction files kept next to docs and specs
// (AGENTS.md, CLAUDE.md): they are not pages.
const EXCLUDE = [
  '**/_*.{js,jsx,ts,tsx,md,mdx}',
  '**/_*/**',
  '**/*.test.{js,jsx,ts,tsx}',
  '**/__tests__/**',
  '**/AGENTS.md',
  '**/CLAUDE.md',
];
const repo = 'https://github.com/Miljankg/metrics';
// Set by the Pages workflow from the repository's Pages settings; local builds serve from the root.
const baseUrl = process.env.PORTAL_BASE ?? '/';

// Docs and specs are read straight from the repo root folders, so GitHub and the portal show
// the same files. The dashboard is a separate app, mounted at /dashboard/ by the Pages workflow.
const config: Config = {
  title: 'Engineering metrics',
  tagline: 'PR reviews, delivery, cycle time and pipelines — dashboard and documentation',
  favicon: 'favicon.svg',
  url: process.env.PORTAL_URL ?? 'http://localhost',
  baseUrl,
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  markdown: {
    // .md files are plain CommonMark (no JSX), so docs written for GitHub never break the build.
    format: 'detect',
    hooks: { onBrokenMarkdownLinks: 'throw' },
  },
  customFields: {
    commit: (process.env.BUILD_SHA ?? process.env.GITHUB_SHA)?.slice(0, 7) ?? 'local',
    builtAt: new Date().toISOString(),
  },
  presets: [
    [
      'classic',
      {
        docs: {
          path: '../../docs',
          routeBasePath: 'docs',
          numberPrefixParser: false,
          sidebarPath: './sidebars.ts',
          exclude: EXCLUDE,
          editUrl: `${repo}/edit/main/docs/`,
        },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
      } satisfies Preset.Options,
    ],
  ],
  plugins: [
    llmsTxt,
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'specs',
        path: '../../specs',
        routeBasePath: 'specs',
        numberPrefixParser: false,
        exclude: EXCLUDE,
        sidebarPath: './sidebars-specs.ts',
        async sidebarItemsGenerator({ defaultSidebarItemsGenerator, ...args }) {
          const items = await defaultSidebarItemsGenerator(args);
          return items.filter((item) => !(item.type === 'doc' && item.id === 'README'));
        },
        editUrl: `${repo}/edit/main/specs/`,
      } satisfies Docs.Options,
    ],
  ],
  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: 'Engineering metrics',
      logo: { alt: '', src: 'favicon.svg' },
      items: [
        { type: 'docSidebar', sidebarId: 'guide', label: 'User guide', position: 'left' },
        { type: 'docSidebar', sidebarId: 'docs', label: 'Engineering', position: 'left' },
        {
          type: 'docSidebar',
          sidebarId: 'specs',
          docsPluginId: 'specs',
          label: 'Specs',
          position: 'left',
        },
        // pathname:// leaves the Docusaurus router: the dashboard is a separate app in the same site.
        {
          to: `pathname://${baseUrl}dashboard/`,
          label: 'Dashboard',
          position: 'left',
          target: '_self',
        },
        { href: repo, label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      style: 'light',
      copyright: 'Built from the repository on every green build of main.',
    },
    prism: { theme: prismThemes.github, darkTheme: prismThemes.vsDark },
  } satisfies Preset.ThemeConfig,
};

export default config;
