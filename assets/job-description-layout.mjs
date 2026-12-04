// Presentation only: preserve employer words, amounts, places and links.
export function jobDescriptionParagraphs(source) {
  const labels = /(?<!\S)(Location:|Client:|Schedule:|Pay:|Salary:|Employment Type:|What You'll Do|What We’re Looking For|What We're Looking For|Responsibilities:|Requirements:|Qualifications:|Benefits:|工作地点[：:]|工作時間[：:]|工作时间[：:]|工作职责[：:]|岗位要求[：:]|任职要求[：:]|薪资待遇[：:]|福利待遇[：:])/gi;
  const blocks = String(source ?? '').replace(/\r\n?/g, '\n').replace(labels, '\n\n$1')
    .split('\n').map(block => block.trim()).filter(Boolean);
  return blocks.flatMap(block => {
    if (Array.from(block).length <= 450) return [block];
    const sentences = block.replace(/(?<=[。！？；])|(?<=[.!?])\s+(?=[A-Z][a-z])/g, '\n').split('\n').filter(Boolean);
    const result = [];
    let paragraph = '';
    for (const sentence of sentences) {
      if (paragraph && Array.from(paragraph + sentence).length > 450) {
        result.push(paragraph);
        paragraph = '';
      }
      paragraph += (paragraph ? ' ' : '') + sentence;
    }
    if (paragraph) result.push(paragraph);
    return result;
  });
}
export function jobDescriptionHtml(source) {
  const escape = value => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
  return jobDescriptionParagraphs(source).map(paragraph => `<p>${escape(paragraph)}</p>`).join('');
}
