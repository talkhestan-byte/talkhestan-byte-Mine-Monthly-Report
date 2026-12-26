from pathlib import Path
import sqlite3, secrets, hashlib, hmac, os, sys, json
from datetime import date, datetime, timedelta
from fastapi import FastAPI, Request, Form, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
import jdatetime

FROZEN=bool(getattr(sys,'frozen',False))
NO_LOGIN=False  # Authentication enabled for normal operation
BASE=Path(sys.executable).resolve().parent if FROZEN else Path(__file__).resolve().parent
RESOURCE_BASE=Path(getattr(sys,'_MEIPASS',BASE))
DATA=BASE/'data'; DATA.mkdir(exist_ok=True)
DB=DATA/'mine_report.sqlite3'
app=FastAPI(title='گزارش ماهیانه معدن')
app.mount('/static',StaticFiles(directory=str(RESOURCE_BASE/'static')),name='static')
templates=Jinja2Templates(directory=str(RESOURCE_BASE/'templates'))
SESSIONS={}

def conn():
 c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; c.execute('PRAGMA foreign_keys=ON'); return c

def pw_hash(p,s=None):
 s=s or secrets.token_hex(16); return s+'$'+hashlib.pbkdf2_hmac('sha256',p.encode(),bytes.fromhex(s),240000).hex()
def pw_ok(p,v):
 try:
  s,h=v.split('$',1); return hmac.compare_digest(pw_hash(p,s).split('$',1)[1],h)
 except Exception:return False

def init():
 c=conn(); c.executescript('''
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS user_permissions(user_id INTEGER PRIMARY KEY, permissions TEXT NOT NULL DEFAULT '{}', FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS daily(id INTEGER PRIMARY KEY,day TEXT UNIQUE NOT NULL,kind TEXT NOT NULL DEFAULT 'work',reason TEXT DEFAULT '',truck_count REAL DEFAULT 0,truck_weight REAL DEFAULT 0,bucket_count REAL DEFAULT 0,bucket_weight REAL DEFAULT 0,production REAL DEFAULT 0,sales_tons REAL NOT NULL DEFAULT 0,electricity REAL DEFAULT 0,insured_workers INTEGER DEFAULT 0,meal_count_per_person REAL DEFAULT 0,meal_type TEXT DEFAULT '',notes TEXT DEFAULT '');
 CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,day TEXT NOT NULL,name TEXT NOT NULL,tonnage REAL NOT NULL DEFAULT 0,FOREIGN KEY(day) REFERENCES daily(day) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS deliveries(id INTEGER PRIMARY KEY,day TEXT NOT NULL,kind TEXT NOT NULL,quantity REAL NOT NULL,unit TEXT NOT NULL DEFAULT 'تن',note TEXT DEFAULT '');
 CREATE TABLE IF NOT EXISTS cadastral(id INTEGER PRIMARY KEY,month TEXT NOT NULL,kind TEXT NOT NULL,tonnage REAL NOT NULL,note TEXT DEFAULT '');
 CREATE TABLE IF NOT EXISTS monthly_electricity(month TEXT PRIMARY KEY,kwh REAL NOT NULL DEFAULT 0,note TEXT DEFAULT '');
 CREATE TABLE IF NOT EXISTS drilling(id INTEGER PRIMARY KEY,day TEXT NOT NULL,holes TEXT NOT NULL,meters REAL NOT NULL DEFAULT 0,workers INTEGER NOT NULL DEFAULT 0,part_time REAL NOT NULL DEFAULT 0,leave_count INTEGER NOT NULL DEFAULT 0,kind TEXT NOT NULL DEFAULT 'work',reason TEXT DEFAULT '');
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,day TEXT NOT NULL,kind TEXT NOT NULL,description TEXT DEFAULT '',sample_no TEXT DEFAULT '');
 ''')
 for k,v in [('truck_weight','20'),('bucket_weight','2'),('mine_name','گزارش ماهیانه معدن'),('show_reports','1'),('show_analytics','1')]: c.execute('INSERT OR IGNORE INTO settings VALUES(?,?)',(k,v))
 if not c.execute('SELECT 1 FROM users').fetchone():
  user='admin'; password='1234'; c.execute('INSERT INTO users(username,password,role) VALUES(?,?,?)',(user,pw_hash(password),'manager')); (DATA/'initial_admin_credentials.txt').write_text(f'نام کاربری مدیر: {user}\\nرمز موقت: {password}\\nپس از ورود، رمز را تغییر دهید و این فایل را حذف کنید.\\n',encoding='utf-8')
 cols={x['name'] for x in c.execute('PRAGMA table_info(daily)').fetchall()}
 if 'meal_count_per_person' not in cols: c.execute("ALTER TABLE daily ADD COLUMN meal_count_per_person REAL NOT NULL DEFAULT 0")
 if 'meal_type' not in cols: c.execute("ALTER TABLE daily ADD COLUMN meal_type TEXT NOT NULL DEFAULT ''")
 if 'sales_tons' not in cols: c.execute("ALTER TABLE daily ADD COLUMN sales_tons REAL NOT NULL DEFAULT 0")
 if not c.execute("SELECT 1 FROM settings WHERE key='legacy_electricity_migrated'").fetchone():
  monthly_totals={}
  for old in c.execute("SELECT day,electricity FROM daily WHERE electricity>0").fetchall():
   jalali=jdatetime.date.fromgregorian(date=date.fromisoformat(old['day'])).strftime('%Y-%m')
   monthly_totals[jalali]=monthly_totals.get(jalali,0)+old['electricity']
  for jalali,total in monthly_totals.items(): c.execute('INSERT OR IGNORE INTO monthly_electricity(month,kwh) VALUES(?,?)',(jalali,total))
  c.execute("INSERT INTO settings(key,value) VALUES('legacy_electricity_migrated','1')")
 c.commit(); c.close()
