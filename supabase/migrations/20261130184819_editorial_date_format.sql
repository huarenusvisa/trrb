create or replace function public.trrb_editorial_date_digits(value text) returns text
language plpgsql immutable strict security invoker set search_path = '' as $fn$
declare remaining text := value; output text := ''; token text; rewritten text; token_at integer; number_text text; suffix text; number integer;
begin
  for token in select m[1] from regexp_matches(value, $rx$(https?://[^[:space:]<>"']+|<[^>]*>|`[^`]*`|[〇○Ｏ零一二三四五六七八九十百千两0-9]{1,12}[年月日])$rx$, 'g') as m loop
    token_at := strpos(remaining, token); rewritten := token;
    if token ~ '^[〇○Ｏ零一二三四五六七八九十百千两0-9]+[年月日]$' then
      suffix := right(token,1); number_text := left(token,char_length(token)-1);
      number := public.trrb_chinese_date_number(number_text);
      if (suffix = '年' and number between 1000 and 9999)
         or (suffix = '月' and number between 1 and 12)
         or (suffix = '日' and number between 1 and 31) then rewritten := number::text || suffix; end if;
    end if;
    output := output || left(remaining,token_at-1) || rewritten;
    remaining := substr(remaining,token_at+char_length(token));
  end loop;
  return output || remaining;
end $fn$;
do $$
begin
 if public.trrb_editorial_date_digits('二〇二六年九月三日、二○二四年十一月三十日、一九八二年六月十五日') <> '2026年9月3日、2024年11月30日、1982年6月15日' then raise exception 'Numeric date conversion failed'; end if;
 if public.trrb_editorial_date_digits('二千零二十四年十二月一日，等待三年和十个月') <> '2024年12月1日，等待三年和十个月' then raise exception 'Date boundaries failed'; end if;
 if public.trrb_editorial_date_digits('<a href="https://example.org/二〇二四年">二〇二四年</a> https://example.org/十一月') <> '<a href="https://example.org/二〇二四年">2024年</a> https://example.org/十一月' then raise exception 'URL preservation failed'; end if;
 if public.trrb_editorial_date_digits('2024年11月30日') <> '2024年11月30日' then raise exception 'Date normalization is not idempotent'; end if;
end $$;
