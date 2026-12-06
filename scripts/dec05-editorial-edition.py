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
def rawgen(system,data):
 b=json.loads(req('https://api.openai.com/v1/chat/completions',{'model':'gpt-4.1-mini','temperature':0.2,'response_format':{'type':'json_object'},'messages':[{'role':'system','content':system},{'role':'user','content':json.dumps(data,ensure_ascii=False)}]}, {'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'Content-Type':'application/json'},150));return json.loads(b['choices'][0]['message']['content'])
import time,urllib.error,random
def gen(system,data):
 for attempt in range(5):
  try:return rawgen(system,data)
  except urllib.error.HTTPError as e:
   if e.code!=429:raise
   details=e.read().decode()[:600]
   if 'insufficient_quota' in details or 'billing' in details:
    print('BUDGET',details[:330],flush=True);os._exit(23)
   if attempt==4:raise
   print('THROTTLE',details[:260],flush=True)
   time.sleep(min(60,10*2**attempt)+random.random()*3)
cats={x['name']:x for x in db('categories',{'select':'id,name,slug','is_active':'eq.true'})}
def recent():return db('articles',{'select':'id,title,slug,source_url,published_at','status':'eq.published','visibility':'eq.public','published_at':'gte.2026-12-02T01:00:00Z','order':'published_at.desc','limit':1000})
import io,subprocess,glob
from PIL import Image,ImageDraw,ImageFont
batch='dec05-cn-edition'
limits={'中国政治':10,'中国热门头条':25}
def active():
 return db('articles',{'select':'id,title,slug,category_name,source_url','metadata->>editorial_batch':'eq.'+batch,'status':'eq.published','visibility':'eq.public','limit':100})
def count(cat):
 return sum(x['category_name']==cat for x in added)
live=recent();lock=threading.Lock()
ignored={a['source_url'] for a in db('articles',{'select':'source_url','slug':'like.deskcn-dec05-*','limit':300})}
added=active()
import base64,gzip
saved=json.loads(gzip.decompress(base64.b64decode(open('scripts/dec05-government-docs.b64').read())))
def get_source(ref):
 if ref[0] in saved:return saved[ref[0]]
 url,title,date,_,_,name=ref
 raw=req(url,timeout=16)
 charset='gb18030' if re.search(br'charset\s*=\s*["\']?(?:gb2312|gbk|gb18030)',raw[:6000],re.I) else 'utf-8'
 doc=html.fromstring(raw.decode(charset,errors='replace'))
 nodes=doc.xpath('//*[contains(concat(" ",normalize-space(@class)," ")," left_zw ") or @id="News_Body_Txt_A" or @id="Content" or @id="UCAP-CONTENT" or @id="Content_Region" or @class="pages_content" or @id="Tex" or @id="ContentBody"]')
 area=nodes[0] if nodes else doc
 pars=area.xpath('.//p');body='\n'.join(dict.fromkeys(' '.join(el.text_content().split()) for el in pars if len(el.text_content().strip())>=25))
 if len(body)<300:
  for box in doc.xpath('//*[@id="pressrelease" or @id="contentBody" or @class="TRS_Editor" or @class="article" or @id="UCAP-CONTENT"]'):
   b=' '.join(box.text_content().split())
   if len(b)>len(body):body=b
 images=area.xpath('.//img/@src') if nodes else []
 images+=doc.xpath('//meta[@property="og:image"]/@content|//article//img/@src')
 imgs=[p.urljoin(url,i) for i in images if not re.search('default|placeholder|logo|icon|share|qrcode|erweima|jiucuo|\.gif',i,re.I)]
 if len(body)<180:return None
 return {'publisher':name,'title':title,'url':url,'date':date,'text':body[:44000],'image':next((i for i in imgs if i.startswith(('http://','https://'))),'')}
def cover(slug,title,cat):
 f=subprocess.check_output(['fc-match','-f','%{file}',':lang=zh']).decode().strip()
 im=Image.new('RGB',(1000,560),'#f4efe6' if cat=='中国政治' else '#edf1f3')
 d=ImageDraw.Draw(im); d.rectangle((54,58,64,490),fill='#ac272d')
 d.text((90,65),'唐人日报  /  '+cat,font=ImageFont.truetype(f,32),fill='#96252b')
 chunks=[title[i:i+16] for i in range(0,len(title),16)]
 for i,line in enumerate(chunks[:4]):d.text((90,160+i*70),line,font=ImageFont.truetype(f,47),fill='#192838')
 d.text((90,475),'唐人日报编辑部 · 专题题图',font=ImageFont.truetype(f,22),fill='#53606b')
 buf=io.BytesIO();im.save(buf,format='JPEG',quality=87)
 path='/storage/v1/object/article-covers/desk/'+slug+'.jpg'
 u.urlopen(u.Request(os.environ['SUPABASE_URL'].rstrip('/')+path,data=buf.getvalue(),headers={'Authorization':'Bearer '+key,'apikey':key,'Content-Type':'image/jpeg','x-upsert':'true'},method='POST'),timeout=25).read()
 return os.environ['SUPABASE_URL'].rstrip('/')+path.replace('/object/','/object/public/')
def han(s):return len(re.findall('[一-鿿]',s))
def process(item):
 cat=item['section'];pol=cat=='中国政治';refs=item['refs'];url=refs[0][0];topic=item['topic']
 try:
  with lock:
   if url in ignored or count(cat)>=limits[cat] or any(a['source_url']==url for a in live):return
  docs=[]
  for ref in refs:
   try:
    d=get_source(ref)
    if d:docs.append(d)
   except Exception:pass
  if not docs or docs[0]['url']!=url:return
  evidence={'topic':topic,'section':cat,'materials':[{k:v for k,v in d.items() if k!='image'} for d in docs]}
  if sum(len(d['text']) for d in docs)<(2000 if pol else 420):return
  common='只收中国大陆为首要新闻主体的实质进展，或有直接大陆影响的港澳台事件。只有海外媒体发文、机构研讨会、品牌或地方形象宣传、外国国内政治、其他国家治安均直接skip。严禁复制原报道电头署名。勿使用口号。你是唐人日报独立中文新闻编辑。只处理中国大陆或与大陆有直接关系的事件。中国政治限政府决策、领导层活动、制度、人事与政治问责。中国热门头条限有公共意义的民生、经济、社会、教育、司法、文化科学新闻。拒绝广告、空泛宣传、活动通稿、海外无关事件、重复事件。只根据给定原文，报道与主张分别归因；不编造引语、因果、数据或后续。数字和日期逐项核准，引用短语须有限，文章需独立撰写。不要写可复制的暴力、武器、入侵或生物技术操作。中文用短而完整的句子，一句一意，主谓之间不用逗号，完整叙述改用句号。禁用堆砌、无据背景、重复、反问与正文外链。'
  if pol:
   plan=gen(common+'只返回JSON {skip:boolean,title,summary,parts:[四个依次承接、有不同事实依据的报道角度]}。对照已发表标题，重复和材料不足直接skip。必须能据材料整理3500至5500字，不许编造或把其他事件拉进来。',{**evidence,'recent':[x['title'] for x in live]})
   if plan.get('skip') or len(plan.get('parts',[]))!=4:return
   def part(z):
    i,angle=z
    g=gen(common+'只返回JSON {text:string}。写完整报道的指定部分；每部分目标1450至1600个汉字。每部分应围绕自己负责的不同事实、适用条件、责任主体和程序展开，不要重复其他章节，不列计划、不凑字数，材料不足写到事实用尽。四部分不得重复事实与导语。第一部分交代最新动作和必要脉络，后续各部分直接进入指定事实。无小标题，不分点，不写没有信息量的泛论。',{**evidence,'outline':plan,'index':i+1,'angle':angle})
    return g['text'].strip()
   with cf.ThreadPoolExecutor(2) as pool:pieces=list(pool.map(part,enumerate(plan['parts'])))
   edition={'title':plan['title'],'summary':plan['summary'],'content':'\n\n'.join(pieces)}
  else:
   edition=gen(common+'返回JSON {skip:boolean,title,summary,content}。选题重复或不适合栏目则skip。正文目标1400至1600个汉字，标题写清发生什么，时间线清楚。',{**evidence,'recent':[a['title'] for a in live]})
  if edition.get('skip'):return
  edition['content']=re.sub(r'^中新(?:网|社)[^\n。]{0,40}电[（(][^）)]{0,20}[）)]','',edition['content'])
  t=edition['title'];c=edition['content'];n=han(c)
  if not (3500 if pol else 800)<=n<=(5500 if pol else 3200):
   print('LENGTH',n,topic,flush=True);return
  with lock:
   added[:]=active()
   if count(cat)>=limits[cat]:return
   audit=gen(common+'你负责发布前的独立审稿。核对重要事实、标题、归类、主体、时间线、段落衔接、主谓标点；拒绝复制材料、重复段落、已发事件、主体角色错误、无依据推论或凑字稿。必要时逐句校对，返回JSON {ok:boolean,corrections:[{before,after}]}。',{**evidence,'draft':edition,'published':[a['title'] for a in live]})
   if audit.get('ok') is not True:
    print('REVIEW',topic,flush=True);return
   for edit in audit.get('corrections',[]):
    b=edit.get('before');a=edit.get('after')
    if isinstance(b,str) and b and isinstance(a,str) and a:
     for k in ['title','summary','content']:
      if edition[k].count(b)==1:edition[k]=edition[k].replace(b,a)
   n=han(edition['content'])
   if not (3500 if pol else 800)<=n<=(5500 if pol else 3200):return
   slug='deskcn-dec05-'+hashlib.sha256(url.encode()).hexdigest()[:18];img=docs[0]['image'] or cover(slug,edition['title'],cat)
   stamp=dt.datetime.now(dt.timezone.utc).isoformat()
   row=db('articles',{},dict(**{k:edition[k] for k in ['title','summary','content']},category_id=cats[cat]['id'],category_name=cat,primary_section=cat,slug=slug,cover_image=img,status='published',visibility='public',source_url=url,source_name=docs[0]['publisher'],author='唐人日报编辑部',published_at=stamp,source_created_at=docs[0]['date'],review_status='editorial_reviewed',metadata={'human_category_override':cat,'editorial_batch':batch,'source_links':[d['url'] for d in docs],'body_character_count':n}))[0]
   added.append(row);live.append(row);print('PUBLISHED',cat,count(cat),row['title'],flush=True)
 except Exception as e:print('error',str(e)[:100],flush=True)
queue=json.load(open('scripts/dec05-cn-queue.json'))
with cf.ThreadPoolExecutor(3) as pool:list(pool.map(process,queue))
print('TOTAL',{cat:count(cat) for cat in limits},flush=True)
