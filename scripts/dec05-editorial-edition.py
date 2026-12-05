import os,json,hashlib,datetime as dt,urllib.request as u,urllib.parse as p,xml.etree.ElementTree as E,email.utils as em,concurrent.futures as cf,re,threading
from lxml import html
now=dt.datetime.now(dt.timezone.utc)
start='2026-12-05T01:00:00Z'
base=os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'
key=os.environ['SUPABASE_SERVICE_ROLE_KEY']
def req(url,data=None,headers={},timeout=75):
 r=u.Request(url,data=json.dumps(data).encode() if data is not None else None,headers={'User-Agent':'TangDailyNewsroom/1.0',**headers})
 with u.urlopen(r,timeout=timeout) as v:return v.read()
def db(t,q,data=None):
 s=req(base+t+'?'+p.urlencode(q),data,{'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'return=representation'});return json.loads(s)
def gen(system,data):
 b=json.loads(req('https://api.openai.com/v1/chat/completions',{'model':'gpt-4.1-mini','temperature':0.2,'response_format':{'type':'json_object'},'messages':[{'role':'system','content':system},{'role':'user','content':json.dumps(data,ensure_ascii=False)}]}, {'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'Content-Type':'application/json'},150));return json.loads(b['choices'][0]['message']['content'])
import base64,gzip
sources={r[0]:r for r in json.loads(gzip.decompress(base64.b64decode(open('scripts/dec05-second-sources.b64').read())))}
def proof(row):
 try:
  url=row['source_url'];r=sources.get(url);body=r[3] if r else ''
  if not body:
   doc=html.fromstring(req(url,timeout=18))
   body='\n'.join(dict.fromkeys(el.text_content().strip() for el in doc.xpath('//article//p|//main//p')))[:22000]
  if len(body)<900:return
  draft={k:row[k] for k in ('title','summary','content')}
  changes=gen('''你为唐人日报做最后的中文精校。逐段检查。返回JSON {edits:[{field,before,after}]}，field只能是title、summary或content；before必须与稿件逐字匹配，after为中文改文。无须改动返回空数组。优先改病句、误译、机械翻译、主谓间误加逗号、标题用空格硬拼、省略主语的长串和时序歧义。每个超过85字、叙述多件事的长句，尽可能拆成几句讲清楚。保留事实和细节，不堆列无关编号、人名或缩写；必须区分出生地和国籍、指控与定罪、赔偿与罚款。对照所附原始资料，不得增写没有依据的事实。用现代汉语，保持平实。标题让读者一看就懂。''',{'source':body,'draft':draft})
  new=draft.copy()
  for edit in changes.get('edits',[]):
   k=edit.get('field');b=edit.get('before');a=edit.get('after')
   if k in new and isinstance(a,str) and b and len(a)>1 and new[k].count(b)==1:new[k]=new[k].replace(b,a)
  if new==draft or len(re.findall('[一-鿿]',new['content']))<800:return
  check=gen('''只返回JSON {approve:boolean}。对照所给原文和修改前后中文稿，确认修改后事实、法律程序、人物、数字、译义和标题均可靠，语言和标点没有新增语病。新增无据事实、讲成不同结果或损失实质性信息则拒绝。''',{'source':body,'before':draft,'after':new})
  if check.get('approve')!=True:return
  args={'id':'eq.'+row['id'],'status':'eq.published','updated_at':'eq.'+row['updated_at']}
  patch=u.Request(base+'articles?'+p.urlencode(args),data=json.dumps(new).encode(),method='PATCH',headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'return=representation'})
  result=json.loads(u.urlopen(patch,timeout=30).read())
  if result:print('COPYEDIT',row['slug'],flush=True)
 except Exception as e:print('proof error',row['slug'],str(e)[:100],flush=True)
rows=db('articles',{'select':'id,slug,title,content,summary,source_url,updated_at','slug':'like.desk2-dec05-*','status':'eq.published'})
with cf.ThreadPoolExecutor(max_workers=8) as ex:list(ex.map(proof,rows))
print('PROOFED',len(rows),flush=True)
