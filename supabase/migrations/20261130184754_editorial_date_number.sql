create or replace function public.trrb_chinese_date_number(value text) returns integer
language plpgsql immutable strict security invoker set search_path = '' as $$
declare v text := translate(value, '〇○Ｏ零两', '00002'); c text; digit integer := 0; total integer := 0; unit integer;
begin
  if v !~ '[十百千]' then
    v := translate(v, '一二三四五六七八九', '123456789');
    if v ~ '^[0-9]{1,8}$' then return v::integer; end if;
    return null;
  end if;
  for i in 1..char_length(v) loop
    c := substr(v,i,1);
    unit := case c when '十' then 10 when '百' then 100 when '千' then 1000 else null end;
    if unit is not null then
      total := total + (case when digit = 0 then 1 else digit end) * unit; digit := 0;
    else
      c := translate(c, '一二三四五六七八九', '123456789');
      if c !~ '^[0-9]$' then return null; end if;
      digit := c::integer;
    end if;
  end loop;
  return total + digit;
end $$;
