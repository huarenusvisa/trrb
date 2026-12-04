import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

type BiaArticle = { id: string; title: string; summary: string; published_at: string };

export function useBiaArticles() {
  const [articles, setArticles] = useState<BiaArticle[]>([]);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    async function refresh() {
      const response = await fetch('https://trrb.net/.netlify/functions/bia-articles?page=1&limit=10', { signal: controller.signal });
      if (!response.ok) return;
      const page = await response.json();
      if (!controller.signal.aborted && Array.isArray(page.articles)) setArticles(page.articles);
    }
    void refresh().catch(() => undefined);
    return () => controller.abort();
  }, []));
  return articles;
}