init()


PERMISSION_LABELS={
 'dashboard.view':'مشاهده داشبورد','analytics.view':'مشاهده تحلیل',
 'daily.view':'مشاهده اطلاعات روزانه','daily.create':'ثبت اطلاعات روزانه','daily.edit':'ویرایش اطلاعات روزانه',
 'delivery.view':'مشاهده سوخت و آب','delivery.create':'ثبت سوخت و آب',
 'drilling.view':'مشاهده حفاری','drilling.create':'ثبت حفاری',
 'events.view':'مشاهده آزمایش و آتشباری','events.create':'ثبت آزمایش و آتشباری',
 'cadastral.view':'مشاهده کاداستر','cadastral.create':'ثبت کاداستر','cadastral.edit':'ویرایش کاداستر تا یک ماه گذشته'
}
def user_permissions(uid):
 r=rows('SELECT permissions FROM user_permissions WHERE user_id=?',(uid,))
 if not r:return {k:True for k in PERMISSION_LABELS}
 try:
  saved=json.loads(r[0]['permissions'])
  return {k:bool(saved.get(k,True if k=='cadastral.edit' else False)) for k in PERMISSION_LABELS}
 except Exception:return {'cadastral.edit':True}
def has_permission(u,key):
 return u.get('role')=='manager' or bool(user_permissions(u['id']).get(key,False))
def require_access(req,key):
 u=require(req)
 if not has_permission(u,key):raise HTTPException(403,'شما مجوز انجام این عملیات را ندارید')
 return u

def who(req):
 if NO_LOGIN: return {'id':0,'username':'اپراتور باسکول','role':'operator'}
 sid=req.cookies.get('mine_session'); return SESSIONS.get(sid)
def require(req,manager=False):
 u=who(req)
 if not u: raise HTTPException(401,'ابتدا وارد شوید')
 if manager and u['role']!='manager': raise HTTPException(403,'دسترسی مدیر لازم است')
 return u

def normalize_digits(value):
 value=str(value or '')
 for a,b in zip('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'): value=value.replace(a,b)
 return value.replace('/','-').strip()

def jdate(s):
 try:
  y,m,d=map(int,normalize_digits(s).split('-')); return jdatetime.date(y,m,d).togregorian().isoformat()
 except Exception: raise HTTPException(400,'تاریخ شمسی نامعتبر است؛ قالب 1405-01-01')
def jshow(s):
 try:return jdatetime.date.fromgregorian(date=date.fromisoformat(s)).strftime('%Y/%m/%d')
 except:return s

def rows(sql,args=()):
 c=conn(); r=c.execute(sql,args).fetchall(); c.close(); return r
@app.get('/',response_class=HTMLResponse)
def home(req:Request):
 u=who(req)
 if not u:return RedirectResponse('/login',303)
 now=datetime.now().astimezone()
 today=jdatetime.date.fromgregorian(date=now.date()).strftime('%Y-%m-%d')
 this_month=jdatetime.date.fromgregorian(date=now.date()).strftime('%Y-%m')
 return templates.TemplateResponse('manager.html' if u['role']=='manager' else 'index.html',{'request':req,'user':u,'today':today,'this_month':this_month,'manager':u['role']=='manager','permissions':user_permissions(u['id'])})
@app.get('/login',response_class=HTMLResponse)
def login_page(req:Request):
  if NO_LOGIN: return RedirectResponse('/',303)
  return templates.TemplateResponse('login.html',{'request':req,'error':''})
@app.post('/login')
def login(req:Request,username:str=Form(...),password:str=Form(...)):
 r=rows('SELECT * FROM users WHERE username=? AND active=1',(username,))
 if not r or not pw_ok(password,r[0]['password']):return templates.TemplateResponse('login.html',{'request':req,'error':'نام کاربری یا رمز عبور اشتباه است'},status_code=401)
 sid=secrets.token_urlsafe(32); SESSIONS[sid]={'id':r[0]['id'],'username':r[0]['username'],'role':r[0]['role']}
 out=RedirectResponse('/',303); out.set_cookie('mine_session',sid,httponly=True,samesite='lax'); return out
@app.post('/logout')
def logout(req:Request):
 sid=req.cookies.get('mine_session'); SESSIONS.pop(sid,None); out=RedirectResponse('/login',303); out.delete_cookie('mine_session'); return out
