// First-party EOIR opinions, reviewed against the headnotes and final orders.
// Match the existing exact source fingerprint, not a partial title or case number.
const reviewed = new Map([
  ['aeace3fe8d96bc031dcf795649d133843ce13a149e4045f56af8f21596f8d4d2', {
    chineseTitle: 'M-K-M-案：移民上诉委员会何时可以审查宪法主张',
    summary: '移民法官认定当事人已放弃救济和保护申请，并于6月3日下令将其递解至约旦。移民上诉委员会于12月4日驳回上诉。委员会说明，它必须遵循美国最高法院的先例，并可审查当事人提出且为解决上诉所必需的宪法主张。本案裁决确认的是递解令，并未证明当事人已经被实际递解。',
    legalIssue: '委员会在什么范围内可以审查当事人的宪法主张？《移民与国籍法》第237(a)(4)(C)条适用于该当事人是否违宪？国务卿备忘录在本案中是否足够可靠，可以采纳？',
    holdingOrRule: '委员会必须遵循美国最高法院先例。为解决上诉所必需时，委员会有权审查当事人提出的宪法主张，并在这一范围内部分推翻三项旧先例。委员会认定第237(a)(4)(C)条适用于该当事人并不违宪，并认定国务卿的备忘录在本案中足够可靠，可以采纳。委员会驳回上诉。',
    impact: '本案界定的是移民上诉委员会处理上诉的权限，并未赋予所有行政机关普遍审理宪法争议的权限。对法律条文和备忘录的判断均针对本案。',
    sourceGrounding: '依据美国司法部公开的《Matter of M-K-M-》，30 I&N Dec. 267。第267页列出裁判要点，第283页载有上诉结果。',
  }],
  ['008ab2c46773fbf2991ba083650adabbea230edcb744eadd154cb84bfb9d86eb', {
    chineseTitle: '马雷斯·维拉戈梅兹案：移民上诉委员会撤销取消递解的决定',
    summary: '移民法官原先批准这名父亲的取消递解申请。美国国土安全部提出上诉。移民上诉委员会认为，现有证据未能证明父亲被递解后，两名美国公民子女会遭受法律要求的特别且极不寻常的困难。两名子女可以和母亲留在美国，州办项目仍可以提供心理健康治疗。委员会支持国土安全部的上诉，撤销原批准并下令将当事人递解至墨西哥。',
    legalIssue: '父亲是否证明，两名美国公民子女将因其被递解遭受《移民与国籍法》第240A(b)(1)(D)条所要求的特别且极不寻常的困难？',
    holdingOrRule: '委员会依据本案证据认定，移民法官认定子女会遭受法定程度的困难有误，遂撤销取消递解的批准，并下令将当事人递解至墨西哥。',
    impact: '本案要求结合子女由谁照顾、现有治疗能否继续等具体证据判断困难程度。不能把本案写成有美国公民子女的申请人一律不符合条件。',
    sourceGrounding: '依据美国司法部公开的《Matter of Mares Villagomez》，30 I&N Dec. 262。移民上诉委员会于2026年10月8日作出裁决；司法部长于2026年11月25日通过第7354-2026号命令将其指定为先例。两者不是同一日期。',
  }],
]);

export function applyReviewedBiaAnalysis(analysis) {
  const correction = analysis.sourceSystem === 'BIA' && reviewed.get(analysis.recordFingerprint);
  return correction ? {...analysis, ...correction} : analysis;
}
