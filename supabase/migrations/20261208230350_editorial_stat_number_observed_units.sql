-- Add exact decimal 万亿 amounts, bounded Dow index points and observed units.
-- Keep protected spans, conservative compounds and article write gates unchanged.
-- A yard unit requires a clear following boundary, not a word such as 码头/码率
-- or an identifier such as 一百码A. This migration does not update article rows.

create or replace function public.trrb_chinese_stat_number(value text) returns numeric
language plpgsql immutable strict security invoker set search_path = '' as $fn$
declare
  v text := translate(value, '〇○Ｏ两', '零零零二'); left_part text; right_part text;
  c text; unit numeric; scale numeric := 1; n numeric; tail numeric;
  total numeric := 0; pending integer; last_unit integer := 10000;
  small_unit integer; saw_zero boolean := false; saw_unit boolean := false;
  split_at integer;
begin
  if v = '' or char_length(v) > 48 or v !~ '^[零一二三四五六七八九十百千万亿点]+$' then return null; end if;
  if v ~ '^一十' then return null; end if;
  if strpos(v, '点') > 0 then
    if char_length(v) - char_length(replace(v, '点', '')) <> 1 then return null; end if;
    -- 万亿 is one exact decimal multiplier; the reversed 亿万 remains invalid.
    if right(v, 2) = '万亿' then
      scale := 1000000000000;
      v := left(v, char_length(v) - 2);
    elsif right(v, 1) in ('万', '亿') then
      scale := case right(v, 1) when '万' then 10000 else 100000000 end;
      v := left(v, char_length(v) - 1);
    end if;
    split_at := strpos(v, '点'); left_part := left(v, split_at - 1); right_part := substr(v, split_at + 1);
    if right_part !~ '^[零一二三四五六七八九]{1,12}$' then return null; end if;
    n := public.trrb_chinese_stat_number(left_part);
    if n is null then return null; end if;
    return (n + ('0.' || translate(right_part, '零一二三四五六七八九', '0123456789'))::numeric) * scale;
  end if;
  if strpos(v, '亿') > 0 or strpos(v, '万') > 0 then
    c := case when strpos(v, '亿') > 0 then '亿' else '万' end;
    unit := case c when '亿' then 100000000 else 10000 end;
    if char_length(v) - char_length(replace(v, c, '')) <> 1 then return null; end if;
    split_at := strpos(v, c); left_part := left(v, split_at - 1); right_part := substr(v, split_at + 1);
    -- A bare 万/亿, or 万亿 shorthand without an explicit coefficient, is not a count.
    if left_part = '' then return null; end if;
    n := public.trrb_chinese_stat_number(left_part);
    if n is null or n <= 0 or n >= unit then return null; end if;
    if right_part = '' then return n * unit; end if;
    saw_zero := left(right_part, 1) = '零';
    if saw_zero then right_part := substr(right_part, 2); end if;
    tail := public.trrb_chinese_stat_number(right_part);
    if tail is null or tail <= 0 or tail >= unit then return null; end if;
    -- 一万二 / 一亿三 are ambiguous shorthand, not 10002 / 100000003.
    if not saw_zero and tail < unit / 10 then return null; end if;
    return n * unit + tail;
  end if;
  if v ~ '^[零一二三四五六七八九]$' then return translate(v, '零一二三四五六七八九', '0123456789')::numeric; end if;
  if v in ('百', '千') then return case v when '百' then 100 else 1000 end; end if;
  for i in 1..char_length(v) loop
    c := substr(v, i, 1);
    small_unit := case c when '千' then 1000 when '百' then 100 when '十' then 10 else null end;
    if small_unit is not null then
      if small_unit >= last_unit then return null; end if;
      if pending is null then
        if i = 1 and c = '十' then pending := 1; else return null; end if;
      end if;
      if saw_unit then
        if (not saw_zero and small_unit < last_unit / 10) or (saw_zero and small_unit >= last_unit / 10) then return null; end if;
      end if;
      total := total + pending * small_unit; pending := null;
      last_unit := small_unit; saw_unit := true; saw_zero := false;
    elsif c = '零' then
      if not saw_unit or pending is not null or saw_zero then return null; end if;
      saw_zero := true;
    else
      if pending is not null then return null; end if;
      pending := translate(c, '一二三四五六七八九', '123456789')::integer;
    end if;
  end loop;
  if pending is not null then
    if saw_unit and last_unit >= 100 and not saw_zero then return null; end if;
    if saw_zero and last_unit = 10 then return null; end if;
    total := total + pending;
  elsif saw_zero then return null;
  end if;
  if not saw_unit then return null; end if;
  return total;
