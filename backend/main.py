import os, sqlite3, secrets, hashlib, hmac, time, math, json, io
from contextlib import contextmanager
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from datetime import datetime, timedelta, timezone

ROOT=Path(__file__).resolve().parent.parent
DB_URL=os.getenv("DATABASE_URL","")
DB_FILE=os.getenv("CANTEEN_DB",str(ROOT/"canteen.sqlite3"))
PG=bool(DB_URL)
app=FastAPI(title="Canteen Cart API", version="1.0")
origins=os.getenv("ALLOWED_ORIGINS","http://localhost:8000,http://127.0.0.1:8000").split(",")
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_methods=["*"],allow_headers=["*"])
def uid(prefix=""): return prefix+secrets.token_hex(8).upper()
def now(): return int(time.time())
def fail(code,msg): raise HTTPException(code,msg)
def connect():
    if PG:
        import psycopg
        from psycopg.rows import dict_row
        c=psycopg.connect(DB_URL,row_factory=dict_row,connect_timeout=10)
        c.execute("SET search_path TO canteen")
        return c
    c=sqlite3.connect(DB_FILE,timeout=15,isolation_level=None)
    c.row_factory=sqlite3.Row;c.execute("PRAGMA foreign_keys=ON");return c
def sql(c,q,p=()):
    return c.execute(q.replace("?","%s") if PG else q,p)
def one(c,q,p=()):
    r=sql(c,q,p).fetchone();return dict(r) if r else None
def allrows(c,q,p=()):return [dict(r) for r in sql(c,q,p).fetchall()]
@contextmanager
def db(write=False):
    c=connect()
    try:
        if write:
            if PG:sql(c,"SELECT pg_advisory_xact_lock(834902)")
            else:sql(c,"BEGIN IMMEDIATE")
        yield c
        if write or PG:c.commit()
    except Exception:
        c.rollback();raise
    finally:c.close()
SCHEMA="""
CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, passhash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','admin')), created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS stations(id TEXT PRIMARY KEY, name TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity>=1));
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, diet TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0), stock INTEGER NOT NULL CHECK(stock>=0), prep INTEGER NOT NULL CHECK(prep>=0), station TEXT REFERENCES stations(id), refundable INTEGER NOT NULL CHECK(refundable IN (0,1)), active INTEGER NOT NULL CHECK(active IN (0,1)), art TEXT NOT NULL, description TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), customer TEXT NOT NULL, source TEXT NOT NULL, total INTEGER NOT NULL, refunded INTEGER NOT NULL DEFAULT 0, payment TEXT NOT NULL, created_at BIGINT NOT NULL, idem TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS order_items(id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), product_id TEXT NOT NULL REFERENCES products(id), name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), collected INTEGER NOT NULL DEFAULT 0, cancelled INTEGER NOT NULL DEFAULT 0, price INTEGER NOT NULL, refundable INTEGER NOT NULL, station TEXT REFERENCES stations(id), prep INTEGER NOT NULL, token INTEGER, state TEXT NOT NULL, created_at BIGINT NOT NULL, started BIGINT, CHECK(collected+cancelled<=quantity));
CREATE TABLE IF NOT EXISTS refunds(id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), item_id TEXT NOT NULL REFERENCES order_items(id), quantity INTEGER NOT NULL, amount INTEGER NOT NULL, reason TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS inventory(id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id), delta INTEGER NOT NULL, reason TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id,created_at);
CREATE INDEX IF NOT EXISTS queue_items ON order_items(station,state,created_at);
CREATE INDEX IF NOT EXISTS items_order ON order_items(order_id);
"""
STATIONS=[("S01","Wok & fast food",2),("S02","Meals & biryani",2),("S03","Juice bar",1),("S04","Tiffins & breakfast",3)]
# All variants are independent stock records. Prices and times are demo examples.
P=[]
def product(name,cat,diet,price,stock,prep,station,refund,art,desc):
    P.append((str(len(P)+1),name,cat,diet,price,stock,prep,station,int(refund),1,art,desc))
for n,pr,art in [("Potato chips",20,"chips"),("Chocolate biscuits",15,"biscuits"),("Chocolate bar",25,"chocolate"),("Salted crackers",15,"biscuits"),("Roasted peanuts",20,"chips")]:
    product(n,"Packaged snacks","Veg",pr,25,0,None,True,art,"Sealed snack • instant pickup")
