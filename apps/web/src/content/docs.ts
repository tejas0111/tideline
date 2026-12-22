import gettingStarted from '../../../../docs/getting-started.md?raw';
import concepts from '../../../../docs/concepts.md?raw';
import reference from '../../../../docs/reference.md?raw';
import tutorial from '../../../../docs/tutorial.md?raw';
import privacy from '../../../../docs/privacy.md?raw';
import sdkIntegration from '../../../../docs/sdk-integration.md?raw';

export interface DocEntry {
  slug: string;
  title: string;
  group: string;
  body: string;
}

export const DOCS: DocEntry[] = [
  { slug: 'getting-started', title: 'Getting started', group: 'Start', body: gettingStarted },
  { slug: 'tutorial', title: 'Tutorial', group: 'Start', body: tutorial },
  { slug: 'concepts', title: 'Concepts', group: 'Learn', body: concepts },
  { slug: 'reference', title: 'Reference', group: 'Learn', body: reference },
  { slug: 'sdk-integration', title: 'SDK integration', group: 'Learn', body: sdkIntegration },
  { slug: 'privacy', title: 'Privacy', group: 'Trust', body: privacy },
];

export const docBySlug = (slug: string): DocEntry | undefined => DOCS.find((d) => d.slug === slug);