@app.post('/daily')
def save_daily(req:Request,day:str=Form(...),original_day:str=Form(''),kind:str=Form('work'),reason:str=Form(''),truck_count:float=Form(0),truck_weight:float=Form(0),bucket_count:float=Form(0),bucket_weight:float=Form(0),production:float=Form(0),sales_tons:float=Form(0),insured_workers:int=Form(0),meal_count_per_person:float=Form(0),meal_type:str=Form(''),notes:str=Form('')):
 new_day=jdate(day)
 current_j=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date()).strftime('%Y-%m')
 c=conn()
 try:
  if original_day:
   require_access(req,'daily.edit')
   source_day=jdate(original_day)
   if source_day[:7]!=current_j or new_day[:7]!=current_j:
    raise HTTPException(403,'ویرایش گزارش فقط در ماه جاری مجاز است')
   if not c.execute('SELECT id FROM daily WHERE day=?',(source_day,)).fetchone():
    raise HTTPException(404,'گزارش موردنظر پیدا نشد')
   if c.execute('SELECT id FROM daily WHERE day=? AND day<>?',(new_day,source_day)).fetchone():
    raise HTTPException(409,'برای تاریخ انتخاب‌شده گزارش دیگری وجود دارد')
   if min(truck_count,bucket_count,truck_weight,bucket_weight,production,sales_tons,insured_workers,meal_count_per_person)<0:
    raise HTTPException(400,'مقادیر منفی مجاز نیست')
   c.execute('''UPDATE daily SET day=?,kind=?,reason=?,truck_count=?,truck_weight=?,bucket_count=?,bucket_weight=?,production=?,sales_tons=?,insured_workers=?,meal_count_per_person=?,meal_type=?,notes=? WHERE day=?''',(new_day,kind,reason,truck_count,truck_weight,bucket_count,bucket_weight,production,sales_tons,insured_workers,meal_count_per_person,meal_type,notes,source_day))
  else:
   existing=c.execute('SELECT id FROM daily WHERE day=?',(new_day,)).fetchone()
   if existing:
    require_access(req,'daily.edit')
    if new_day[:7]!=current_j: raise HTTPException(403,'ویرایش گزارش فقط در ماه جاری مجاز است')
    raise HTTPException(400,'برای ویرایش گزارش، ابتدا از جدول ریز روزانه دکمه ویرایش را بزنید')
   require_access(req,'daily.create')
   if min(truck_count,bucket_count,truck_weight,bucket_weight,production,sales_tons,insured_workers,meal_count_per_person)<0:
    raise HTTPException(400,'مقادیر منفی مجاز نیست')
   c.execute('''INSERT INTO daily(day,kind,reason,truck_count,truck_weight,bucket_count,bucket_weight,production,sales_tons,insured_workers,meal_count_per_person,meal_type,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)''',(new_day,kind,reason,truck_count,truck_weight,bucket_count,bucket_weight,production,sales_tons,insured_workers,meal_count_per_person,meal_type,notes))
  c.commit()
 except:
  c.rollback()
  raise
 finally:
  c.close()
 return RedirectResponse('/',303)
@app.post('/delivery')
def delivery(req:Request,day:str=Form(...),diesel_quantity:float=Form(0),water_quantity:float=Form(0),note:str=Form('')):
 require_access(req,'delivery.create')
 if diesel_quantity<0 or water_quantity<0: raise HTTPException(400,'مقدار سوخت و آب نمی‌تواند منفی باشد')
 if diesel_quantity==0 and water_quantity==0: raise HTTPException(400,'مقدار گازوئیل یا آب را وارد کنید')
 c=conn()
 try:
  for kind,quantity in (('diesel',diesel_quantity),('water',water_quantity)):
   if quantity>0: c.execute('INSERT INTO deliveries(day,kind,quantity,unit,note) VALUES(?,?,?,?,?)',(jdate(day),kind,quantity,'تن',note))
  c.commit()
 finally: c.close()
 return RedirectResponse('/',303)
@app.post('/cadastral')
def cadastral(req:Request,month:str=Form(...),material_tonnage:float|None=Form(None),waste_tonnage:float=Form(0)):
 month=normalize_digits(month)
 try:
  jy,jm=map(int,month.split('-')); jdatetime.date(jy,jm,1)
 except Exception: raise HTTPException(400,'ماه شمسی نامعتبر است')
 if (material_tonnage is not None and material_tonnage<0) or waste_tonnage<0: raise HTTPException(400,'تناژ منفی مجاز نیست')
 now=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date())
 current=now.strftime('%Y-%m')
 previous=(jdatetime.date(now.year-1,12,1) if now.month==1 else jdatetime.date(now.year,now.month-1,1)).strftime('%Y-%m')
 c=conn()
 try:
  existing=c.execute('SELECT id FROM cadastral WHERE month=?',(month,)).fetchall()
  if existing:
   require_access(req,'cadastral.edit')
   if month not in (current,previous): raise HTTPException(403,'ویرایش فقط برای ماه جاری و ماه قبل مجاز است')
  else: require_access(req,'cadastral.create')
  for kind,value in ((('material',material_tonnage),) if material_tonnage is not None else ()) + (('waste',waste_tonnage),):
   found=c.execute('SELECT id FROM cadastral WHERE month=? AND kind=? ORDER BY id',(month,kind)).fetchall()
   if found:
    c.execute('UPDATE cadastral SET tonnage=? WHERE id=?',(value,found[0]['id']))
    for duplicate in found[1:]: c.execute('UPDATE cadastral SET tonnage=0 WHERE id=?',(duplicate['id'],))
   else:
    c.execute('INSERT INTO cadastral(month,kind,tonnage,note) VALUES(?,?,?,?)',(month,kind,value,''))
  c.commit()
 except:
  c.rollback()
  raise
 finally: c.close()
 return RedirectResponse('/',303)