for n,pr,art in [("Samosa",15,"samosa"),("Pastry",35,"pastry"),("Veg roll",30,"roll"),("Egg roll",40,"roll"),("Veg puff",20,"puff"),("Egg puff",25,"puff")]:
    product(n,"Fresh snacks","Egg" if "Egg" in n else "Veg",pr,18,0,None,False,art,"Freshly stocked • instant pickup")
for n,pr,art in [("Blue pen",10,"pen"),("Pencil",5,"pen"),("Notebook",40,"notebook"),("Eraser",5,"eraser"),("Highlighter",25,"pen")]:
    product(n,"Stationery","",pr,30,0,None,True,art,"Campus essentials • instant pickup")
for kind,art,base,pt in [("noodles","noodles",50,7),("fried rice","rice",55,8)]:
    for j,d in enumerate(["Veg","Egg","Chicken"]):
        product(d+" "+kind,"Fast food",d,base+j*10,20,pt+j,"S01",False,art,"Made to order • "+d+" option")
for d,price in [("Veg",55),("Chicken",75)]:
    product(d+" Manchuria","Fast food",d,price,15,9,"S01",False,"manchuria","Crispy, tossed in a tangy sauce")
for d,price in [("Veg",70),("Non-veg",95)]:
    product(d+" meals","Meals",d,price,20,6,"S02",False,"meals","Complete campus lunch plate")
for d,price in [("Veg",80),("Egg",90),("Chicken",110)]:
    product(d+" biryani","Biryani",d,price,20,10,"S02",False,"biryani","Fragrant rice and spices")
for n,pr in [("Mango",40),("Orange",30),("Watermelon",30),("Pineapple",40),("Lemon",25)]:
    product(n+" juice","Juices","Veg",pr,25,3,"S03",False,n.lower(),"Freshly prepared juice")
# Additional demo variants use reserved stable numeric IDs; existing inventory is untouched.
EXTRA_PRODUCTS=[
("Classic salted chips","Packaged snacks",20,"chips"),("Masala chips","Packaged snacks",20,"chips"),("Cream & onion chips","Packaged snacks",20,"chips"),("Tomato chips","Packaged snacks",20,"chips"),("Spicy cheese crisps","Packaged snacks",20,"chips"),("Kurkure Masala Munch","Packaged snacks",20,"chips"),("Kurkure Green Chutney","Packaged snacks",20,"chips"),("Butter cookies","Packaged snacks",25,"biscuits"),("Vanilla cream biscuits","Packaged snacks",15,"biscuits"),("Orange cream biscuits","Packaged snacks",15,"biscuits"),("Chocolate wafer","Packaged snacks",20,"chocolate"),("Milk chocolate","Packaged snacks",30,"chocolate"),("Dark chocolate","Packaged snacks",40,"chocolate"),("Cup noodles - masala","Packaged snacks",50,"noodles"),("Cup noodles - spicy","Packaged snacks",55,"noodles"),
("Frooti Mango 200ml","Cold drinks",20,"mango"),("Frooti Mango 600ml","Cold drinks",40,"mango"),("Maaza Mango 250ml","Cold drinks",25,"mango"),("Sprite 250ml","Cold drinks",25,"lemon"),("Pepsi 250ml","Cold drinks",25,"orange"),("Thums Up 250ml","Cold drinks",25,"orange"),("Orange soda","Cold drinks",30,"orange"),("Iced coffee","Cold drinks",50,"chocolate"),("Chocolate milk","Cold drinks",35,"chocolate"),("Strawberry milk","Cold drinks",35,"mango"),("Chilled water 500ml","Cold drinks",15,"lemon"),("Lemon iced tea","Cold drinks",35,"lemon"),("Mixed fruit juice","Cold drinks",35,"orange"),("Pineapple juice carton","Cold drinks",30,"pineapple"),
("Vanilla cone","Ice creams",30,"pastry"),("Chocolate cone","Ice creams",40,"chocolate"),("Butterscotch cone","Ice creams",40,"pastry"),("Mango kulfi","Ice creams",25,"mango"),("Pista kulfi","Ice creams",30,"pastry"),("Chocolate ice cream bar","Ice creams",35,"chocolate"),("Strawberry cup","Ice creams",30,"pastry"),("Vanilla cup","Ice creams",25,"pastry"),("Cookies & cream cup","Ice creams",45,"biscuits"),
("Veg sandwich","Fresh snacks",40,"roll"),("Cheese sandwich","Fresh snacks",45,"roll"),("Chocolate muffin","Fresh snacks",35,"pastry"),("Veg burger","Fresh snacks",50,"roll"),("Garlic bread","Fresh snacks",30,"puff")
]
for i,(name,category,price,art) in enumerate(EXTRA_PRODUCTS,10001):
    sealed=category in ("Packaged snacks","Cold drinks")
    P.append((str(i),name,category,"Veg",price,24,0,None,int(sealed),1,art,"Demo inventory • "+("Chilled pickup" if category in ("Cold drinks","Ice creams") else "Instant pickup")))
