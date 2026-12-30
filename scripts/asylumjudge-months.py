"""Export public judge-level aggregates only. Run with the pinned DDP cases.parquet."""
from pathlib import Path
import json,sys,hashlib,gzip,duckdb
from datetime import datetime
from collections import defaultdict

# EOIR November 2026 extract, https://github.com/deportationdata/eoir/commit/3d5499fdd9d83bb14e75ad4e20f627e70824ad64
path=Path(sys.argv[1])
with path.open('rb') as f:
    sha=hashlib.file_digest(f,'sha256').hexdigest()
if sha!='8844ba0a234b574be79d562766e3bb414080689c723547f99bcd981ee4a86aca':
    raise ValueError('Inspect new EOIR snapshot and reporting dates before replacing the public aggregates')
out=Path(__file__).resolve().parents[1]/'data'
roster=json.loads((out/'asylumjudge-roster.json').read_text())['roster']
allowed={r['src']:r['code'] for r in roster if r['src']}
# Mirror the mutually exclusive relief categories used by generate-eoir-state-and-judge-periods.py.
GRANTS = {"FULL GRANT","GRANT","CONDITIONAL GRANT","IN COURT STIPULATED GRANT","PAPER STIPULATED GRANT"}
PARQUET_PATH=path
SCOPE_START,SCOPE_END='2020-01-01','2026-11-30'
grants_sql = ",".join("'" + value.replace("'", "''") + "'" for value in sorted(GRANTS))
path_sql = str(PARQUET_PATH).replace("'", "''")
con = duckdb.connect(config={'threads':4,'memory_limit':'2200MB'})
con.execute(f"""
  create temp view outcomes as with source as (
    select trim(judge_last) judge_name,trim(judge_code_last) ij_code, trim(court_last) court_name,
      upper(regexp_extract(trim(court_last), '\\(([^()]{{2,4}})\\)\\s*$', 1)) court_code,
      nullif(trim(nationality),'') nationality, nullif(trim(nationality_code),'') nationality_code,
      cast(ij_completion_date_last as date) decision_date,
      (year(cast(ij_completion_date_last as date)) + case when month(cast(ij_completion_date_last as date)) >= 10 then 1 else 0 end)::integer fiscal_year,
      upper(trim(asylum_decision_last)) asylum_outcome, upper(trim(withholding_decision_last)) withholding_outcome,
      upper(trim(cat_decision_last)) cat_outcome, upper(trim(adjustment_decision_last)) adjustment_outcome,
      upper(trim(non_lpr_cancellation_decision_last)) non_lpr_outcome, upper(trim(lpr_cancellation_decision_last)) lpr_outcome,
      upper(trim(case_outcome)) case_outcome
    from read_parquet('{path_sql}') where judge_last is not null and trim(judge_last) <> '' and court_last is not null and trim(court_last) <> ''
      and ij_completion_date_last is not null and cast(ij_completion_date_last as date) between date '{SCOPE_START}' and date '{SCOPE_END}'
      -- EOIR occasionally publishes internal test rows; OIT is explicitly named Oit Sd Test.
      and upper(regexp_extract(trim(court_last), '\\(([^()]{{2,4}})\\)\\s*$', 1)) <> 'OIT'
      and upper(trim(asylum_decision_last)) not in ('', 'NO APPLICATION')
  ) select *, case
    when asylum_outcome in ({grants_sql}) then 'grant'
    when withholding_outcome in ({grants_sql}) or cat_outcome in ({grants_sql}, 'GRANT WCAT')
      or case_outcome in ('REMOVE-INA WITHHOLDING GRANTED','REMOVE-CAT WITHHOLDING GRANTED','REMOVE-CAT DEFERRAL GRANTED','GRANT-CAT WITHHOLDING','GRANT-CAT DEFERRAL') then 'other_protection'
    when non_lpr_outcome in ({grants_sql}) or lpr_outcome in ({grants_sql}) then 'other_cancellation'
    when adjustment_outcome in ({grants_sql}) then 'other_adjustment'
    when case_outcome = 'VOLUNTARY DEPARTURE' then 'other_voluntary_departure'
    when case_outcome in ('TERMINATED','DISMISSED BY IJ','WITHDRAW','WITHDRAWN') or asylum_outcome in ('WITHDRAWN','ABANDONMENT') then 'other_withdrawn_or_terminated'
    when case_outcome in ('ADMINISTRATIVE CLOSING - OTHER','ADMINISTRATIVE CLOSURE','PROSECUTORIAL DISCRETION - ADMIN CLOSE','IN COURT PROSECUTORIAL DISCRETION - ADMIN CLOSURE') or asylum_outcome = 'ADMIN CLOSURE' then 'other_administrative_closure'
    when case_outcome = 'RELIEF GRANTED' or asylum_outcome = 'OTHER' then 'other_adjustment'
    when asylum_outcome = 'DENY' then 'deny' else null end outcome from source
""")
sums = """count(*)::bigint total, sum((outcome='grant')::integer)::bigint grants, sum((outcome='deny')::integer)::bigint denials,
  sum((outcome like 'other_%')::integer)::bigint other, sum((outcome='other_protection')::integer)::bigint protection,
  sum((outcome='other_cancellation')::integer)::bigint cancellation, sum((outcome='other_adjustment')::integer)::bigint adjustment,
  sum((outcome='other_voluntary_departure')::integer)::bigint voluntary, sum((outcome='other_withdrawn_or_terminated')::integer)::bigint withdrawn,
  sum((outcome='other_administrative_closure')::integer)::bigint administrative"""