@app.post('/electricity')
def save_monthly_electricity(req:Request,month:str=Form(...),kwh:float=Form(...),note:str=Form('')):
 month=normalize_digits(month)
 try:
  jy,jm=map(int,month.split('-')); jdatetime.date(jy,jm,1)
 except Exception: raise HTTPException(400,'ماه شمسی نامعتبر است')
 if kwh<0: raise HTTPException(400,'مصرف برق منفی مجاز نیست')
 now=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date())
 current=now.strftime('%Y-%m')
 previous=(jdatetime.date(now.year-1,12,1) if now.month==1 else jdatetime.date(now.year,now.month-1,1)).strftime('%Y-%m')
 c=conn(); existing=c.execute('SELECT month FROM monthly_electricity WHERE month=?',(month,)).fetchone()
 if existing:
  require_access(req,'cadastral.edit')
  if month not in (current,previous):
   c.close(); raise HTTPException(403,'ویرایش مصرف برق فقط برای ماه جاری و ماه قبل مجاز است')
 else: require_access(req,'cadastral.create')
 c.execute('INSERT INTO monthly_electricity(month,kwh,note) VALUES(?,?,?) ON CONFLICT(month) DO UPDATE SET kwh=excluded.kwh,note=excluded.note',(month,kwh,note))
 c.commit(); c.close(); return RedirectResponse('/',303)
@app.post('/drilling')
def drilling(req:Request,day:str=Form(...),holes:str=Form(...),meters:float=Form(...),workers:int=Form(...),part_time:float=Form(0),leave_count:int=Form(0),kind:str=Form('work'),reason:str=Form('')):
 require_access(req,'drilling.create'); c=conn();c.execute('INSERT INTO drilling(day,holes,meters,workers,part_time,leave_count,kind,reason) VALUES(?,?,?,?,?,?,?,?)',(jdate(day),holes,meters,workers,part_time,leave_count,kind,reason));c.commit();c.close();return RedirectResponse('/',303)
@app.post('/event')
def event(req:Request,day:str=Form(...),kind:str=Form(...),description:str=Form(''),sample_no:str=Form('')):
 require_access(req,'events.create'); c=conn();c.execute('INSERT INTO events(day,kind,description,sample_no) VALUES(?,?,?,?)',(jdate(day),kind,description,sample_no));c.commit();c.close();return RedirectResponse('/',303)
@app.post('/settings')
def settings(req:Request,truck_weight:float=Form(...),bucket_weight:float=Form(...),show_reports:str=Form('off'),show_analytics:str=Form('off')):
 require(req,True); c=conn();c.executemany('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',[('truck_weight',str(truck_weight)),('bucket_weight',str(bucket_weight)),('show_reports','1' if show_reports=='on' else '0'),('show_analytics','1' if show_analytics=='on' else '0')]);c.commit();c.close();return RedirectResponse('/',303)
@app.post('/users')
def add_user(req:Request,username:str=Form(...),password:str=Form(...),role:str=Form('operator')):
 require(req,True)
 if len(password)<6:raise HTTPException(400,'رمز عبور حداقل ۶ نویسه باشد')
 c=conn();
 try:c.execute('INSERT INTO users(username,password,role) VALUES(?,?,?)',(username,pw_hash(password),'manager' if role=='manager' else 'operator'));c.commit()
 except sqlite3.IntegrityError:raise HTTPException(400,'نام کاربری تکراری است')
 finally:c.close()
 return RedirectResponse('/',303)

@app.post('/api/users/{uid}/update')
async def update_user(req:Request,uid:int):
 require(req,True)
 data=await req.json()
 username=str(data.get('username','')).strip()
 password=str(data.get('password',''))
 active=1 if data.get('active',True) else 0
 if not username: raise HTTPException(400,'نام کاربری الزامی است')
 if password and len(password)<6: raise HTTPException(400,'رمز عبور حداقل ۶ نویسه باشد')
 c=conn()
 try:
  target=c.execute('SELECT id,role FROM users WHERE id=?',(uid,)).fetchone()
  if not target: raise HTTPException(404,'کاربر پیدا نشد')
  if target['role']=='manager': raise HTTPException(400,'ویرایش حساب مدیر از این بخش مجاز نیست')
  if username=='admin': raise HTTPException(400,'این نام کاربری رزرو شده است')
  if c.execute('SELECT id FROM users WHERE username=? AND id<>?',(username,uid)).fetchone():
   raise HTTPException(400,'این نام کاربری قبلاً ثبت شده است')
  if password:
   c.execute('UPDATE users SET username=?,password=?,active=? WHERE id=?',(username,pw_hash(password),active,uid))
  else:
   c.execute('UPDATE users SET username=?,active=? WHERE id=?',(username,active,uid))
  c.commit()
  return {'ok':True,'message':'اطلاعات کاربر ذخیره شد'}
 except:
  c.rollback()
  raise
 finally:
  c.close()

