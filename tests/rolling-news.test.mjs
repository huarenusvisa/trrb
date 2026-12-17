import {plan,isHot,similar,validate,bucket} from '../scripts/rolling-news.mjs';
import assert from 'node:assert/strict';
for(const [h,n] of [[5,12],[8,27],[11,45],[17,75],[20,90],[21,100],[23,100]])assert.equal(plan(h,59),n);
for(const a of [{category_name:'中国热门头条'},{source_account:'@whyyoutouzhele'},{primary_section:'hot-headlines'},{automation_source:'rolling-hot'}])assert(isHot(a));
assert(!isHot({primary_section:'us-politics',source_account:'@DOJ_EOIR'}));
assert(similar('移民法官在纽约就职','移民法官在纽约就职。'));assert(!similar('华人捐款','移民政策'));
assert.equal(bucket('习近平会见特朗普'),3);
let a={title:'纽约法庭新增法官',en:'Court',summary:'移民法庭',body:'甲'.repeat(3500),tags:['法院','移民','纽约','法官','美国'],level:2};
assert.equal(validate(a,false).count,3500);
assert.throws(()=>validate({...a,title:'争议'},false));assert.throws(()=>validate({...a,tags:['法院']},false));
for(const [level,n] of [[0,800],[1,1500],[2,3500]]){validate({...a,level,body:'甲'.repeat(n)},true);assert.throws(()=>validate({...a,level,body:'甲'.repeat(n-1)},true))}
console.log('schedule, exclusions, deduplication and publishing limits passed')
