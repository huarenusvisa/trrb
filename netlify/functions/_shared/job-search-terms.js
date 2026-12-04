// Small reviewed vocabulary, not automatic translation or inferred qualifications.
const groups = [
  ['厨师','廚師','cook','chef'], ['保姆','nanny','babysitter'],
  ['护工','護工','护理','護理','caregiver','home health aide'],
  ['仓库','倉庫','warehouse'], ['司机','司機','driver'],
  ['美甲','nail technician','manicurist'], ['会计','會計','accountant'],
  ['收银员','收銀員','cashier'], ['服务员','服務員','waiter','waitress'],
  ['咖啡师','咖啡師','barista']
];
function searchTerms(value) {
  const query=String(value||'').normalize('NFKC').trim().toLowerCase();
  return groups.find(group=>group.includes(query)) || (query ? [query] : []);
}
module.exports={searchTerms};