@app.get('/monthly-report',response_class=HTMLResponse)
def monthly_report(req:Request,month:str=''):
 u=require_access(req,'dashboard.view')
 if not month: month=jdatetime.date.today().strftime('%Y-%m')
 month=normalize_digits(month)
 try:
  jy,jm=map(int,month.split('-')); first=jdatetime.date(jy,jm,1)
  nxt=jdatetime.date(jy+1,1,1) if jm==12 else jdatetime.date(jy,jm+1,1)
 except Exception: raise HTTPException(400,'ماه شمسی نامعتبر است')
 sg=first.togregorian().isoformat(); eg=nxt.togregorian().isoformat()
 daily_rows=rows('SELECT * FROM daily WHERE day>=? AND day<? ORDER BY day',(sg,eg))
 electricity_row=rows('SELECT kwh FROM monthly_electricity WHERE month=?',(month,))
 delivery_rows=rows('SELECT * FROM deliveries WHERE day>=? AND day<? ORDER BY day',(sg,eg))
 deliveries={}
 for x in delivery_rows:
  z=deliveries.setdefault(x['day'],{'diesel':0.0,'water':0.0})
  if x['kind'] in z: z[x['kind']]+=x['quantity']
 report=[]
 for x in daily_rows:
  day=x['day']; inc=x['truck_count']*x['truck_weight']+x['bucket_count']*x['bucket_weight']; dl=deliveries.get(day,{})
  report.append(dict(x,display_day=jshow(day),incoming=inc,electricity=0,diesel=dl.get('diesel',0),water=dl.get('water',0)))
 totals={'trucks':sum(x['truck_count'] for x in report),'truck_tons':sum(x['truck_count']*x['truck_weight'] for x in report),'buckets':sum(x['bucket_count'] for x in report),'loader_tons':sum(x['bucket_count']*x['bucket_weight'] for x in report),'incoming':sum(x['incoming'] for x in report),'production':sum(x['production'] for x in report),'sales':sum(x['sales_tons'] for x in report),'electricity':electricity_row[0]['kwh'] if electricity_row else 0,'diesel':sum(x['diesel'] for x in report),'water':sum(x['water'] for x in report),'insured':sum(x['insured_workers'] for x in report),'worked':sum(1 for x in report if x['kind']=='work'),'holidays':sum(1 for x in report if x['kind']=='holiday'),'meal':sum(x['meal_count_per_person'] for x in report),'meal_days':sum(1 for x in report if x['meal_count_per_person']>0)}
 drill=rows("SELECT * FROM drilling WHERE day>=? AND day<? AND kind='work'",(sg,eg))
 totals['drilling_meters']=sum(x['meters'] for x in drill)
 totals['drilling_days']=len(drill)
 opening_rows=rows('SELECT COALESCE(SUM(production-sales_tons),0) AS balance FROM daily WHERE day<?',(sg,))
 totals['opening_stock']=opening_rows[0]['balance'] if opening_rows else 0
 totals['stock_difference']=totals['opening_stock']+totals['production']-totals['sales']
 return templates.TemplateResponse('monthly_report.html',{'request':req,'month':month,'rows':report,'totals':totals,'user':u,'generated':jdatetime.datetime.now().strftime('%Y/%m/%d %H:%M')})


@app.get('/api/day/{day}/edit')
def get_day_for_edit(req:Request,day:str):
 require_access(req,'daily.edit')
 try:
  gregorian_day=date.fromisoformat(day)
  day_month=jdatetime.date.fromgregorian(date=gregorian_day).strftime('%Y-%m')
 except Exception: raise HTTPException(400,'تاریخ نامعتبر است')
 current_month=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date()).strftime('%Y-%m')
 if day_month!=current_month: raise HTTPException(403,'ویرایش اطلاعات روزانه فقط برای ماه جاری مجاز است')
 c=conn()
 try:
  daily_row=c.execute('SELECT * FROM daily WHERE day=?',(day,)).fetchone()
  if not daily_row: raise HTTPException(404,'گزارش روز پیدا نشد')
  return {'daily':dict(daily_row),
   'deliveries':[dict(x) for x in c.execute('SELECT * FROM deliveries WHERE day=? ORDER BY id',(day,)).fetchall()],
   'drilling':[dict(x) for x in c.execute('SELECT * FROM drilling WHERE day=? ORDER BY id',(day,)).fetchall()],
   'events':[dict(x) for x in c.execute('SELECT * FROM events WHERE day=? ORDER BY id',(day,)).fetchall()]}
 finally: c.close()

