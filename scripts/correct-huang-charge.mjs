// Put the court's charge and its stated reason in the lead of the published Huang Yizi article.
const slug = 'rolling-hot-2136351615435108842';
const title = '黄益梓免费送圣经播放器，被判非法经营罪';
const summary = '平阳县法院12月8日以非法经营罪判处黄益梓有期徒刑6年6个月。家属说他自费购买载有圣经和讲道的播放器后免费送出，法院认为这是未经许可出版电子出版物。';
const body = '唐人日报12月25日讯：温州平阳凤卧教会牧师黄益梓被判刑，公开报道写明的罪名是非法经营，没有写他偷窃。12月8日，温州市平阳县人民法院以视频连线宣判，有期徒刑6年6个月。自由亚洲电台12月21日援引家属报道，案件涉及他向信徒赠送的音频播放器，机器里是圣经和他本人的讲道，法院把这件事说成未经许可出版电子出版物。家属说播放器是黄益梓自费买来后免费送出的，没有拿去销售，报道里写的是这种播放器，不是纸质传单。\n\n圣诞节当天，女儿Krystal Huang上传一段自拍视频。画面字幕是英文和中文对照，中文写着我父亲已经被关押了。她说这个圣诞节父亲仍要在铁窗里度过，到她开口时已经被关押超过17个月，并说父亲仅仅因为免费发放这些播放器就被判处6年半。宣判当天黄益梓拒绝视频出庭，被人从监室抬出，一度从椅子滑到地上，随后被按回椅子听宣判。家属在一审后数日提出上诉，他仍关在平阳县看守所，圣经还拿不到。\n\n对华援助协会12月8日的稿写，黄益梓今年52岁，2025年6月26日住所被搜查后带走，到宣判时羁押已超过17个月。同日被带走的其他几名浙江基督徒，后来获释或解除限制。家属和信徒事先被告知不能进入法庭旁听。\n\n女儿在同一段视频里说，这不是父亲第一次因信仰入狱，十多年前他曾两度被监禁，原因是公开反对浙江省拆除教堂十字架。自由亚洲电台写，她目前住在美国得州休斯顿，已经决定上诉，并请各地基督徒为父亲祷告，也为在中国因信仰被关押的人祷告。对华援助协会另写，2014年7月他因反对拆十字架被捕，2015年3月因扰乱社会秩序被判1年。那是旧案，不是这次6年6个月的刑期。\n\n播放器有没有销售、有没有获利，家属说没有，这段视频没有出示判决书原文，经营数额和具体条款还不能按判决书核对。把这段视频转出来的人写，免费发的圣经播放器也能按非法经营判6年半，并说这是拿刑法打压宗教自由。跟帖有人接着说当局不讲人权。这些是转发时的话和跟帖，不是判决书里的措辞。';
const han = text => (String(text).match(/\p{Script=Han}/gu) || []).length;
const count = han(body);
if (count < 400 || count > 1500) throw new Error('黄益梓更正稿' + count + '字');
if (title !== '黄益梓免费送圣经播放器，被判非法经营罪') throw new Error('标题不合格');

const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('缺少数据库密钥');
const headers = {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'};
const url = new URL('/rest/v1/articles', base);
url.searchParams.set('slug', 'eq.' + slug);
url.searchParams.set('select', 'id,title,summary,content,metadata,updated_at');
const read = await fetch(url, {headers});
if (!read.ok) throw new Error('读取失败 ' + read.status + ' ' + (await read.text()).slice(0, 200));
const rows = await read.json();
if (!rows.length) throw new Error('未找到黄益梓稿');
const row = rows[0];
if (row.title === title && String(row.content || '').includes('没有写他偷窃') && String(row.content || '').includes('未经许可出版电子出版物')) {
  console.log(JSON.stringify({slug, result: 'unchanged', han: han(row.content)}));
} else {
  const writeUrl = new URL('/rest/v1/articles', base);
  writeUrl.searchParams.set('id', 'eq.' + row.id);
  writeUrl.searchParams.set('updated_at', 'eq.' + row.updated_at);
  const savedResponse = await fetch(writeUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      title,
      summary,
      content: body,
      seo_title: title + '｜唐人日报',
      seo_description: summary,
      metadata: {...(row.metadata || {}), body_han: count, charge_lead: 'illegal-business-audio-players'},
    }),
  });
  const savedText = await savedResponse.text();
  if (!savedResponse.ok) throw new Error('改稿失败 ' + savedResponse.status + ' ' + savedText.slice(0, 300));
  const saved = JSON.parse(savedText);
  if (!saved.length) throw new Error('稿件已被其他人改过');
  console.log(JSON.stringify({slug, result: saved[0].title, han: count}));
}
