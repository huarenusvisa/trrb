import { execFileSync } from 'node:child_process';

const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
const headings = /(?:^|\n)\s*(?:FOR THE (?:RESPONDENT|APPLICANT|DEPARTMENT|GOVERNMENT)|BEFORE:|APPEARANCES:)\b/i;

export function verifyBiaPrecedentFirstPage(firstPage, candidate) {
  const text = String(firstPage || '');
  const identity = text.match(/\bCite as\s+(\d+)\s+I\s*&\s*N\s+Dec\.?\s+(\d+)\s*\(BIA\s+(\d{4})\)/i);
  if (!identity || Number(identity[1]) !== candidate.volume || Number(identity[2]) !== candidate.reporterPage || Number(identity[3]) !== candidate.year) {
    return { ok: false, reason: 'official PDF reporter citation does not match the listing' };
  }
  const heading = text.match(/\bMatter of\s+([^\n]*(?:\n\s*[^\n]+){0,2}?)\s*,\s*(?:Respondents?|Applicants?)[^\n]*\n/i);
  const name = normalize(String(candidate.caseName || '').replace(/^Matter of\s+/i, ''));
  if (!heading || !name || !(' ' + normalize(heading[1]) + ' ').includes(' ' + name + ' ')) {
    return { ok: false, reason: 'official PDF case heading does not match the listing' };
  }
  if (!/\bBoard\s+of\s+Immigration\s+Appeals\b/i.test(text)) {
    return { ok: false, reason: 'official PDF did not identify BIA' };
  }
  const date = text.match(/\bDecided\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
  const parsed = date ? new Date(date[1] + ' UTC') : new Date(NaN);
  if (!Number.isFinite(parsed.getTime()) || parsed.getUTCFullYear() !== candidate.year
      || parsed.toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric', timeZone:'UTC'}).toLowerCase() !== date[1].toLowerCase().replace(/\s+/g, ' ')) {
    return { ok: false, reason: 'official decision date is absent or invalid' };
  }
  const afterDate = text.slice(date.index + date[0].length);
  const start = afterDate.search(/(?:^|\n)\s*\(1\)\s+/);
  const summary = start >= 0 ? afterDate.slice(start) : '';
  const end = summary.search(headings);
  const rule = end >= 0 ? summary.slice(0, end).replace(/\s+/g, ' ').trim() : '';
  if (rule.length < 40 || rule.length > 5000 || !/[.?!]$/.test(rule)) {
    return { ok: false, reason: 'numbered BIA holding cannot be separated from the PDF' };
  }
  return { ok: true, decisionDate: parsed.toISOString().slice(0, 10), coreRuleEnglish: rule };
}

export async function verifyBiaPrecedentPdf(candidate, { fetchImpl = fetch, timeoutMs = 12000, maxBytes = 16_000_000 } = {}) {
  const isOfficial = url => /^https:\/\/(?:www\.)?justice\.gov\//i.test(url || '');
  if (!isOfficial(candidate.officialPdfUrl)) return { ok: false, reason: 'PDF link is not an official DOJ URL' };
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchImpl(candidate.officialPdfUrl, { redirect:'follow', signal, headers:{accept:'application/pdf'} });
    if (!response.ok || !isOfficial(response.url) || !response.body) {
      await response.body?.cancel();
      return { ok: false, reason: 'official PDF was unavailable or left the official domain' };
    }
    const received = [];
    const reader = response.body.getReader();
    let size = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { ok: false, reason: 'official PDF exceeded the bounded validation size' };
      }
      received.push(value);
    }
    const pdf = Buffer.concat(received);
    if (pdf.subarray(0, 5).toString() !== '%PDF-') return { ok: false, reason: 'official document is not a PDF' };
    const firstPage = execFileSync('pdftotext', ['-f','1','-l','1','-layout','-','-'], {
      input: pdf, encoding:'utf8', timeout: 8000, maxBuffer: 512_000, stdio:['pipe','pipe','pipe']
    });
    return verifyBiaPrecedentFirstPage(firstPage, candidate);
  } catch {
    return { ok: false, reason: 'official PDF check or text extraction failed; review required' };
  }
}

export async function mergeVerifiedBiaDecisions(prior, candidates, verify = verifyBiaPrecedentPdf, limit = 8) {
  const key = row => row.volume + ':' + row.reporterPage;
  const byKey = new Map(prior.map(row => [key(row), row]));
  const pending = [];
  const added = [];
  let probes = 0;
  for (const item of [...candidates].sort((a,b) => b.volume-a.volume || b.reporterPage-a.reporterPage)) {
    const old = byKey.get(key(item));
    if (old) {
      const identity = value => { try { const u = new URL(value); return u.origin + u.pathname.replace(/\/+$/g, ''); } catch { return value; } };
      if (identity(old.officialPdfUrl) !== identity(item.officialPdfUrl) || old.year !== item.year) {
        pending.push({ citation:item.citation, url:item.officialPdfUrl, reason:'existing verified decision has a changed PDF link or reporter year' });
      }
      continue;
    }
    const result = probes >= limit ? {ok:false,reason:'per-run PDF check limit reached'} : await verify(item);
    if (probes < limit) probes += 1;
    if (!result.ok) {
      pending.push({ citation:item.citation, url:item.officialPdfUrl, reason:result.reason });
      continue;
    }
    const verified = {...item,decisionDate:result.decisionDate,coreRuleEnglish:result.coreRuleEnglish};
    byKey.set(key(item), verified);
    added.push(verified);
  }
  return { decisions:[...byKey.values()].sort((a,b)=>b.volume-a.volume||b.reporterPage-a.reporterPage), pending, added };
}
