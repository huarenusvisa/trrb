import { execFileSync } from 'node:child_process';

const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
const counselHeading = /(?:^|\n)\s*(?:FOR THE (?:RESPONDENT|APPLICANT|DEPARTMENT|GOVERNMENT)\b|BEFORE:|APPEARANCES:)/i;
const agencyHeading = /(?:^|\n)\s*Board\s+of\s+Immigration\s+Appeals[ \t]*(?:\r?\n|$)/i;
const designationPattern = /\bPursuant to Order No\.\s*([0-9A-Z-]+),\s*dated\s+([A-Za-z]+\s+\d{1,2},\s+\d{4}),\s*the Attorney General\s+designated the Board[’']s decision\b[\s\S]{0,350}?\bas\s+precedent\b/i;
const plain = value => String(value || '').replace(/\s+/g, ' ').trim();

function isoDecisionDate(value) {
  const raw = plain(value);
  if (!raw) return null;
  const parsed = new Date(raw + ' UTC');
  if (!Number.isFinite(parsed.getTime()) ||
      parsed.toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric', timeZone:'UTC'}).toLowerCase() !== raw.toLowerCase()) {
    return null;
  }
  return parsed.toISOString().slice(0, 10);
}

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
  const date = text.match(/\bDecided(?:\s+by\s+(?:the\s+)?Board)?\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
  const decisionDate = isoDecisionDate(date?.[1]);
  if (!decisionDate || Number(decisionDate.slice(0, 4)) > candidate.year) {
    return { ok: false, reason: 'official decision date is absent or invalid' };
  }

  // Read only the prefatory syllabus, bounded by its agency and appearances
  // headings. It may contain a single unnumbered holding or multiple points.
  const afterDateLine = text.indexOf('\n', date.index + date[0].length);
  const front = afterDateLine >= 0 ? text.slice(afterDateLine + 1) : '';
  const agency = front.match(agencyHeading);
  const summary = agency ? front.slice(agency.index + agency[0].length) : '';
  const end = summary.search(counselHeading);
  const rule = end >= 0 ? plain(summary.slice(0, end)) : '';
  if (rule.length < 40 || rule.length > 5000 || !/[.?!]$/.test(rule)) {
    return { ok: false, reason: 'BIA first-page holding cannot be separated from the PDF' };
  }

  // Do not substitute a later Attorney General designation for the decision
  // date. Support the explicit order/date footnote without guessing a date.
  const designation = plain(text).match(designationPattern);
  const precedentDesignationDate = isoDecisionDate(designation?.[2]);
  if (designation && (!precedentDesignationDate || precedentDesignationDate < decisionDate ||
      Number(precedentDesignationDate.slice(0, 4)) !== candidate.year)) {
    return { ok: false, reason: 'precedent designation date is invalid or conflicts with the decision date' };
  }
  if (!designation && Number(decisionDate.slice(0, 4)) !== candidate.year) {
    return { ok: false, reason: 'decision and reporter years differ without a verified designation date' };
  }
  return {
    ok: true, decisionDate, coreRuleEnglish: rule,
    ...(precedentDesignationDate ? { precedentDesignationDate,
      precedentDesignationNote: 'Attorney General designation under Order No. ' + designation[1] + '.' } : {})
  };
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
    const {ok: _ok, ...evidence} = result;
    const verified = {...item,...evidence};
    byKey.set(key(item), verified);
    added.push(verified);
  }
  return { decisions:[...byKey.values()].sort((a,b)=>b.volume-a.volume||b.reporterPage-a.reporterPage), pending, added };
}
