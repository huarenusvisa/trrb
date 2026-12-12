function cleanCaseName(value = '') {
  return String(value)
    .replace(/\s+Revisions?\s*(?::|：)?[\s\S]*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function revisionKey(revision = {}) {
  return `${revision.date || ''}|${revision.url || ''}`;
}

function preferenceScore(record = {}) {
  const url = String(record.officialPdfUrl || record.officialUrl || '');
  return (Array.isArray(record.revisions) ? record.revisions.length : 0) * 100
    + (/_new(?:_|\.)/i.test(url) ? 10 : 0);
}

export function consolidateScotusOpinionRecords(records = []) {
  const byOpinion = new Map();

  for (const input of records) {
    const record = {
      ...input,
      caseName: cleanCaseName(input.caseName),
      revisions: Array.isArray(input.revisions) ? input.revisions : []
    };
    const key = `${record.docket || ''}|${record.publicationDate || ''}`;
    const prior = byOpinion.get(key);
    if (!prior) {
      byOpinion.set(key, record);
      continue;
    }

    const preferred = preferenceScore(record) >= preferenceScore(prior) ? record : prior;
    const revisions = new Map();
    for (const revision of [...prior.revisions, ...record.revisions]) {
      const revisionId = revisionKey(revision);
      if (revision.date && revision.url && !revisions.has(revisionId)) revisions.set(revisionId, revision);
    }
    byOpinion.set(key, {
      ...preferred,
      caseName: cleanCaseName(preferred.caseName || prior.caseName || record.caseName),
      revisions: [...revisions.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.url).localeCompare(String(b.url)))
    });
  }

  return [...byOpinion.values()];
}
