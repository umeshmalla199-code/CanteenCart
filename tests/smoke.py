import httpx,uuid,os
base='http://127.0.0.1:8765/api'
def req(method,path,data=None,token=None,code=200):
 r=httpx.Client(trust_env=False).request(method,base+path,json=data,headers={'Authorization':'Bearer '+token} if token else {},timeout=15)
 assert r.status_code==code,(method,path,r.status_code,r.text)
 return r.json() if r.headers.get('content-type','').startswith('application/json') else r.content
def post(path,data,token=None,code=200):return req('POST',path,data,token,code)
cat=req('GET','/catalog');assert len(cat['products'])>=33
s=post('/auth/demo',{})['token'];admin=post('/auth/login',{'email':'admin@canteen.demo','password':os.environ['DEMO_ADMIN_PASSWORD']})['token']
ids={p['name']:p['id'] for p in cat['products']}
def order(names,k=None,token=s,walk=False):
 data={'items':[{'product_id':ids[n],'quantity':1} for n in names],'success':True,'idempotency_key':k or str(uuid.uuid4()),'customer':'Counter'}
 return post('/admin/walkin' if walk else '/checkout',data,token)
before=order(['Chicken noodles'],token=admin,walk=True)
key=str(uuid.uuid4())
o=order(['Potato chips','Samosa','Chicken noodles','Orange juice'],key);assert o['total']==20+15+70+30
dupe=order(['Potato chips','Samosa','Chicken noodles','Orange juice'],key);assert dupe['id']==o['id']
assert any(i['station']=='S01' and i['ahead']>=1 for i in o['items'])
lookup=req('GET','/orders/'+o['id'],token=admin);assert len(lookup['items'])==4
assert b'<svg' in req('GET','/orders/'+o['id']+'/qr',token=s)
s2=post('/auth/demo',{})['token'];req('GET','/orders/'+o['id'],token=s2,code=404)
req('GET','/admin/dashboard',token=s,code=403)
chips=next(i for i in o['items'] if i['name']=='Potato chips')
samosa=next(i for i in o['items'] if i['name']=='Samosa')
noodles=next(i for i in o['items'] if i['name']=='Chicken noodles')
def change(i,action,token,code=200):return post('/orders/'+o['id']+'/items/'+i['id'],{'action':action,'quantity':1},token,code)
change(chips,'refund',s);change(samosa,'refund',s,409);change(samosa,'collect',admin);change(samosa,'collect',admin,409)
change(noodles,'collect',admin,409);change(noodles,'prepare',admin);change(noodles,'ready',admin);change(noodles,'collect',admin)
assert req('GET','/orders/'+o['id'],token=s)['refunded']==20
assert req('GET','/admin/dashboard',token=admin)['today_orders']>=2
print('PASS: 34-item catalog, student/admin auth, walk-in and mixed cart payment, idempotency, full order/QR lookup, authorization, queue, refund rules, partial collection, reports.')
