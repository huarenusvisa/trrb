-- Preserve each protected span at its original position. Replacing short tokens
-- globally can corrupt later long numeric literals, URLs, HTML and code.
-- Keep the existing heading cleanup and protected-token grammar unchanged.
CREATE OR REPLACE FUNCTION public.trrb_chinese_commas(v text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare remaining text; output text := ''; m text[]; token_at integer;
begin
 -- article-heading-marker-cleanup
 v:=regexp_replace(v,'(^|[\n\r]|\\n)[[:blank:]]*#{2,6}[[:blank:]]*','\1','g');
 -- article-inline-hash-cleanup
 v:=regexp_replace(v,'#{2,}[[:blank:]]*','','g');
 if v is null or v !~ '[㐀-鿿]' or position(',' in v)=0 then return v; end if;
 remaining := v;
 -- Convert only unprotected text before each token; never insert sentinels.
 for m in select regexp_matches(v,'(https?://[^[:space:]<>"，。]+|<[^>]+>|```[^`]*```|`[^`]+`|[0-9]+(?:,[0-9]{3})+(?:\.[0-9]+)?)','g') loop
   token_at := strpos(remaining, m[1]);
   output := output || replace(left(remaining, token_at - 1), ',', '，') || m[1];
   remaining := substr(remaining, token_at + char_length(m[1]));
 end loop;
 return output || replace(remaining, ',', '，');
end $function$;