con.execute("create temp table valid as select * from outcomes where outcome is not null")
for name,code in con.sql("select distinct judge_name,ij_code from valid").fetchall():
    if name in allowed and allowed[name]!=code: raise ValueError('Identity conflict '+name)
# The last judge recorded for a case need not have entered every earlier
# decision. Keep pre-appointment dates in the national series only. These
# reviewed new appointments have month precision, so use the first of the month.
con.execute('create temp table appointments (judge_name varchar primary key, start_month date)')
con.executemany('insert into appointments values (?,?)',[
    (r['src'],datetime.strptime(r['bio']['appointment_date'],'%B %Y').date())
    for r in roster if r.get('id') and r.get('src')
])
con.execute('''create temp view attributed as
  select valid.*, (start_month is null or decision_date>=start_month) as eligible
  from valid left join appointments using (judge_name)''')
unassigned=con.sql(f'''select strftime(decision_date,'%Y-%m'),{sums}
  from attributed where not eligible and decision_date>='2026-09-01'
  group by 1 order by 1''').fetchall()
print('Excluded pre-appointment dates from profiles', con.sql('select count(*),count(distinct judge_name) from attributed where not eligible').fetchall(),unassigned)
data=defaultdict(lambda:{'y':[],'m':[],'n':[]})
for label,group,clause in [('y','fiscal_year',''),('m',"strftime(decision_date,'%Y-%m')","and decision_date >= '2026-09-01'"),('n','fiscal_year,nationality,nationality_code','and fiscal_year >= 2024')]:
    rows=con.sql(f"""select judge_name,{group},{sums},min(decision_date),max(decision_date)
        from attributed where eligible and judge_name is not null {clause} group by all order by 1,2,3,4""").fetchall()
    for name,*vals in rows:
        if name not in allowed: continue
        count,g,d,o,*other=vals[-12:-2]
        if count!=g+d+o or sum(other)!=o: raise ValueError(name)
        data[name][label].append(vals)
for name in allowed:
    if not data[name]['y']: raise ValueError('No record for '+name)
    for y in data[name]['y']:
        if y[0]<2024:continue
        for idx in range(10):
            if sum(v[idx+3] for v in data[name]['n'] if v[0]==y[0])!=y[idx+1]:raise ValueError(name)
    if sum(t[1] for t in data[name]['m'] if t[0]>'2026-09')!=sum(t[1] for t in data[name]['y'] if t[0]==2027): raise ValueError(name)
months=con.sql(f"select strftime(decision_date,'%Y-%m'),{sums} from valid where decision_date >= '2026-09-01' group by 1 order by 1").fetchall()
print(months)
if len(months)!=3 or min(v[1] for v in months)<30000:raise ValueError('Incomplete reporting period')
for month,*totals in months:
    held=next((row[1:] for row in unassigned if row[0]==month),[0]*len(totals))
    if any(held[i]+sum(r[i+1] for p in data.values() for r in p['m'] if r[0]==month)!=n for i,n in enumerate(totals)):raise ValueError('Missing judge '+month)
raw=json.dumps(dict(sha=sha,scope_end=SCOPE_END,months=months,unassigned=unassigned,profiles=data),separators=(',',':'),sort_keys=True,default=str).encode()
(out/'asylumjudge-decisions.json.gz').write_bytes(gzip.compress(raw,mtime=0))