@app.post('/api/day/{day}/edit')
async def save_day_edit(req:Request,day:str):
 require_access(req,'daily.edit')
 try:
  gregorian_day=date.fromisoformat(day)
  day_month=jdatetime.date.fromgregorian(date=gregorian_day).strftime('%Y-%m')
 except Exception: raise HTTPException(400,'تاریخ نامعتبر است')
 current_month=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date()).strftime('%Y-%m')
 if day_month!=current_month: raise HTTPException(403,'ویرایش اطلاعات روزانه فقط برای ماه جاری مجاز است')
 payload=await req.json()
 daily_data=payload.get('daily') or {}
 c=conn()
 try:
  c.execute('BEGIN IMMEDIATE')
  old=c.execute('SELECT id FROM daily WHERE day=?',(day,)).fetchone()
  if not old: raise HTTPException(404,'گزارش روز پیدا نشد')
  fields=('kind','reason','truck_count','truck_weight','bucket_count','bucket_weight','production','sales_tons','insured_workers','meal_count_per_person','meal_type','notes')
  vals=[daily_data.get(k) for k in fields]
  if vals[7] is None: vals[7]=0
  if any(v is None for v in vals[2:9]): raise HTTPException(400,'فیلدهای عددی گزارش روز کامل نیستند')
  try:
   numeric=[float(daily_data.get(k,0) or 0) for k in ('truck_count','truck_weight','bucket_count','bucket_weight','production','sales_tons','insured_workers','meal_count_per_person')]
   if any(v<0 for v in numeric): raise HTTPException(400,'مقادیر منفی مجاز نیست')
  except (TypeError,ValueError): raise HTTPException(400,'مقادیر عددی نامعتبر است')
  c.execute('UPDATE daily SET kind=?,reason=?,truck_count=?,truck_weight=?,bucket_count=?,bucket_weight=?,production=?,sales_tons=?,insured_workers=?,meal_count_per_person=?,meal_type=?,notes=? WHERE day=?',tuple(vals)+(day,))
  specs=(('deliveries','deliveries',('kind','quantity','unit','note')),('drilling','drilling',('holes','meters','workers','part_time','leave_count','kind','reason')),('events','events',('kind','description','sample_no')))
  for table,key,columns in specs:
   items=payload.get(key,[])
   if not isinstance(items,list): raise HTTPException(400,'ساختار اطلاعات '+key+' نامعتبر است')
   for item in items:
    rid=item.get('id')
    if not isinstance(rid,int): raise HTTPException(400,'شناسه رکورد نامعتبر است')
    owned=c.execute('SELECT id FROM '+table+' WHERE id=? AND day=?',(rid,day)).fetchone()
    if not owned: raise HTTPException(409,'یکی از رکوردهای روز تغییر کرده یا متعلق به این تاریخ نیست')
    if table=='deliveries':
     q=float(item.get('quantity',0))
     if q<0: raise HTTPException(400,'مقدار سوخت یا آب منفی مجاز نیست')
     values=[item.get(k,'') for k in columns]
     values[1]=q
    elif table=='drilling':
     values=[item.get(k,'') for k in columns]
     if float(item.get('meters',0))<0 or int(item.get('workers',0))<0 or float(item.get('part_time',0))<0 or int(item.get('leave_count',0))<0: raise HTTPException(400,'مقادیر حفاری منفی مجاز نیست')
    else: values=[item.get(k,'') for k in columns]
    assignments=','.join(k+'=?' for k in columns)
    c.execute('UPDATE '+table+' SET '+assignments+' WHERE id=? AND day=?',tuple(values)+(rid,day))
  c.commit()
  return {'ok':True,'message':'تمام اطلاعات این روز ذخیره شد'}
 except:
  c.rollback()
  raise
 finally: c.close()