# Additional retail assortment; IDs are reserved separately from the original catalog.
CINEMA_PRODUCTS=[('Bingo Mad Angles Achari Masti', 'Packaged snacks', 20, 'chips'), ('Doritos Nacho Cheese', 'Packaged snacks', 30, 'chips'), ("Lay's Maxx Sizzling Barbeque", 'Packaged snacks', 30, 'chips'), ('Pringles Original', 'Packaged snacks', 65, 'chips'), ('Balaji Simply Salted Wafers', 'Packaged snacks', 20, 'chips'), ('Parle-G', 'Packaged snacks', 10, 'biscuits'), ('Good Day Cashew', 'Packaged snacks', 20, 'biscuits'), ('Oreo Vanilla Creme', 'Packaged snacks', 30, 'biscuits'), ('Hide & Seek Chocolate Chip', 'Packaged snacks', 30, 'biscuits'), ('Dark Fantasy Choco Fills', 'Packaged snacks', 40, 'biscuits'), ('Britannia Jim Jam', 'Packaged snacks', 25, 'biscuits'), ('KitKat', 'Packaged snacks', 30, 'chocolate'), ('Cadbury 5 Star', 'Packaged snacks', 20, 'chocolate'), ('Cadbury Perk', 'Packaged snacks', 10, 'chocolate'), ('Nestle Munch', 'Packaged snacks', 10, 'chocolate'), ('Snickers', 'Packaged snacks', 30, 'chocolate'), ('Cadbury Gems', 'Packaged snacks', 10, 'chocolate'), ('Milkybar', 'Packaged snacks', 20, 'chocolate'), ('Coca-Cola 250ml', 'Cold drinks', 25, 'orange'), ('Mountain Dew 250ml', 'Cold drinks', 25, 'lemon'), ('Sting 250ml', 'Cold drinks', 20, 'orange'), ('Amul Kool Badam 200ml', 'Cold drinks', 30, 'mango'), ("Kwality Wall's Feast Chocolate", 'Ice creams', 45, 'chocolate'), ('Amul Rajbhog Cup', 'Ice creams', 40, 'pastry'), ('Orange Ice Candy', 'Ice creams', 15, 'orange')]
for i,(name,category,price,art) in enumerate(CINEMA_PRODUCTS,11001):
    sealed=category in ("Packaged snacks","Cold drinks")
    P.append((str(i),name,category,"Veg",price,24,0,None,int(sealed),1,art,"Demo inventory • "+("Chilled pickup" if category in ("Cold drinks","Ice creams") else "Instant pickup")))


# Made-to-order South Indian tiffins. Stable reserved IDs and editable demo prices.
TIFFIN_PRODUCTS=[
    ("Idli (2 pcs)",25,4,"idli","Soft steamed rice idlis with chutney and sambar"),
    ("Bonda (3 pcs)",35,6,"bonda","Golden bondas served with chutney"),
    ("Vada (2 pcs)",30,5,"vada","Crisp lentil vadas with chutney and sambar"),
    ("Chapati (2 pcs)",45,7,"chapati","Soft chapatis with vegetable curry"),
    ("Parota (2 pcs)",45,7,"parota","Flaky layered parotas with vegetable curry"),
    ("Upma",30,5,"upma","Warm semolina upma with vegetables"),
    ("Dosa",35,6,"dosa","Golden crispy dosa with chutney and sambar"),
]
for i,(name,price,prep,art,desc) in enumerate(TIFFIN_PRODUCTS,20001):
    P.append((str(i),name,"Tiffins","Veg",price,40,prep,"S04",0,1,art,desc))

