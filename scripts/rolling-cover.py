"""Original typographic fallback. Only the reviewed headline and section appear."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
title,section=sys.argv[1:3]
assert 1<=len(title)<=64 and '\n' not in title
image=Image.new('RGB',(1280,720),'#f5f2e9')
draw=ImageDraw.Draw(image)
def font(size,bold=True):
    weight='Bold' if bold else 'Regular'
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+weight+'.ttc',size,index=2)
draw.rectangle((0,0,1280,17),fill='#ad3026')
draw.text((82,66),'唐人日报',font=font(48),fill='#a52b22')
draw.text((1198,104),section,font=font(34,False),anchor='rm',fill='#4c5355')
draw.line((82,165,1198,165),fill='#b6aea4',width=2)
for size in range(90,45,-2):
    f=font(size)
    rows=['']
    for c in title:
        if draw.textlength(rows[-1]+c,font=f)>1090: rows.append('')
        rows[-1]+=c
    if len(rows)<=3 and (len(rows)==1 or len(rows[-1])>2):break
assert len(rows)<=3
for i,r in enumerate(rows):
    draw.text((82,390+(i-(len(rows)-1)/2)*(size+28)),r,font=f,anchor='lm',fill='#192838')
draw.line((82,620,1198,620),fill='#b6aea4',width=2)
draw.text((82,638),'新闻题图',font=font(26,False),fill='#646054')
image.save(sys.stdout.buffer,format='PNG')