@app.get('/api/summary')
def summary(req:Request,month:str=''):
 require_access(req,'dashboard.view')
 if not month: month=jdatetime.date.today().strftime('%Y-%m')
 month=normalize_digits(month)
 start=jdate(month+'-01'); y,m=map(int,month.split('-')); nextm=jdatetime.date(y+1,1,1) if m==12 else jdatetime.date(y,m+1,1); end=nextm.togregorian().isoformat()
 d=rows('SELECT * FROM daily WHERE day>=? AND day<? ORDER BY day',(start,end)); deliveries=rows('SELECT * FROM deliveries WHERE day>=? AND day<? ORDER BY day',(start,end)); drill=rows('SELECT * FROM drilling WHERE day>=? AND day<? ORDER BY day',(start,end)); ev=rows('SELECT * FROM events WHERE day>=? AND day<? ORDER BY day',(start,end)); cad=rows('SELECT * FROM cadastral WHERE month=? ORDER BY id DESC',(month,)); electricity=rows('SELECT * FROM monthly_electricity WHERE month=?',(month,))
 incoming=sum(x['truck_count']*x['truck_weight']+x['bucket_count']*x['bucket_weight'] for x in d if x['kind']=='work'); production=sum(x['production'] for x in d); sales=sum(x['sales_tons'] for x in d); worked=sum(1 for x in d if x['kind']=='work');
 opening=rows('SELECT COALESCE(SUM(production-sales_tons),0) AS balance FROM daily WHERE day<?',(start,))[0]['balance']
 current_month=jdatetime.date.fromgregorian(date=datetime.now().astimezone().date()).strftime('%Y-%m')
 return {'month':month,'current_month':current_month,'days':len(d),'worked_days':worked,'holidays':sum(1 for x in d if x['kind']=='holiday'),'incoming_tons':round(incoming,3),'production_tons':round(production,3),'sales_tons':round(sales,3),'opening_stock':round(opening,3),'stock_difference':round(opening+production-sales,3),'electricity':round(electricity[0]['kwh'],3) if electricity else 0,'diesel_tons':round(sum(x['quantity'] for x in deliveries if x['kind']=='diesel'),3),'water_tons':round(sum(x['quantity'] for x in deliveries if x['kind']=='water'),3),'drilling_meters':round(sum(x['meters'] for x in drill if x['kind']=='work'),2),'drilling_days':sum(1 for x in drill if x['kind']=='work'),'cadastral_waste':sum(x['tonnage'] for x in cad if x['kind']=='waste'),'cadastral_material':sum(x['tonnage'] for x in cad if x['kind']=='material'),'cadastral_mineral_total':round(sum(x['tonnage'] for x in cad if x['kind'] in ('material','waste')),3),'events':len(ev),'daily':[dict(x,display_day=jshow(x['day']),incoming=round(x['truck_count']*x['truck_weight']+x['bucket_count']*x['bucket_weight'],3)) for x in d] if has_permission(who(req),'daily.view') else [],'deliveries':[dict(x,display_day=jshow(x['day'])) for x in deliveries] if has_permission(who(req),'delivery.view') else [],'drilling':[dict(x,display_day=jshow(x['day'])) for x in drill] if has_permission(who(req),'drilling.view') else [],'events_list':[dict(x,display_day=jshow(x['day'])) for x in ev] if has_permission(who(req),'events.view') else [],'cadastral':[dict(x) for x in cad] if has_permission(who(req),'cadastral.view') else [],'electricity_record':dict(electricity[0]) if electricity and has_permission(who(req),'cadastral.view') else None}
@app.get('/api/clock')
def server_clock(req:Request):
 require(req)
 now=datetime.now().astimezone()
 jalali=jdatetime.datetime.fromgregorian(datetime=now.replace(tzinfo=None)).strftime('%Y/%m/%d')
 return {'date':jalali,'time':now.strftime('%H:%M:%S'),'datetime':jalali+' '+now.strftime('%H:%M:%S'),'timezone':str(now.tzinfo)}

@app.get('/api/settings')
def get_settings(req:Request):
 require(req);return {x['key']:x['value'] for x in rows('SELECT * FROM settings')}
@app.get('/api/users')
def get_users(req:Request):
 require(req,True);return [dict(x,password='',permissions=user_permissions(x['id'])) for x in rows('SELECT id,username,role,active FROM users')]
@app.post('/users/{uid}/toggle')
def toggle_user(req:Request,uid:int):
 require(req,True);c=conn();c.execute('UPDATE users SET active=1-active WHERE id=? AND username<>\'admin\'',(uid,));c.commit();c.close();return RedirectResponse('/',303)


