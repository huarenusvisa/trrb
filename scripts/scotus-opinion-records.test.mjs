import assert from 'node:assert/strict';
import test from 'node:test';
import {consolidateScotusOpinionRecords} from './lib/scotus-opinion-records.mjs';

test('SCOTUS revision row replaces the original opinion without creating a second source key', () => {
  const records = consolidateScotusOpinionRecords([
    {
      docket: '25-459', publicationDate: '2026-12-09', caseName: 'Salazar v. Paramount Global',
      officialPdfUrl: 'https://www.supremecourt.gov/opinions/26pdf/25-459_2d83.pdf', revisions: []
    },
    {
      docket: '25-459', publicationDate: '2026-12-09', caseName: 'Salazar v. Paramount Global Revisions : 12/10/26',
      officialPdfUrl: 'https://www.supremecourt.gov/opinions/26pdf/25-459_new_o7jp.pdf',
      revisions: [{date: '2026-12-10', url: 'https://www.supremecourt.gov/opinions/26pdf/25-459diff_k5fm.pdf'}]
    }
  ]);

  assert.equal(records.length, 1);
  assert.equal(records[0].caseName, 'Salazar v. Paramount Global');
  assert.equal(records[0].officialPdfUrl, 'https://www.supremecourt.gov/opinions/26pdf/25-459_new_o7jp.pdf');
  assert.deepEqual(records[0].revisions, [
    {date: '2026-12-10', url: 'https://www.supremecourt.gov/opinions/26pdf/25-459diff_k5fm.pdf'}
  ]);
});

test('separate dockets published on the same day remain separate', () => {
  const records = consolidateScotusOpinionRecords([
    {docket: '25-1', publicationDate: '2026-12-09', caseName: 'Case One', officialPdfUrl: 'https://www.supremecourt.gov/1.pdf'},
    {docket: '25-2', publicationDate: '2026-12-09', caseName: 'Case Two', officialPdfUrl: 'https://www.supremecourt.gov/2.pdf'}
  ]);
  assert.equal(records.length, 2);
});
