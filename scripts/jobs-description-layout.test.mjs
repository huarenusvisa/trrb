import assert from 'node:assert/strict';
import test from 'node:test';
import {jobDescriptionParagraphs, jobDescriptionHtml} from '../assets/job-description-layout.mjs';
const compact = text => text.replace(/\s/g, '');
test('collapsed English feed becomes readable without changing salary, city or contact', () => {
  const source = "Participant Care Associate (CNA) | PACE Location: Glens Falls, NY Client: PACE Schedule: Monday-Friday | 8:00 AM - 4:30 PM Pay: $22.50/hour Employment Type: Full-Time What You'll Do Help older adults. Requirements: Call +1 212-555-0100 or email jobs@example.com.";
  const paragraphs = jobDescriptionParagraphs(source);
  assert.ok(paragraphs.length >= 7);
  assert.equal(compact(paragraphs.join('')), compact(source));
  assert.ok(paragraphs.some(p => p === 'Pay: $22.50/hour'));
});
test('Chinese and traditional paragraphs retain facts and every non-whitespace character', () => {
  const source = '工作地点：法拉盛\r\n工作時間：週一到週五\n' + '负责接待客户。薪資每小時 $22.50；聯絡 jobs@example.com。'.repeat(30);
  const paragraphs = jobDescriptionParagraphs(source);
  assert.ok(paragraphs.length > 3);
  assert.equal(compact(paragraphs.join('')), compact(source));
});
test('HTML output escapes untrusted text, retains URLs and handles blanks', () => {
  assert.equal(jobDescriptionHtml(''), '');
  assert.deepEqual(jobDescriptionParagraphs(null), []);
  const source = '<img src=x onerror="alert(1)"> Apply: https://example.com/?a=1&b=2';
  const html = jobDescriptionHtml(source);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('onerror'));
  assert.ok(jobDescriptionHtml('Pay < $25 & hours > 20').includes('Pay &lt; $25 &amp; hours &gt; 20'));
  assert.ok(html.includes('https://example.com/?a=1&amp;b=2'));
});
test('scraped HTML becomes inert paragraphs without tag attributes, executable content or entity debris', () => {
  const source = '<div class="content-intro"><p><strong>About Us</strong></p><p>Location: Glens Falls, NY</p><p>Pay: $22.50/hour&nbsp;&amp; benefits</p></div><ul><li>Call 212-555-0100</li><li>Apply &#64; jobs@example.com</li></ul><script>alert(1)</script>';
  const html = jobDescriptionHtml(source);
  assert.ok(html.includes('<p>About Us</p>'));
  assert.ok(html.includes('<p>Location: Glens Falls, NY</p>'));
  assert.ok(html.includes('<p>Pay: $22.50/hour &amp; benefits</p>'));
  assert.ok(html.includes('<p>Call 212-555-0100</p>'));
  assert.ok(html.includes('<p>Apply @ jobs@example.com</p>'));
  assert.ok(!html.includes('content-intro'));
  assert.ok(!html.includes('alert(1)'));
});

test('truncated source markup does not leak unfinished tag attributes into the last paragraph', () => {
  const html = jobDescriptionHtml('<p>Pay: $22.50/hour</p><ul><li>Call 212-555-0100</li><li data-leveltext="●" data-list-defn-props="{"');
  assert.ok(html.includes('<p>Pay: $22.50/hour</p>'));
  assert.ok(html.includes('<p>Call 212-555-0100</p>'));
  assert.ok(!html.includes('data-leveltext'));
  assert.ok(!jobDescriptionHtml('<p>Real job</p><script>alert(1)').includes('alert(1)'));
});