@app.get('/api/analytics')
def analytics(req:Request,mode:str='daily',month:str='',year:int=1405,start_date:str='',end_date:str=''):
 require_access(req,'analytics.view')
 if mode not in ('daily','monthly','range'): raise HTTPException(400,'نوع تحلیل نامعتبر است')
 if mode=='range':
  sg=jdate(start_date); eg=jdate(end_date)
  if eg<sg: raise HTTPException(400,'تاریخ پایان نباید قبل از تاریخ شروع باشد')
  if (date.fromisoformat(eg)-date.fromisoformat(sg)).days>730: raise HTTPException(400,'بازه انتخابی حداکثر دو سال است')
  ds=rows('SELECT * FROM daily WHERE day>=? AND day<=? ORDER BY day',(sg,eg)); electricity_by_day={}
  ls=rows('SELECT day,kind,quantity FROM deliveries WHERE day>=? AND day<=? ORDER BY day',(sg,eg))
  dm={x['day']:x for x in ds}; lm={}
  for x in ls:
   z=lm.setdefault(x['day'],{'diesel':None,'water':None})
   if x['kind'] in z:z[x['kind']]=(z[x['kind']] or 0)+x['quantity']
  points=[]; cur=date.fromisoformat(sg); last=date.fromisoformat(eg)
  while cur<=last:
   k=cur.isoformat(); d=dm.get(k); l=lm.get(k,{})
   points.append({'label':jshow(k),'production':round(d['production'],3) if d else None,'sales':round(d['sales_tons'],3) if d else None,'incoming':round(d['truck_count']*d['truck_weight']+d['bucket_count']*d['bucket_weight'],3) if d else None,'diesel':round(l['diesel'],3) if l.get('diesel') is not None else None,'water':round(l['water'],3) if l.get('water') is not None else None,'electricity':None})
   cur+=timedelta(days=1)
  return {'mode':mode,'period':start_date+' تا '+end_date,'points':points}
 if mode=='daily':
  if not month: month=jdatetime.date.today().strftime('%Y-%m')
  month=normalize_digits(month)
  try:
   jy,jm=map(int,month.split('-'))
   start=jdatetime.date(jy,jm,1)
   nxt=jdatetime.date(jy+1,1,1) if jm==12 else jdatetime.date(jy,jm+1,1)
  except Exception: raise HTTPException(400,'ماه شمسی نامعتبر است')
  start_g=start.togregorian().isoformat(); end_g=nxt.togregorian().isoformat()
  ds=rows('SELECT * FROM daily WHERE day>=? AND day<? ORDER BY day',(start_g,end_g)); monthly_electricity={x['month']:x['kwh'] for x in rows('SELECT month,kwh FROM monthly_electricity WHERE month>=? AND month<?',(f'{jy}-{jm:02d}',f'{jy}-{jm+1:02d}' if jm<12 else f'{jy+1}-01'))}
  ls=rows('SELECT day,kind,quantity FROM deliveries WHERE day>=? AND day<? ORDER BY day',(start_g,end_g))
  dm={x['day']:x for x in ds}; lm={}
  for x in ls:
   z=lm.setdefault(x['day'],{'diesel':None,'water':None})
   if x['kind'] in z:z[x['kind']]=(z[x['kind']] or 0)+x['quantity']
  points=[]; cur=start.togregorian(); last=nxt.togregorian()-timedelta(days=1)
  while cur<=last:
   k=cur.isoformat(); d=dm.get(k); l=lm.get(k,{})
   points.append({'label':jshow(k),'production':round(d['production'],3) if d else None,'sales':round(d['sales_tons'],3) if d else None,'incoming':round(d['truck_count']*d['truck_weight']+d['bucket_count']*d['bucket_weight'],3) if d else None,'diesel':round(l['diesel'],3) if l.get('diesel') is not None else None,'water':round(l['water'],3) if l.get('water') is not None else None,'electricity':None})
   cur+=timedelta(days=1)
  return {'mode':mode,'period':month,'points':points}
 try: year=int(normalize_digits(year)); start=jdatetime.date(year,1,1); end=jdatetime.date(year+1,1,1)
 except Exception: raise HTTPException(400,'سال شمسی نامعتبر است')
 sg=start.togregorian().isoformat(); eg=end.togregorian().isoformat()
 ds=rows('SELECT * FROM daily WHERE day>=? AND day<? ORDER BY day',(sg,eg)); electricity_rows=rows('SELECT month,kwh FROM monthly_electricity WHERE month>=? AND month<?',(f'{year}-01',f'{year+1}-01'))
 ls=rows('SELECT day,kind,quantity FROM deliveries WHERE day>=? AND day<? ORDER BY day',(sg,eg))
 buckets={}
 for i in range(1,13):
  key=f'{year}-{i:02d}'; buckets[key]={'label':f'{i:02d}','production':0.0,'sales':0.0,'incoming':0.0,'water':0.0,'electricity':0.0,'has_daily':False,'has_electricity':False,'has_diesel':False,'has_water':False}
 for d in ds:
  jd=jdatetime.date.fromgregorian(date=date.fromisoformat(d['day'])); b=buckets[f'{jd.year}-{jd.month:02d}']
  b['has_daily']=True;b['production']+=d['production'];b['sales']+=d['sales_tons'];b['incoming']+=d['truck_count']*d['truck_weight']+d['bucket_count']*d['bucket_weight']
 for e in electricity_rows:
  b=buckets[e['month']]; b['electricity']=e['kwh']; b['has_electricity']=True
 for x in ls:
  jd=jdatetime.date.fromgregorian(date=date.fromisoformat(x['day'])); b=buckets[f'{jd.year}-{jd.month:02d}']
  if x['kind']=='diesel':b['diesel']+=x['quantity'];b['has_diesel']=True
  if x['kind']=='water':b['water']+=x['quantity'];b['has_water']=True
 points=[]
 for b in buckets.values():
  points.append({'label':b['label'],'production':round(b['production'],3) if b['has_daily'] else None,'sales':round(b['sales'],3) if b['has_daily'] else None,'incoming':round(b['incoming'],3) if b['has_daily'] else None,'electricity':round(b['electricity'],3) if b['has_electricity'] else None,'diesel':round(b['diesel'],3) if b['has_diesel'] else None,'water':round(b['water'],3) if b['has_water'] else None})
 return {'mode':mode,'period':str(year),'points':points}

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='0.0.0.0', port=int(os.environ.get('MINE_REPORT_PORT','8090')), reload=False)

@app.post('/users/{uid}/permissions')
async def set_user_permissions(req:Request,uid:int):
 require(req,True)
 data=await req.json()
 allowed={k:bool(data.get(k,False)) for k in PERMISSION_LABELS}
 c=conn()
 target=c.execute('SELECT role FROM users WHERE id=?',(uid,)).fetchone()
 if not target:
  c.close();raise HTTPException(404,'کاربر پیدا نشد')
 if target['role']=='manager':
  c.close();raise HTTPException(400,'سطح دسترسی مدیر قابل تغییر نیست')
 c.execute('INSERT INTO user_permissions(user_id,permissions) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET permissions=excluded.permissions',(uid,json.dumps(allowed,ensure_ascii=False)))
 c.commit();c.close()
 return {'ok':True,'permissions':allowed}