end $fn$;
create or replace function public.trrb_editorial_number_digits(value text) returns text
language plpgsql immutable strict security invoker set search_path = '' as $fn$
declare
  remaining text := value; output text := ''; token text; rewritten text;
  token_at integer; before_text text; after_text text; number_text text; unit_text text;
  n numeric; denominator numeric; divisor numeric; remainder numeric; numerator numeric;
  index_value numeric;
  currency_match text[]; major_value numeric; minor_value numeric;
  currency_numeral text := '(?:[零〇○Ｏ一二两三四五六七八九十百千万亿]+|[0-9]+(?:,[0-9]{3})*)';
  currency_pattern text;
  approx_match text[];
  approx_suffix text := '(?:多|余)(?:美元|人民币|新台币|台币|港元|欧元|英镑|元(?!件|器|素|音|旦|气|首|凶|宇宙|数据|字符|化)|名|人)';
  duration_match text[]; duration_left numeric; duration_right numeric;
  unit_match text[]; arithmetic boolean; statistical_reference boolean; calendar_one boolean;
  plain_numeral_run text := '[零〇○Ｏ一二两三四五六七八九十百千万亿点0-9０-９][零〇○Ｏ一二两三四五六七八九十百千万亿点0-9０-９,.．]*(?![零〇○Ｏ一二两三四五六七八九十百千万亿点0-9０-９]|分之)';
  numeral_run text;
  compound_pattern text;
  units text := '(个百分点|个星期|个小时|个月|平方公里|平方英尺|平方米|公顷|公里|英里|英尺|千米|千克|公斤|小时|分钟|星期|美元|美金|港元|欧元|英镑|人民币|新台币|台币|美分|便士|天|日|月|年|周|秒|岁|次|人|名|户|例|起|宗|份|所|家|州|件|页|倍|元|米|吨|辆|笔|座|张|票|条|个|位|项|场|部|套|码(?=$|[[:space:]，。；、：！？,.!?:;）)]|左右|以上|以下|以外|以内|远|长)|字(?=$|[[:space:]，。；、：！？,.!?:;）)]|的)|克(?=$|[[:space:]，。；、：！？,.!?:;）)]|的))';
