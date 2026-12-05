// Convert imported markup to inert text before paragraph layout. The result is
// always escaped again for HTML output; source attributes are never rendered.
export function jobDescriptionText(source) {
  let text = String(source ?? '');
  if (!/<\/?[a-z][^>]*>/i.test(text)) return text;
  text = text.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*$/gi, '')
    .replace(/<\/?[a-z][a-z0-9:-]*(?:\s[^>]*)?$/gi, '')
    .replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6]|ul|ol|section|article|tr)\s*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '');
  const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…',bull:'•',copy:'©',reg:'®',trade:'™'};
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? match;
    const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2),16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : match;
  });
}
// Presentation only: preserve employer words, amounts, places and links.
export function jobDescriptionParagraphs(source) {
  const labels = /(?<!\S)(Location:|Client:|Schedule:|Pay:|Salary:|Employment Type:|What You'll Do|What We’re Looking For|What We're Looking For|Responsibilities:|Requirements:|Qualifications:|Benefits:|工作地点[：:]|工作時間[：:]|工作时间[：:]|工作职责[：:]|岗位要求[：:]|任职要求[：:]|薪资待遇[：:]|福利待遇[：:])/gi;
  const blocks = jobDescriptionText(source).replace(/\r\n?/g, '\n').replace(labels, '\n\n$1')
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