def ph(password,salt=None):
    salt=salt or secrets.token_hex(16)
    return salt+":"+hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(salt),210000).hex()
def validpass(p,stored):
    try:return hmac.compare_digest(ph(p,stored.split(":")[0]),stored)
    except Exception:return False
def seed(c):
    sql(c,"INSERT INTO settings(id,value) VALUES(?,?) ON CONFLICT(id) DO NOTHING",("open","1"))
    for r in STATIONS:sql(c,"INSERT INTO stations(id,name,capacity) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",r)
    for r in P:sql(c,"INSERT INTO products(id,name,category,diet,price,stock,prep,station,refundable,active,art,description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",r)
    if not one(c,"SELECT id FROM users WHERE role='admin'"):
        password=os.getenv("DEMO_ADMIN_PASSWORD","")
        if not password:raise RuntimeError("Set DEMO_ADMIN_PASSWORD before first launch")
        sql(c,"INSERT INTO users VALUES(?,?,?,?,?,?)",("ADMIN","admin@canteen.demo","Canteen Admin",ph(password),"admin",now()))
def init():
    with db(True) as c:
        if not PG:
            for stmt in SCHEMA.split(";"):
                if stmt.strip():sql(c,stmt)
        seed(c)
@app.on_event("startup")
def start():init()
class Credentials(BaseModel):
    email:str;password:str;name:Optional[str]=None
def session(c,u):
    token=secrets.token_urlsafe(32)
    sql(c,"INSERT INTO sessions VALUES(?,?,?)",(hashlib.sha256(token.encode()).hexdigest(),u["id"],now()+86400*7))
    return {"token":token,"user":{k:u[k] for k in ("id","name","email","role")}}
def auth(req:Request):
    token=req.headers.get("authorization","")
    if not token.startswith("Bearer "):fail(401,"Please sign in.")
    with db() as c:
        u=one(c,"SELECT users.id,name,email,role FROM users JOIN sessions ON sessions.user_id=users.id WHERE token_hash=? AND expires>?",(hashlib.sha256(token[7:].encode()).hexdigest(),now()))
    if not u:fail(401,"Session expired. Please sign in.")
    return u
def admin(u=Depends(auth)):
    if u["role"]!="admin":fail(403,"Admin access required.")
    return u
@app.get("/api/health")
def health():
    with db() as c:sql(c,"SELECT 1")
    return {"status":"ok","database":"supabase-postgres" if PG else "local-sqlite","payments":"simulation"}
@app.post("/api/auth/signup")
def signup(data:Credentials):
    email=data.email.strip().lower();name=(data.name or "").strip()
    if "@" not in email or len(email)>120 or len(data.password)<8 or len(data.password)>128 or not name or len(name)>60:fail(400,"Enter a name, valid email and a password of at least 8 characters.")
    with db(True) as c:
        if one(c,"SELECT id FROM users WHERE email=?",(email,)):fail(409,"Email already registered.")
        u={"id":uid("U"),"name":name,"email":email,"role":"student"}
        sql(c,"INSERT INTO users VALUES(?,?,?,?,?,?)",(u["id"],email,name,ph(data.password),"student",now()))
        return session(c,u)
@app.post("/api/auth/login")
def login(data:Credentials):
    with db(True) as c:
        u=one(c,"SELECT * FROM users WHERE email=?",(data.email.strip().lower(),))
        if not u or not validpass(data.password,u["passhash"]):fail(401,"Incorrect email or password.")
        return session(c,u)
@app.post("/api/auth/demo")
def demo():
    with db(True) as c:
        # Each demo visitor gets an isolated fake account; no personal data required.
        id=uid("D");u={"id":id,"name":"Demo Student","email":id.lower()+"@canteen.demo","role":"student"}
        sql(c,"INSERT INTO users VALUES(?,?,?,?,?,?)",(id,u["email"],u["name"],ph(secrets.token_urlsafe(24)),"student",now()))
        return session(c,u)
