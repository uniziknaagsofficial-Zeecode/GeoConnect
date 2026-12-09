import { useEffect } from 'react';

const SITE = 'GeoConnect';

function setMeta(name: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = name;
    document.head.append(tag);
  }
  tag.content = content;
}

/**
 * Keeps the title and description current as people navigate. The server
 * already renders these for the first page load (see server/seo.ts).
 */
export function useSeo(title: string | null, description?: string) {
  useEffect(() => {
    if (!title) return;
    document.title = title.includes(SITE) ? title : `${title} · ${SITE}`;
    if (description) setMeta('description', description);
  }, [title, description]);
}
