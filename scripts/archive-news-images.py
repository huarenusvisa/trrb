"""Archive public news assets without sending service credentials to source sites."""
import concurrent.futures as cf
import datetime as dt
import hashlib, io, ipaddress, json, os, socket, subprocess, sys, time
from urllib.parse import urlsplit, urljoin
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from PIL import Image, ImageOps

BASE='https://fwiznbpsqkfgkvyznebz.supabase.co'
LIMIT=24*1024*1024
Image.MAX_IMAGE_PIXELS=36000000
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*a): return None

def api(path,data=None,mime='application/json',duplicate=False):
    key=os.environ['SUPABASE_SERVICE_ROLE_KEY']
    headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':mime,
             'Cache-Control':'max-age=31536000' if duplicate else 'no-cache',
             'Prefer':'resolution=merge-duplicates,return=minimal'}
    if isinstance(data,dict): data=json.dumps(data).encode()
    try:
        with build_opener(NoRedirect).open(Request(BASE+path,data,headers),timeout=30) as r:
            return json.loads(r.read() or 'null')
    except HTTPError as e:
        msg=e.read().lower()
        if duplicate and e.code in (400,409) and (b'duplicate' in msg or b'already exists' in msg): return
        raise RuntimeError('storage or REST '+str(e.code)+' '+path.split('?')[0][:42]) from None

def download(url):
    for _ in range(5):
        p=urlsplit(url)
        if p.scheme not in ('https','http') or p.username is not None or not p.hostname or p.port not in (None,80,443) or '\\' in url: raise ValueError()
        port=p.port or (443 if p.scheme=='https' else 80)
        ip=socket.gethostbyname(p.hostname)
        if not ipaddress.ip_address(ip).is_global or ipaddress.ip_address(ip).is_multicast: raise ValueError()
        r=subprocess.run(['curl','-q','-g','-s','--proto','=http,https','--resolve',f'{p.hostname}:{port}:{ip}',
           '--max-time','18','--max-filesize',str(LIMIT),'-A','TangrenDaily/1.0 (https://trrb.net/; article image archive)',
           '-w','%{stderr}%{http_code} %{redirect_url}','--url',url],
           capture_output=True,env={'PATH':'/usr/bin:/bin'},timeout=21)
        if r.returncode: raise ValueError('curl'+str(r.returncode))
        status,_,redirect=r.stderr.partition(b' ')
        if status==b'200': return r.stdout
        if not status.startswith(b'3'): raise ValueError('http'+status.decode())
        url=urljoin(url,redirect.decode())
    raise ValueError('redirect')

def encode(raw):
    if len(raw)>LIMIT: raise ValueError()
    with Image.open(io.BytesIO(raw),formats=['JPEG','PNG','WEBP','GIF','AVIF']) as im:
        if max(im.size)>20000 or im.width*im.height>36000000 or min(im.size)<24: raise ValueError()
        ext=im.format.lower()
        im.draft('RGB',(1440,1440))
        pic=ImageOps.exif_transpose(im)
        pic.thumbnail((1440,1800),Image.Resampling.LANCZOS)
        def pack(q):
            buf=io.BytesIO()
            pic.save(buf,'WEBP',quality=q,method=4)
            return buf.getvalue()
        full=pack(81)
        if len(full)>380000: full=pack(72)
        pic.thumbnail((384,480),Image.Resampling.LANCZOS)
        return ext,full,pack(73)

def handle(row):
    src=row['src']
    if not row['display_url']:
        try:
            try:
                raw=download(src)
            except ValueError:
                u=urlsplit(src)
                if u.hostname!='pbs.twimg.com' or not u.path.startswith('/media/') or '.' not in u.path: raise
                stem,fmt=u.path.rsplit('.',1)
                if fmt.lower() not in ('jpg','jpeg','png','webp'): raise
                raw=download('https://pbs.twimg.com'+stem+'?format='+fmt+'&name=orig')
            ext,full,thumb=encode(raw)
        except Exception as e:
            n=row['tries']+1
            retry=dt.datetime.now(dt.timezone.utc)+dt.timedelta(hours=min(168,3*2**min(n-1,6)))
            api('/rest/v1/news_image_archive',dict(src=src,tries=n,last_error=str(e) if isinstance(e,ValueError) and str(e).startswith(('http','curl')) and str(e)[4:].isdigit() else type(e).__name__,retry_at=retry.isoformat()))
            return 'unavailable'
        digest=hashlib.sha256(raw).hexdigest()
        key='news-originals/'+digest+'.'+ext
        prefix='article-images/press/'+digest
        for path,data,mime in [(key,raw,'image/'+ext),(prefix+'-384.webp',thumb,'image/webp'),(prefix+'.webp',full,'image/webp')]:
            api('/storage/v1/object/'+path,data,mime,True)
        url=BASE+'/storage/v1/object/public/'+prefix+'.webp'
        api('/rest/v1/news_image_archive',dict(src=src,object_key=key,display_url=url,source_bytes=len(raw),display_bytes=len(full),
            saved_at=dt.datetime.now(dt.timezone.utc).isoformat(),tries=0,last_error=None,retry_at=None))
    return 'updated' if api('/rest/v1/rpc/apply_news_image',dict(p_id=row['id'],p_src=src)) else 'unchanged'

if __name__=='__main__':
    assert os.environ['SUPABASE_URL'].rstrip('/')==BASE
    buckets=api('/storage/v1/bucket')
    b=next((x for x in buckets if x['id']=='news-originals'),None)
    if not b: api('/storage/v1/bucket',dict(id='news-originals',name='news-originals',public=False))
    elif b['public']: raise RuntimeError('private bucket required')
    recent=''
    if os.getenv('RECENT_ONLY'):
        cutoff=dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=6)
        recent='&published_at=gte.'+cutoff.strftime('%Y-%m-%dT%H:%M:%SZ')
    end=time.monotonic()+int(sys.argv[1])
    from collections import Counter
    stats=Counter()
    with cf.ThreadPoolExecutor(max_workers=5) as pool:
        while time.monotonic()<end:
            rows=api('/rest/v1/news_images_pending?select=*&order=published_at.desc.nullslast,id&limit=150'+recent)
            if not rows: break
            before=stats['updated']+stats['unavailable']
            for i in range(0,len(rows),10):
                if time.monotonic()>=end: break
                for future in [pool.submit(handle,r) for r in rows[i:i+10]]:
                    try:
                        stats.update([future.result()])
                    except Exception as err:
                        stats['transient']+=1
                        print('::warning::Archive operation deferred:',type(err).__name__,flush=True)
                        if stats['transient']>=30 and stats['transient']>stats['updated']/5: raise RuntimeError('Archive service unhealthy') from None
            print(stats,flush=True)
            if len(rows)<150 or stats['updated']+stats['unavailable']==before: break
