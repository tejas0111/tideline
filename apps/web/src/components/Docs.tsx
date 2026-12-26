import { marked } from 'marked';
import { focusablePre } from '../lib/markdown';
import { DOCS, docBySlug } from '../content/docs';
import { SiteFooter, SiteNav } from './SiteChrome';

export function Markdown({ body }: { body: string }) {
  const html = focusablePre(marked.parse(body, { async: false }) as string);
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function DocsPage({ slug }: { slug: string }) {
  const doc = docBySlug(slug) ?? DOCS[0]!;
  const groups = [...new Set(DOCS.map((d) => d.group))];
  return (
    <div className="site docs-site">
      <SiteNav />
      <div className="docs-layout">
        <aside className="docs-sidebar" aria-label="Documentation">
          {groups.map((group) => (
            <div key={group} className="docs-group">
              <p className="mono-label">{group}</p>
              <ul>
                {DOCS.filter((d) => d.group === group).map((d) => (
                  <li key={d.slug}>
                    <a href={`#/docs/${d.slug}`} aria-current={d.slug === doc.slug ? 'page' : undefined}>
                      {d.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </aside>
        <main className="docs-main">
          <p className="mono-label">Docs / {doc.group}</p>
          <Markdown body={doc.body} />
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

export function PrivacyPage() {
  const privacy = DOCS.find((d) => d.slug === 'privacy')!;
  return (
    <div className="site docs-site">
      <SiteNav />
      <main className="docs-main privacy-main">
        <p className="mono-label">Trust</p>
        <Markdown body={privacy.body} />
      </main>
      <SiteFooter />
    </div>
  );
}