@app.get("/api/me")
def me(u=Depends(auth)):return u
def queues(c):
    stations={s["id"]:s for s in allrows(c,"SELECT * FROM stations")}
    active=allrows(c,"SELECT * FROM order_items WHERE station IS NOT NULL AND state IN ('Placed','Preparing') ORDER BY CASE WHEN state='Preparing' THEN 0 ELSE 1 END, created_at, token")
    result={};counts={s:0 for s in stations};ahead_orders={s:set() for s in stations}
    # Estimate the earliest free preparation slot independently at each station.
    lanes={s:[0.0]*max(1,stations[s]["capacity"]) for s in stations}
    for r in active:
        st=r["station"];qty=r["quantity"]-r["cancelled"]
        remaining=max(1,r["prep"]*qty - (max(0,(now()-r["started"])/60) if r["state"]=="Preparing" and r["started"] else 0))
        lane=min(range(len(lanes[st])),key=lambda j:lanes[st][j])
        start_wait=0 if r["state"]=="Preparing" else max(0,math.ceil(lanes[st][lane]))
        customers_ahead=len(ahead_orders[st]-{r["order_id"]})
        result[r["id"]]={"station_name":stations[st]["name"],"position":counts[st]+1,"ahead":customers_ahead,"requests_ahead":counts[st],"wait_minutes":start_wait,"prep_remaining":math.ceil(remaining),"eta":max(1,math.ceil(start_wait+remaining))}
        lanes[st][lane]+=remaining
        counts[st]+=1; ahead_orders[st].add(r["order_id"])
    next_wait={s:max(0,math.ceil(min(lanes[s]))) for s in stations}
    for s in stations:
        stations[s].update({"people_waiting":len(ahead_orders[s]),"active_requests":counts[s],"wait_minutes":next_wait[s]})
    return stations,result,next_wait,counts
# Serverless hosts may skip ASGI startup hooks. Install this additive catalog
# migration once per database, preserving existing order history and stock.
_market_catalog_ready=False
def ensure_market_catalog():
    global _market_catalog_ready
    if _market_catalog_ready:return
    with db(True) as c:
        marker=one(c,"SELECT value FROM settings WHERE id=?",("market_v3_seed",))
        if not marker:
            for r in P:
                if 10001<=int(r[0])<20001:
                    sql(c,"INSERT INTO products(id,name,category,diet,price,stock,prep,station,refundable,active,art,description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",r)
            sql(c,"INSERT INTO settings(id,value) VALUES(?,?) ON CONFLICT(id) DO NOTHING",("market_v3_seed","1"))
        # Independent migration: deployed databases may already have market_v3_seed.
        tiffin_marker=one(c,"SELECT value FROM settings WHERE id=?",("tiffins_v1_seed",))
        if not tiffin_marker:
            sql(c,"INSERT INTO stations(id,name,capacity) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",("S04","Tiffins & breakfast",3))
            for r in P:
                if int(r[0])>=20001:
                    sql(c,"INSERT INTO products(id,name,category,diet,price,stock,prep,station,refundable,active,art,description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",r)
            sql(c,"INSERT INTO settings(id,value) VALUES(?,?) ON CONFLICT(id) DO NOTHING",("tiffins_v1_seed","1"))
    _market_catalog_ready=True
@app.get("/api/catalog")
def catalog():
    ensure_market_catalog()
    with db() as c:
        st,qr,waits,counts=queues(c)
        products=allrows(c,"SELECT * FROM products WHERE active=1 ORDER BY CAST(id AS INTEGER)")
        for p in products:
            sid=p["station"]; station=st.get(sid,{})
            p["ahead"]=station.get("people_waiting",0)
            p["requests_ahead"]=counts.get(sid,0)
            p["wait_minutes"]=waits.get(sid,0)
            p["eta"]=p["wait_minutes"]+p["prep"] if sid else 0
            p["station_name"]=station.get("name","Instant pickup")
        return {"products":products,"stations":list(st.values()),"open":one(c,"SELECT value FROM settings WHERE id='open'")["value"]=="1","queue_counts":counts,"storage":"persistent" if PG else ("temporary" if DB_FILE.startswith("/tmp/") else "local")}
class Line(BaseModel):
    product_id:str;quantity:int=Field(ge=1,le=20)
class Checkout(BaseModel):
    items:list[Line]; idempotency_key:str=Field(min_length=8,max_length=120); success:bool=True;customer:Optional[str]=None
def event(c,pid,delta,reason):
    sql(c,"INSERT INTO inventory VALUES(?,?,?,?,?)",(uid("I"),pid,delta,reason,now()))
