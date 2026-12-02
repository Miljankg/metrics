import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import styles from './index.module.css';

type Destination = {
  title: string;
  description: string;
  href: string;
  external?: boolean;
};

export default function Home() {
  const { siteConfig } = useDocusaurusContext();
  const { commit, builtAt } = siteConfig.customFields as { commit: string; builtAt: string };
  const dashboardUrl = useBaseUrl('/dashboard/');

  const destinations: Destination[] = [
    {
      title: 'Dashboard',
      description: 'Metrics for any period, filtered by repository and label.',
      href: dashboardUrl,
      external: true,
    },
    {
      title: 'User guide',
      description: 'Read the dashboard, run the installation, and add or change metrics.',
      href: '/docs/guide/',
    },
    {
      title: 'Architecture',
      description: 'How data flows from GitHub to the dashboard, and the metric model.',
      href: '/docs/architecture/',
    },
    {
      title: 'Roadmap',
      description: 'Milestones as vertical slices, from one number to configurable pages.',
      href: '/docs/roadmap/',
    },
    {
      title: 'Decisions',
      description: 'Architecture decision records: what we chose and why.',
      href: '/docs/adr/',
    },
    {
      title: 'Specs',
      description: 'Spec Kit features: what each milestone delivers and how it is tested.',
      href: '/specs/',
    },
  ];

  return (
    <Layout description={siteConfig.tagline}>
      <main className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>{siteConfig.title}</h1>
          <p className={styles.tagline}>{siteConfig.tagline}</p>
        </header>
        <nav className={styles.grid} aria-label="Site sections">
          {destinations.map((d) =>
            d.external ? (
              <a key={d.title} className={styles.card} href={d.href}>
                <span className={styles.cardTitle}>{d.title}</span>
                <span className={styles.cardText}>{d.description}</span>
              </a>
            ) : (
              <Link key={d.title} className={styles.card} to={d.href}>
                <span className={styles.cardTitle}>{d.title}</span>
                <span className={styles.cardText}>{d.description}</span>
              </Link>
            ),
          )}
        </nav>
        <p className={styles.build}>
          Build {commit} · {new Date(builtAt).toLocaleString()}
        </p>
      </main>
    </Layout>
  );
}