begin
  -- A complete major/minor currency amount may use small counts, including one.
  -- Match it atomically so a malformed amount never loses only one numeral.
  currency_pattern := currency_numeral || '(?:美元' || currency_numeral
    || '美分|英镑' || currency_numeral || '便士)(?=$|[[:space:]，。；、：！？,.!?:;（）()]|的)';
  -- Shared multipliers in ranges/lists are ambiguous (三至五万人、三和五万人).
  -- Protect the complete compound, including mixed digits and percentage prefixes.
  numeral_run := '(?:[零〇○Ｏ一二两三四五六七八九十百千万亿]+分之)?' || plain_numeral_run;
  compound_pattern := '(?:' || numeral_run || '(?:' || units || '|' || approx_suffix || '|[%％])?'
    || '(?:[[:space:]]*(?:至|到|—|–|－|~|～|-)[[:space:]]*'
    || numeral_run || '(?:' || units || '|' || approx_suffix || '|[%％])?)+'
    || '|' || plain_numeral_run || '(?:[[:space:]]*(?:至|到|—|–|－|~|～|-|、|以及|和|与|與|及|或)[[:space:]]*'
    || plain_numeral_run || ')+(?:' || units || '|' || approx_suffix || '|[%％])?'
    || '|(?:百分之|千分之)' || plain_numeral_run
    || '(?:[[:space:]]*(?:至|到|—|–|－|~|～|-|、|以及|和|与|與|及|或)[[:space:]]*'
    || plain_numeral_run || ')+(?!' || units || '))';
  -- Alternatives are ordered to protect quotations, URLs, markup and code first.
  -- Any numeral run is matched whole; never rewrite the tail of 50万美元/3万五千人.
  for token in select m[1] from regexp_matches(value,
    $rx$(?si)((?:^|\n)[ \t]*>[^\n]*(?:\n[ \t]*>[^\n]*)*|```.*?```|```(?:(?!```).)*$|~~~.*?~~~|~~~(?:(?!~~~).)*$|<code(?:[[:space:]][^>]*)?>.*?</code[[:space:]]*>|<pre(?:[[:space:]][^>]*)?>.*?</pre[[:space:]]*>|<blockquote(?:[[:space:]][^>]*)?>.*?</blockquote[[:space:]]*>|<blockquote(?:[[:space:]][^>]*)?>(?:(?!</blockquote[[:space:]]*>).)*$|<script(?:[[:space:]][^>]*)?>.*?</script[[:space:]]*>|<style(?:[[:space:]][^>]*)?>.*?</style[[:space:]]*>|<!--.*?-->|&(?:ldquo|#8220|#x201c);.*?&(?:rdquo|#8221|#x201d);|&(?:lsquo|#8216|#x2018);.*?&(?:rsquo|#8217|#x2019);|&quot;.*?&quot;|&#(?:34|39);.*?&#(?:34|39);|<[^>]*>|https?://[^[:space:]<>"'“”]+|!?\[[^\]]*\]\([^)]*\)|!?\[[^\]]*\]\[[^\]]*\]|\[[^\]]*\]:[^\n]*|`[^`]*(?:`|$)|“[^”]*(?:”|$)|‘[^’]*(?:’|$)|「[^」]*(?:」|$)|『[^』]*(?:』|$)|《[^》]*(?:》|$)|〈[^〉]*(?:〉|$)|"[^"]*(?:"|$)|'[^'\n]*(?:'|\n|$)|三天两头|四周|十年八年|(?:周[一二三四五六日天]){2,}|十年磨一剑|十年寒窗|三十年河东|三十年河西|三十而立|四十不惑|五十知天命|百年老店|百年好合|百年大计|千人计划|万人计划|万人空巷|千人一面|七月流火|五日京兆|三年五载|三日打鱼|三天打鱼两天晒网|十月革命|五月花号|十二月党人|$rx$ || compound_pattern || '|' || currency_pattern || $rx$|(?:[零〇○Ｏ一二两三四五六七八九十百千万亿]+分之)?[零〇○Ｏ一二两三四五六七八九十百千万亿点]+)$rx$, 'g') as m loop
    token_at := strpos(remaining, token);
    before_text := output || left(remaining, token_at - 1);
    after_text := substr(remaining, token_at + char_length(token));
    rewritten := token;
    if token ~ '^([零〇○Ｏ一二两三四五六七八九十百千万亿]+分之)?[零〇○Ｏ一二两三四五六七八九十百千万亿点]+$'
       and before_text !~ '([0-9０-９][,.．]?|第[[:space:]]*|[数數几幾上成]|分之)$'
       and after_text !~ '^[0-9０-９]' then
      number_text := regexp_replace(token, '^[零〇○Ｏ一二两三四五六七八九十百千万亿]+分之', '');
      n := public.trrb_chinese_stat_number(number_text);
      if n is null and number_text ~ '^[一二三四五六七八九][零〇○Ｏ一二三四五六七八九]{3}$' and after_text ~ '^年' then
        n := translate(number_text, '零〇○Ｏ一二三四五六七八九', '0000123456789')::numeric;
      end if;
      -- 点 is normally part of a decimal or clock time, not a general count unit.
      -- Recognize only large points in nearby, unquoted Dow-index prose.
      if n is null and strpos(token, '分之') = 0 and right(number_text, 1) = '点'
         and before_text ~ '(道指|道琼斯指数)[^。！？\n“”‘’「」『』《》〈〉"''`<>]{0,80}$'
         and (after_text = '' or after_text ~ '^[[:space:]，。；、：！？,.!?:;）)]' or after_text ~ '^关口') then
        index_value := public.trrb_chinese_stat_number(left(number_text, char_length(number_text) - 1));
        if index_value >= 1000 then
          rewritten := public.trrb_stat_number_text(index_value) || '点';
        end if;
      end if;
      if n is not null and (strpos(token, '分之') > 0 or number_text !~ '^[百千万亿]+$') then
        if left(token, 3) = '百分之' then rewritten := public.trrb_stat_number_text(n, false) || '%';
        elsif left(token, 3) = '千分之' then rewritten := public.trrb_stat_number_text(n / 10, false) || '%';
        elsif strpos(token, '分之') > 0 then
          denominator := public.trrb_chinese_stat_number(split_part(token, '分之', 1));
          -- Fractions of physical units and named tournament stages are not percentage labels.
          if denominator > 0 and denominator <= 1000000000 and n = trunc(n)
             and before_text ~ '(占|占比为|占比為|比例为|比例為|比重为|比重為|份额为|份額為|占比是|比例是|为总数的|為總數的|占总数的|占總數的)$'
             and (after_text = '' or after_text ~ '^[[:space:]，。；、：！？,.!?:;）)]' or after_text ~ '^的') then
            numerator := n; divisor := denominator;
            while divisor <> 0 loop
              remainder := mod(numerator, divisor); numerator := divisor; divisor := remainder;
            end loop;
            divisor := denominator / greatest(numerator, 1);
            while mod(divisor, 2) = 0 loop divisor := divisor / 2; end loop;
            while mod(divisor, 5) = 0 loop divisor := divisor / 5; end loop;
            -- Repeating fractions (e.g. 三分之一) remain exact, never rounded into false precision.
            if divisor = 1 and (n * 100 / denominator) * denominator = n * 100 then
              rewritten := public.trrb_stat_number_text(n * 100 / denominator, false) || '%';
            end if;
          end if;
        else
          -- Complete large integer amounts or headcounts keep their 多/余 suffix.
          -- Do not infer omitted multipliers, change smaller estimates, or rewrite
          -- an endpoint when a range/identifier boundary is present.
          approx_match := regexp_match(after_text, '^(' || approx_suffix || ')');
          if n >= 10000 and strpos(number_text, '点') = 0
             and approx_match is not null
             and before_text !~ '((编号|編號|案号|案號|代码|代碼|代号|代號|型号|型號|ID)[[:space:]:：#-]*|[A-Za-z0-9_#]|(?:至|到|—|–|－|~|～|-)[[:space:]]*)$'
             and substr(after_text, char_length(approx_match[1]) + 1)
               !~ '^[[:space:]]*(?:至|到|—|–|－|~|～|-)' then
            rewritten := public.trrb_stat_number_text(n);
          end if;
          unit_match := regexp_match(after_text, '^' || units);
          unit_text := coalesce(unit_match[1], '');
          -- Whole compounds are protected above. Chinese range/list endpoints may share
          -- a multiplier (三至五万人), so never normalize one endpoint alone.
          arithmetic := after_text ~ '^(除以|乘以)' or before_text ~ '(除以|乘以)$';
          -- Only explicit numeric-reference grammar admits a count without a unit.
          -- General bare numbers, names and identifiers remain untouched.
          statistical_reference := ((before_text ~ '用$' and after_text ~ '^去填'
              and after_text !~ '^去填[^，。；！？\n]{0,80}(编号|編號|案号|案號|代码|代碼|代号|代號|型号|型號|[Ii][Dd])')
            or after_text ~ '^(是|为)(特定)?(移民|签证)?配额($|[[:space:]，。；、：！？,.!?:;）)])')
            and before_text !~ '((编号|編號|案号|案號|代码|代碼|代号|代號|型号|型號|ID)[[:space:]:：#-]*|[A-Za-z0-9_#])$';
          calendar_one := n = 1 and ((after_text ~ '^月' and before_text ~ '[0-9]{4}年$')
            or (after_text ~ '^日' and before_text ~ '[0-9]{1,2}月$')
            or after_text ~ '^月[零〇○Ｏ一二两三四五六七八九十0-9]{1,3}日');
          -- Keep natural small counts (一名、两家、三种); normalize explicit durations/ratios.
          if (n <> 1 or calendar_one) and after_text !~ '^(人论坛|人論壇|人委员会|人委員會|年战争|年戰爭|日战争|日戰爭|年级|年級|次全国代表大会|次全國代表大會|周年纪念公园|周年紀念公園|週年紀念公園|年计划|年計劃|年规划|年規劃)'
             -- Word counts require the observed writing context. Decimal grams
             -- cannot turn 一千克/两千克 (kilograms) into a different unit spelling.
             and (unit_text <> '字' or (n >= 1000 and before_text ~ '撰写$'))
             and (unit_text <> '克' or strpos(number_text, '点') > 0)
             and ((unit_text <> '' and (n >= 10 or calendar_one or strpos(number_text, '点') > 0 or unit_text in ('天','日','个月','月','年','周','小时','个小时','分钟','秒','岁','倍','个百分点')))
             or ((arithmetic or statistical_reference) and n >= 10)) then
            if strpos(number_text, '点') > 0 and right(number_text, 2) = '万亿' then
              -- Preserve the readable multiplier and every supplied decimal place.
              -- Numeric rendering alone would shorten 一点五零万亿 to 1.5万亿.
              rewritten := public.trrb_stat_number_text(
                public.trrb_chinese_stat_number(split_part(number_text, '点', 1)), false)
                || '.' || translate(regexp_replace(split_part(number_text, '点', 2), '万亿$', ''),
                  '零〇○Ｏ一二两三四五六七八九', '00001223456789') || '万亿';
            else
              rewritten := public.trrb_stat_number_text(n, unit_text <> '年');
            end if;
          end if;
        end if;
      end if;
    end if;
    -- Protected spans have already been consumed whole. Accept only paired
    -- currencies with an integral minor amount below 100, outside ranges.
    if token ~ '(美分|便士)$'
       and before_text !~ '([0-9０-９]|第[[:space:]]*|[数數几幾上成]|(?:至|到|—|–|－|~|～|-)[[:space:]]*)$'
       and after_text !~ '^[[:space:]]*(?:至|到|—|–|－|~|～|-)' then
      currency_match := regexp_match(token, '^(' || currency_numeral || ')(美元|英镑)('
        || currency_numeral || ')(美分|便士)$');
      if currency_match is not null
         and ((currency_match[2] = '美元' and currency_match[4] = '美分')
           or (currency_match[2] = '英镑' and currency_match[4] = '便士')) then
        major_value := case when currency_match[1] ~ '^[0-9]' then replace(currency_match[1], ',', '')::numeric
          else public.trrb_chinese_stat_number(currency_match[1]) end;
        minor_value := case when currency_match[3] ~ '^[0-9]' then replace(currency_match[3], ',', '')::numeric
          else public.trrb_chinese_stat_number(currency_match[3]) end;
        if major_value >= 0 and major_value = trunc(major_value)
           and minor_value >= 0 and minor_value < 100 and minor_value = trunc(minor_value) then
          rewritten := (case when currency_match[1] ~ '^[0-9]' then currency_match[1]
            else public.trrb_stat_number_text(major_value) end) || currency_match[2]
            || (case when currency_match[3] ~ '^[0-9]' then currency_match[3]
              else public.trrb_stat_number_text(minor_value, false) end) || currency_match[4];
        end if;
      end if;
    end if;
    -- Both complete alternatives below 1,000 have no shared 万/亿 multiplier.
    -- Keep other lists/ranges protected, including abbreviated endpoints.
    if token ~ '或.*小时$'
       and before_text !~ '((编号|編號|案号|案號|代码|代碼|代号|代號|型号|型號|ID)[[:space:]:：#-]*|[A-Za-z0-9_#]|第[[:space:]]*|(?:至|到|—|–|－|~|～|-)[[:space:]]*)$'
       and (after_text = '' or after_text ~ '^[[:space:]，。；、：！？,.!?:;）)]' or after_text ~ '^(后|前|内|以上|以下|左右|延长|缩短|调整|不等|的)') then
      duration_match := regexp_match(token, '^([零〇○Ｏ一二两三四五六七八九十百]+)或([零〇○Ｏ一二两三四五六七八九十百]+)小时$');
      if duration_match is not null then
        duration_left := public.trrb_chinese_stat_number(duration_match[1]);
        duration_right := public.trrb_chinese_stat_number(duration_match[2]);
        if duration_left between 10 and 999 and duration_right between 10 and 999 then
          rewritten := public.trrb_stat_number_text(duration_left, false) || '或'
            || public.trrb_stat_number_text(duration_right, false) || '小时';
        end if;
      end if;
    end if;
    output := before_text || rewritten;
    remaining := after_text;
  end loop;
  return output || remaining;
end $fn$;

comment on function public.trrb_editorial_number_digits(text) is
  'Conservative exact Chinese statistical-numeral formatting. Preserves quotations, identifiers, ambiguous counts, URLs and markup; changes no publication state.';