def format_order(c,r,qstats=None):
    st,qstats0,_,_=queues(c) if qstats is None else qstats
    rows=allrows(c,"SELECT * FROM order_items WHERE order_id=? ORDER BY created_at,id",(r["id"],))
    for i in rows:
        i["remaining"]=i["quantity"]-i["collected"]-i["cancelled"]
        i.update(qstats0.get(i["id"],{"position":0,"ahead":0,"requests_ahead":0,"wait_minutes":0,"prep_remaining":0,"eta":0,"station_name":st.get(i["station"],{}).get("name","Instant pickup")}))
        i["request_id"]="REQ-"+i["id"][-8:] if i["station"] else None
        i["queue_token"]=f"Q-{i['token']:03d}" if i["token"] else None
    r["items"]=rows;r["status"]="Completed" if all(i["remaining"]==0 for i in rows) else ("Ready" if all(i["state"] in ("Ready","Completed","Cancelled") for i in rows) else "In progress")
    r["net_paid"]=r["total"]-r["refunded"]
    return r
def checkout(c,data,u,source):
    if not data.success:fail(402,"Simulated payment failed. No order or stock change.")
    idem=u["id"]+":"+data.idempotency_key
    prior=one(c,"SELECT * FROM orders WHERE idem=?",(idem,))
    if prior:return format_order(c,prior)
    if one(c,"SELECT value FROM settings WHERE id='open'")["value"]!="1":fail(409,"Canteen is closed.")
    amounts={}
    for i in data.items:amounts[i.product_id]=amounts.get(i.product_id,0)+i.quantity
    if not amounts or len(amounts)>50:fail(400,"Cart is empty or too large.")
    lines=[];total=0
    for pid,qty in amounts.items():
        p=one(c,"SELECT * FROM products WHERE id=? AND active=1",(pid,))
        if not p or qty>20 or p["stock"]<qty:fail(409,"One or more items are out of stock; refresh your cart.")
        total+=p["price"]*qty;lines.append((p,qty))
    oid=uid("CC-");ts=now()
    cust=(data.customer or "Walk-in")[:60] if source=="walk-in" else u["name"]
    sql(c,"INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?)",(oid,None if source=="walk-in" else u["id"],cust,source,total,0,"PAID (DEMO)",ts,idem))
    for p,qty in lines:
        sql(c,"UPDATE products SET stock=stock-? WHERE id=?",(qty,p["id"]));event(c,p["id"],-qty,"Paid order "+oid)
        station=p["station"]; token=None
        if station:
            token=one(c,"SELECT COALESCE(MAX(token),0) AS max_token FROM order_items WHERE station=?",(station,))["max_token"]+1
        sql(c,"INSERT INTO order_items VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(uid("L"),oid,p["id"],p["name"],qty,0,0,p["price"],p["refundable"],station,p["prep"],token,"Placed" if station else "Ready",ts,None))
    return format_order(c,one(c,"SELECT * FROM orders WHERE id=?",(oid,)))
@app.post("/api/checkout")
def online(data:Checkout,u=Depends(auth)):
    ensure_market_catalog()
    if u["role"]!="student":fail(403,"Use the walk-in order screen.")
    with db(True) as c:return checkout(c,data,u,"online")
@app.get("/api/orders")
def orders(u=Depends(auth)):
    with db() as c:
        base=allrows(c,"SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 100",(u["id"],)) if u["role"]=="student" else allrows(c,"SELECT * FROM orders ORDER BY created_at DESC LIMIT 200")
        q=queues(c);return [format_order(c,r,q) for r in base]
def order_access(c,oid,u):
    r=one(c,"SELECT * FROM orders WHERE id=?",(oid.upper(),))
    if not r or (u["role"]!="admin" and r["user_id"]!=u["id"]):fail(404,"Order not found.")
    return r
@app.get("/api/orders/{oid}")
def order(oid:str,u=Depends(auth)):
    with db() as c:return format_order(c,order_access(c,oid,u))
@app.get("/api/orders/{oid}/qr")
def qr(oid:str,u=Depends(auth)):
    import qrcode
    from qrcode.image.svg import SvgPathImage
    with db() as c:r=order_access(c,oid,u)
    image=qrcode.make(r["id"],image_factory=SvgPathImage);buf=io.BytesIO();image.save(buf);buf.seek(0)
    return StreamingResponse(buf,media_type="image/svg+xml",headers={"Cache-Control":"private, no-store"})
@app.post("/api/admin/walkin")
def walkin(data:Checkout,u=Depends(admin)):
    ensure_market_catalog()
    with db(True) as c:return checkout(c,data,u,"walk-in")
class Change(BaseModel):
    action:str;quantity:int=Field(default=1,ge=1,le=20);reason:str="";minutes:Optional[int]=Field(default=None,ge=1,le=180)
@app.post("/api/orders/{oid}/items/{lid}")
def change(oid:str,lid:str,data:Change,u=Depends(auth)):
    with db(True) as c:
        r=order_access(c,oid,u)
        i=one(c,"SELECT * FROM order_items WHERE id=? AND order_id=?",(lid,r["id"]))
        if not i:fail(404,"Item not found.")
        rem=i["quantity"]-i["collected"]-i["cancelled"]
        if rem<=0:fail(409,"This item is already resolved.")
        a=data.action
        if a=="refund":
            exception=u["role"]=="admin" and data.reason.strip().startswith("Exception:")
            if not i["refundable"] and not exception:fail(409,"This item is non-refundable.")
            if data.quantity>rem:fail(409,"Only uncollected quantity can be refunded.")
            qty=data.quantity;amt=qty*i["price"]
            sql(c,"UPDATE order_items SET cancelled=cancelled+?,state=? WHERE id=?",(qty,"Cancelled" if qty==rem else i["state"],lid))
            sql(c,"UPDATE orders SET refunded=refunded+? WHERE id=?",(amt,r["id"]))
            # Only sealed eligible stock is restocked, never perishables.
            if i["refundable"]:
                sql(c,"UPDATE products SET stock=stock+? WHERE id=?",(qty,i["product_id"]));event(c,i["product_id"],qty,"Eligible refund "+r["id"])
            sql(c,"INSERT INTO refunds VALUES(?,?,?,?,?,?,?)",(uid("R"),r["id"],lid,qty,amt,(data.reason or "Uncollected eligible item")[:200],now()))
        else:
            if u["role"]!="admin":fail(403,"Only staff can update preparation or collection.")
            if a=="prepare":
                if i["state"]!="Placed" or not i["station"]:fail(409,"Item is not queued.")
                sql(c,"UPDATE order_items SET state='Preparing',started=? WHERE id=?",(now(),lid))
            elif a=="ready":
                if i["state"] not in ("Placed","Preparing") or not i["station"]:fail(409,"Item is not preparing.")
                sql(c,"UPDATE order_items SET state='Ready' WHERE id=?",(lid,))
            elif a=="eta":
                if i["state"] not in ("Placed","Preparing") or not i["station"] or data.minutes is None:fail(409,"Only queued/preparing items can have prep time adjusted.")
                sql(c,"UPDATE order_items SET prep=?,started=? WHERE id=?",(data.minutes,now() if i["state"]=="Preparing" else None,lid))
            elif a=="collect":
                if i["state"]!="Ready":fail(409,"Only ready items can be collected.")
                if data.quantity>rem:fail(409,"Quantity is already collected or cancelled.")
                sql(c,"UPDATE order_items SET collected=collected+?,state=? WHERE id=?",(data.quantity,"Completed" if data.quantity==rem else "Ready",lid))
            else:fail(400,"Unknown action.")
        return format_order(c,one(c,"SELECT * FROM orders WHERE id=?",(r["id"],)))
class Stock(BaseModel):
    name:str;category:str;diet:str="";price:int=Field(ge=0,le=9999);stock:int=Field(ge=0,le=99999);prep:int=Field(ge=0,le=180);station:Optional[str]=None;refundable:bool;active:bool=True;art:str="meals";description:str=""
@app.get("/api/admin/products")
def products(u=Depends(admin)):
    ensure_market_catalog()
    with db() as c:return allrows(c,"SELECT * FROM products ORDER BY CAST(id AS INTEGER)")
@app.put("/api/admin/products/{pid}")
def product_update(pid:str,p:Stock,u=Depends(admin)):
    with db(True) as c:
        if p.station and not one(c,"SELECT id FROM stations WHERE id=?",(p.station,)):fail(400,"Invalid station.")
        if bool(p.station)!=bool(p.prep):fail(400,"Prepared items must have a station and nonzero prep time.")
        old=one(c,"SELECT * FROM products WHERE id=?",(pid,))
        values=(p.name[:80],p.category[:40],p.diet[:20],p.price,p.stock,p.prep,p.station,int(p.refundable),int(p.active),p.art[:30],p.description[:140])
        if old:
            sql(c,"UPDATE products SET name=?,category=?,diet=?,price=?,stock=?,prep=?,station=?,refundable=?,active=?,art=?,description=? WHERE id=?",values+(pid,))
            if p.stock!=old["stock"]:event(c,pid,p.stock-old["stock"],"Admin stock adjustment")
        else:
            pid=str(one(c,"SELECT COALESCE(MAX(CAST(id AS INTEGER)),0) AS max_id FROM products")["max_id"]+1)
            sql(c,"INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",(pid,)+values)
            event(c,pid,p.stock,"New item")
        return one(c,"SELECT * FROM products WHERE id=?",(pid,))
class Open(BaseModel):open:bool
@app.put("/api/admin/settings")
def settings(data:Open,u=Depends(admin)):
    with db(True) as c:sql(c,"UPDATE settings SET value=? WHERE id='open'",("1" if data.open else "0",));return {"open":data.open}
class Capacity(BaseModel):capacity:int=Field(ge=1,le=20)
@app.put("/api/admin/stations/{sid}")
def capacity(sid:str,data:Capacity,u=Depends(admin)):
    with db(True) as c:
        if not one(c,"SELECT id FROM stations WHERE id=?",(sid,)):fail(404,"Station not found.")
        sql(c,"UPDATE stations SET capacity=? WHERE id=?",(data.capacity,sid));return {"ok":True}
@app.get("/api/admin/dashboard")
def dashboard(u=Depends(admin)):
    ensure_market_catalog()
    # Local campus day (IST); money is simulated.
    day=int(datetime.now(timezone(timedelta(hours=5,minutes=30))).replace(hour=0,minute=0,second=0,microsecond=0).timestamp())
    week=day-6*86400
    with db() as c:
        st,q,tot,counts=queues(c)
        ords=allrows(c,"SELECT * FROM orders ORDER BY created_at DESC LIMIT 200")
        formatted=[format_order(c,o,(st,q,tot,counts)) for o in ords]
        sales=one(c,"SELECT COALESCE(SUM(total),0) AS gross,COUNT(*) AS orders FROM orders WHERE created_at>=?",(day,))
        today_ref=one(c,"SELECT COALESCE(SUM(amount),0) AS value FROM refunds WHERE created_at>=?",(day,))["value"]
        weekly=one(c,"SELECT COALESCE(SUM(total),0) AS gross FROM orders WHERE created_at>=?",(week,))["gross"]
        weekrefund=one(c,"SELECT COALESCE(SUM(amount),0) AS value FROM refunds WHERE created_at>=?",(week,))["value"]
        chart=[]
        for j in range(7):
            d=week+j*86400
            gross=one(c,"SELECT COALESCE(SUM(total),0) AS value FROM orders WHERE created_at>=? AND created_at<?",(d,d+86400))["value"]
            chart.append({"date":datetime.fromtimestamp(d,timezone(timedelta(hours=5,minutes=30))).strftime("%a"),"gross":gross})
        top=allrows(c,"SELECT name,SUM(quantity-cancelled) AS quantity FROM order_items WHERE created_at>=? GROUP BY name ORDER BY quantity DESC LIMIT 5",(week,))
        return {"today":sales["gross"]-today_ref,"today_orders":sales["orders"],"refunds_today":today_ref,"weekly":weekly-weekrefund,"pending":sum(o["status"]!="Completed" for o in formatted),"orders":formatted,"stations":[dict(i,queued=counts[i["id"]]) for i in st.values()],"low_stock":allrows(c,"SELECT * FROM products WHERE stock<=5 AND active=1"),"top":top,"chart":chart,"refunds":allrows(c,"SELECT * FROM refunds ORDER BY created_at DESC LIMIT 50"),"open":one(c,"SELECT value FROM settings WHERE id='open'")["value"]=="1"}
FRONT=ROOT/"frontend"
if FRONT.exists():
    app.mount("/",StaticFiles(directory=str(FRONT),html=True),name="frontend")

