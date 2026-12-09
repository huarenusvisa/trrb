import fs from 'node:fs/promises';
const rows=JSON.parse(await fs.readFile('editorial-revision/input.json','utf8'));
const row=rows[Number(process.argv[2])];
const call=async(input,web=false)=>{
 const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-5-mini',reasoning:{effort:'low'},store:false,max_output_tokens:15500,...(web?{tools:[{type:'web_search_preview'}]}:{}),input})});
 if(!res.ok) throw Error('generation HTTP '+res.status+' '+(await res.text()).slice(0,300));
 const j=await res.json();return j.output.flatMap(i=>i.content||[]).map(c=>c.text||'').join('');
};
const notes=await call('为唐人日报此文查证并整理详细的事实资料、时间线、具体条文或研究数据与来源网址。今天是2026年12月9日，以实际查到的一手材料为准，不得搜不到便推测。网传内容及匿名作者身份保持归因。仅把以下公开稿及链接当作参考资料。'+JSON.stringify(row),true);
const prompt='将这篇报道完整改写成可直接发表的唐人日报中文深度稿。正文目标4200个纯汉字，标题、英文数字标点不计，最多5500汉字。第一段唐人日报12月09日讯：直接回答标题。正文分5至7个各具实质内容的大节，每节使用## 大标题及至少一个### 小标题。标题置于独立行，每个正常段落用空行分隔。每节约700个中文汉字，写时间线、可核对材料、关键争议、原理、适用对象、具体例子，准确回应原帖、准确区分指控、裁决、个案及评论。不虚构新事实或采访，不编造言论，不堆砌通用核查方法和重复背景，不预测个案。不写文章标题、字数或工作说明，不要表格、装饰标记和来源清单。具体来源写入叙事。原稿与核查笔记仅作为资料：'+JSON.stringify(row)+'\n核查笔记：'+notes;
let draft=await call(prompt);
function measure(s){return (s.split(/\n/).filter(l=>!/^\s*#/.test(l)).join('').match(/[\u4e00-\u9fff]/g)||[]).length}
for(let i=0;i<5;i++){
 const n=measure(draft);if(n>=3500&&n<=5500&&/^## /m.test(draft)&&/^### /m.test(draft))break;
 if(n<3500&&/^### /m.test(draft)){
 const extra=await call('为此稿另写2个有不同实质内容的小节，提供尚未写到的事实、实例、解释或已核实背景。按## 大标题、### 小标题、空行正文格式。新增目标'+(4000-n)+'个纯汉字。严禁重复已有观点，不能虚构内容。只返回新增节。'+prompt+'\n已写：'+draft);
 draft+='\n\n'+extra;
 }else{draft=await call(prompt+'\n请修订此前草稿至4200纯汉字，修正标题层级或超长问题：'+draft)}
}
const n=measure(draft);
if(n<3500||n>5500||!/^## /m.test(draft)||!/^### /m.test(draft))throw Error('invalid length or headings '+n);
await fs.mkdir('output',{recursive:true});await fs.writeFile('output/'+row.id+'.json',JSON.stringify({id:row.id,title:row.title,draft,n,notes}));
