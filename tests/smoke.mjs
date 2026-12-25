import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../public/_worker.js';
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0002_admin.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0003_self_service.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0004_marketplace.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0005_buyer_account.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0006_boutique_pro.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('../migrations/0007_boutique_integrale.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL("../migrations/0008_password_recovery.sql",import.meta.url),"utf8"));
const DB={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:db.prepare(sql).run(...args)})}}}},async batch(items){db.exec('BEGIN');try{const res=[];for(const item of items)res.push(await item.run());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}};
const m=new Map(),kv={get:async(k,o)=>o?.type==='json'?JSON.parse(m.get(k)||'null'):m.get(k)||null,put:async(k,v)=>m.set(k,v),delete:async k=>m.delete(k)};
const store=new Map(), R2={put:async(k,v)=>store.set(k,await new Response(v).arrayBuffer()),get:async k=>store.has(k)?{body:store.get(k)}:null,delete:async k=>store.delete(k)};
const env={DB,KV:kv,R2,MEGA_SETUP_SECRET:'secret-test-123456'};
let cookie='';
async function req(path,method='GET',data,expected=200){const headers={Cookie:cookie,Origin:'https://finalmega.test'};let body;if(data instanceof FormData)body=data;else if(data!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(data)}const r=await worker.fetch(new Request('https://finalmega.test/api/'+path,{method,headers,body}),env);const text=await r.text();let v;try{v=JSON.parse(text)}catch{v=text}assert.equal(r.status,expected,path+' '+text);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return v}
assert.equal((await req('catalog')).length,16);
await req('setup','POST',{secret:'wrong',name:'Test',email:'root@example.com',password:'test-password-123'},403);
await req('setup','POST',{secret:env.MEGA_SETUP_SECRET,name:'Test',email:'root@example.com',password:'test-password-123'},201);
await req('setup','POST',{secret:env.MEGA_SETUP_SECRET,name:'Test',email:'root2@example.com',password:'test-password-123'},409);
await req('login','POST',{email:'root@example.com',password:'test-password-123'});
assert.equal((await req('me')).role,'superadmin');const root=cookie;
const t=(await req('admin/tenants','POST',{name:'Entreprise A'},201)).id;
const t2=(await req('admin/tenants','POST',{name:'Entreprise B'},201)).id;
await req('admin/subscriptions','POST',{tenant_id:t,product_id:'banque',plan:'STANDARD',status:'active'});
await req('admin/subscriptions','POST',{tenant_id:t,product_id:'boutique',plan:'STANDARD',status:'active'});
await req('admin/users','POST',{tenant_id:t,name:'Admin A',email:'a@example.com',role:'admin',password:'test-password-123'},201);
await req('admin/users','POST',{tenant_id:t2,name:'Admin B',email:'b@example.com',role:'admin',password:'test-password-123'},201);
await req('login','POST',{email:'a@example.com',password:'test-password-123'});const acookie=cookie;
await req('admin/tenants','GET',undefined,403);
const suffix='?tenant='+t;
const client=(await req('records/banque/clients'+suffix,'POST',{data:{'Nom et prénoms':'Client test','Contact':'123'}},201)).id;
const type=(await req('records/banque/types_comptes'+suffix,'POST',{data:{'Intitulé':'Epargne'}},201)).id;
const account=(await req('bank/accounts'+suffix,'POST',{client_id:client,type_id:type},201)).id;
await req('bank/movements'+suffix,'POST',{account_id:account,kind:'credit',type:'Dépôt',amount:10000,fee:0},201);
await req('bank/movements'+suffix,'POST',{account_id:account,kind:'debit',type:'Retrait',amount:20000,fee:0},400);
const movement=(await req('bank/movements'+suffix,'POST',{account_id:account,kind:'debit',type:'Retrait',amount:1000,fee:0},201)).id;
assert.equal((await req('bank/accounts'+suffix)).rows[0].balance,9000);
await req('bank/movements'+suffix,'PATCH',{id:movement,reason:'Erreur'});
assert.equal((await req('bank/accounts'+suffix)).rows[0].balance,10000);
await req('bank/movements'+suffix,'PATCH',{id:movement,reason:'Erreur'},400);
assert.throws(()=>db.prepare('DELETE FROM bank_movements WHERE id=?').run(movement));
await req('records/banque/clients'+suffix,'DELETE',{ids:[client]});
assert.equal((await req('records/banque/clients'+suffix)).total,1);
const form=new FormData();form.set('tenant',t);form.set('product','banque');form.set('record',client);form.set('file',new File(['test'],'test.txt'));const f=(await req('files','POST',form,201)).id;
assert.equal(await req('files/'+f),'test');
await req('login','POST',{email:'b@example.com',password:'test-password-123'});
await req('records/banque/clients'+suffix,'GET',undefined,403);
await req('files/'+f,'GET',undefined,403);
cookie=root;await req('admin/products/banque','PATCH',{enabled:false});
cookie=acookie;await req('bank/accounts'+suffix,'GET',undefined,403);
console.log('OK: 16 logiciels, initialisation, rôles, cloisonnement, abonnements, banque, immutabilité, fichiers R2 et catalogue KV.');
cookie=root;
await req('admin/products/banque','PATCH',{enabled:true});
await req('admin/plans/STANDARD','PATCH',{name:'STANDARD',price:2500,duration_days:30,max_users:0,status:'active'});
cookie='';
await req('register','POST',{name:'Compte public',company:'Mon entreprise',contact:'0700000000',email:'public@example.com',password:'test-password-123',confirm:'wrong',accept:true},400);
await req('register','POST',{name:'Compte public',company:'Mon entreprise',contact:'0700000000',email:'public@example.com',password:'test-password-123',confirm:'test-password-123',accept:true},201);
const publicCookie=cookie, me=await req('me');assert.equal(me.role,'admin');assert.ok(me.tenant_id);
assert.equal((await req('self-service/catalog')).products.length,16);
assert.equal((await req('subscriptions')).length,0);
await req('self-service/trial','POST',{product_id:'banque'},201);
await req('self-service/trial','POST',{product_id:'banque'},409);
assert.equal((await req('subscriptions')).length,1);
assert.equal((await req('bank/accounts?tenant='+me.tenant_id)).total,0);
await req('admin/products','GET',undefined,403);
await req('self-service/requests','POST',{product_id:'boutique',plan_id:'STANDARD',expected_price:1,method:'Wave'},409);
const request=(await req('self-service/requests','POST',{product_id:'boutique',plan_id:'STANDARD',expected_price:2500,method:'Wave',reference:'TEST-WAVE-0001'},201)).id;
await req('self-service/requests','POST',{product_id:'boutique',plan_id:'STANDARD',expected_price:2500,method:'Wave'},409);
await req('records/boutique/produits?tenant='+me.tenant_id,'GET',undefined,403);
await req('admin/requests/'+request,'PATCH',{status:'approved',reference:'TEST-WAVE-0001',verified:true},403);
cookie=root;
await req('admin/requests/'+request,'PATCH',{status:'approved',reference:'TEST-WAVE-0001',verified:false},400);
await req('admin/requests/'+request,'PATCH',{status:'approved',reference:'TEST-WAVE-0001',verified:true});
await req('admin/requests/'+request,'PATCH',{status:'approved',reference:'TEST-WAVE-0001',verified:true},409);
cookie=publicCookie;
assert.equal((await req('subscriptions')).length,2);
const catalog=await req('self-service/catalog');assert.equal(catalog.payments.length,1);assert.equal(catalog.payments[0].amount,2500);
const expiry=catalog.products.find(x=>x.id==='boutique').expires;
const renewal=(await req('self-service/requests','POST',{product_id:'boutique',plan_id:'STANDARD',expected_price:2500,method:'Wave',reference:'TEST-WAVE-0002'},201)).id;
cookie=root;await req('admin/requests/'+renewal,'PATCH',{status:'approved',reference:'TEST-WAVE-0002',verified:true});
cookie=publicCookie;
assert.ok((await req('self-service/catalog')).products.find(x=>x.id==='boutique').expires>expiry);
await req('self-service/cancel','POST',{product_id:'banque'});
await req('bank/accounts?tenant='+me.tenant_id,'GET',undefined,403);
await req('self-service/trial','POST',{product_id:'banque'},409);
await req('account','PATCH',{name:'Nouveau nom',company:'Organisation',contact:'0500000000'});
assert.equal((await req('account')).tenant.name,'Organisation');
const pending=(await req('self-service/requests','POST',{product_id:'hotel',plan_id:'STANDARD',expected_price:2500,method:'Wave'},201)).id;
await req('self-service/requests','PATCH',{id:pending});
cookie=root;
await req('admin/requests/'+pending,'PATCH',{status:'approved',verified:true,reference:'TEST-WAVE-0003'},409);
console.log('OK V1.1: inscription publique, création isolée, catalogue, essai unique, paiement validé, renouvellement, résiliation et profil.');
cookie=acookie;
await req('records/banque/clients?tenant='+t+'&id='+client,'GET',undefined,200);
assert.equal((await req('records/banque/clients?tenant='+t+'&id='+client)).rows[0].id,client);
assert.equal((await req('bank/accounts?tenant='+t+'&id='+account)).rows[0].id,account);
assert.equal((await req('bank/movements?tenant='+t+'&id='+movement)).rows[0].id,movement);
cookie=publicCookie;
await req('records/boutique/produits?tenant='+me.tenant_id+'&id='+client,'GET',undefined,404);
env.ASSETS={fetch:async r=>new Response(new URL(r.url).pathname)};
assert.equal(await (await worker.fetch(new Request('https://finalmega.test/apps/banque/clients'),env)).text(),'/');
assert.equal(await (await worker.fetch(new Request('https://finalmega.test/routes.js'),env)).text(),'/routes.js');
console.log('OK V1.2: fiches par identifiant, accès cloisonnés et réécriture des routes HTML.');
// V1.3: deux vrais vendeurs, un acheteur séparé et un panier multi-boutiques.
cookie=root;await req('admin/subscriptions','POST',{tenant_id:t2,product_id:'boutique',plan:'STANDARD',status:'active'});
cookie=acookie;
const prodA=(await req('records/boutique/produits?tenant='+t,'POST',{data:{"Désignation":"Riz","Catégorie":"Alimentation","Prix achat":300,"Prix vente":500,"Stock":10}},201)).id;
await req('market/seller/shop?tenant='+t,'POST',{name:'Boutique A',phone:'0700000000',locality:'Diabo',published:true});
await req('market/seller/payment-settings?tenant='+t,'POST',{wave_phone:'0700000000',wave_name:'Boutique A',cash_allowed:true});
await req('market/seller/listing?tenant='+t,'POST',{id:prodA,visible:true,description:'Sac de riz'});
await req('login','POST',{email:'b@example.com',password:'test-password-123'});const bSeller=cookie;
const prodB=(await req('records/boutique/produits?tenant='+t2,'POST',{data:{"Désignation":"Savon","Catégorie":"Hygiène","Prix achat":100,"Prix vente":200,"Stock":5}},201)).id;
await req('market/seller/shop?tenant='+t2,'POST',{name:'Boutique B',phone:'0500000000',locality:'Bouaké',published:true});
await req('market/seller/listing?tenant='+t2,'POST',{id:prodA,visible:false},404);
cookie='';const publicCatalog=await req('market/catalog?seed=12345');assert.equal(publicCatalog.total,2);assert.equal(publicCatalog.rows.length,2);assert.ok(!JSON.stringify(publicCatalog).includes("Prix achat"));assert.ok(!JSON.stringify(publicCatalog).includes("password_hash"));
await req('market/register','POST',{name:'Acheteur',email:'buyer@example.com',phone:'0100000000',password:'test-password-123',confirm:'test-password-123',accept:true},201);
const buyerCookie1=cookie;await req('me','GET',undefined,401);
await req('market/checkout','POST',{request_key:'checkout-0000000000',mode:'pickup',items:[{id:prodA,quantity:11,price:500}]},409);
await req('market/checkout','POST',{request_key:'checkout-0000000001',mode:'pickup',items:[{id:prodA,quantity:2,price:1}]},409);
const orderInput={request_key:'checkout-0000000002',mode:'delivery',address:'Diabo, marché',items:[{id:prodA,quantity:2,price:500},{id:prodB,quantity:3,price:200}]};
const result=await req('market/checkout','POST',orderInput,201);assert.equal(result.orders.length,2);assert.equal(result.orders.reduce((n,o)=>n+o.total,0),1600);
const oa=result.orders.find(o=>o.tenant_id===t),ob=result.orders.find(o=>o.tenant_id===t2);assert.equal((await req('market/product/'+prodA)).stock,8);assert.equal((await req('market/product/'+prodB)).stock,2);
assert.equal((await req('market/checkout','POST',orderInput)).orders.length,2);assert.equal((await req('market/product/'+prodA)).stock,8);
cookie=acookie;const sellerOrders=await req('market/seller/orders?tenant='+t);assert.equal(sellerOrders.length,1);assert.equal(sellerOrders[0].id,oa.id);await req('market/seller/orders?tenant='+t,'PATCH',{id:ob.id,status:'accepted'},404);
await req('market/seller/orders?tenant='+t,'PATCH',{id:oa.id,status:'accepted'});
await req('market/seller/orders?tenant='+t,'PATCH',{id:oa.id,status:'completed'},409);
cookie=buyerCookie1;await req('market/payment','POST',{id:oa.id,method:'Wave',reference:'WAVE-TEST-01',amount:999},400);
await req('market/payment','POST',{id:oa.id,method:'Wave',reference:'WAVE-TEST-01',amount:oa.total},201);
await req('market/payment','POST',{id:oa.id,method:'Wave',reference:'WAVE-TEST-01',amount:oa.total},409);
cookie=bSeller;await req('market/seller/payment?tenant='+t2,'PATCH',{id:oa.id,status:'confirmed',reference:'WAVE-TEST-01'},409);
cookie=acookie;await req('market/seller/payment?tenant='+t,'PATCH',{id:oa.id,status:'refused',reference:'WAVE-TEST-01',note:'Non reçu'});
cookie=buyerCookie1;await req('market/payment','POST',{id:oa.id,method:'Wave',reference:'WAVE-TEST-02',amount:oa.total},201);
cookie=acookie;await req('market/seller/payment?tenant='+t,'PATCH',{id:oa.id,status:'confirmed',reference:'WAVE-TEST-02'});
await req('market/seller/payment?tenant='+t,'PATCH',{id:oa.id,status:'confirmed',reference:'WAVE-TEST-02'},409);
await req('market/seller/orders?tenant='+t,'PATCH',{id:oa.id,status:'cancelled'},409);
await req('market/seller/notify?tenant='+t,'POST',{id:oa.id,stage:'accepted:confirmed',channel:'sms'});
await req('market/seller/notify?tenant='+t,'POST',{id:oa.id,stage:'accepted:confirmed',channel:'sms'});
assert.equal((await req('market/seller/orders?tenant='+t))[0].notifications.length,1);
await req('market/seller/orders?tenant='+t,'PATCH',{id:oa.id,status:'completed'});
await req('market/seller/notify?tenant='+t,'POST',{id:oa.id,stage:'accepted:confirmed',channel:'sms'},409);
await req('market/seller/notify?tenant='+t,'POST',{id:oa.id,stage:'completed:confirmed',channel:'sms'});
const ledger=await req('market/seller/treasury?tenant='+t);assert.equal(ledger.summary.n,1);assert.equal(ledger.summary.amount,oa.total);
cookie=root;await req('market/seller/orders?tenant='+t,'GET',undefined,403);
console.log('OK V1.5: déclaration, contrôle, refus, nouvelle déclaration, confirmation unique, isolation, notifications par étape, trésorerie.');
cookie=buyerCookie1;await req('market/orders','PATCH',{id:oa.id},409);await req('market/orders','PATCH',{id:ob.id});assert.equal((await req('market/product/'+prodB)).stock,5);await req('market/orders','PATCH',{id:ob.id},409);assert.equal((await req('market/product/'+prodB)).stock,5);
cookie=bSeller;assert.equal((await req('market/seller/orders?tenant='+t2))[0].status,'cancelled');await req('market/seller/listing?tenant='+t2,'POST',{id:prodB,visible:false});
cookie='';assert.equal((await req('market/catalog')).total,1);await req('market/product/'+prodB,'GET',undefined,404);
cookie=root;assert.equal((await req('market/admin')).stats.shops,2);assert.equal((await req('market/admin')).stats.orders,undefined);await req('market/admin','PATCH',{tenant_id:t,blocked:true});cookie='';assert.equal((await req('market/catalog')).total,0);
console.log('OK V1.3: catalogue public, deux vendeurs, compte acheteur isolé, réservation des stocks, commande multi-boutiques atomique, idempotence, isolation vendeur et annulation.');
cookie=acookie;
await req('records/boutique/produits?tenant='+t,'PATCH',{id:prodA,expected_stock:10,data:{"Désignation":"Riz","Prix vente":500,"Stock":10}},409);
await req('records/boutique/produits?tenant='+t,'PATCH',{id:prodA,expected_stock:8,data:{"Désignation":"Riz","Catégorie":"Alimentation","Prix achat":300,"Prix vente":500,"Stock":8}},200);
console.log('OK V1.3: verrouillage optimiste du stock en cas de modification concurrente.');
// V1.4 espace acheteur.
cookie=root;await req('market/admin','PATCH',{tenant_id:t,blocked:false});
cookie=buyerCookie1;
assert.equal((await req('market/history')).total,1);
assert.equal((await req('market/history')).rows[0].id,oa.id);
await req('market/favorites','POST',{id:prodA},201);
await req('market/favorites','POST',{id:prodA},201);
assert.equal((await req('market/favorites')).length,1);
assert.equal((await req('market/favorites'))[0].title,'Riz');
const addr1=(await req('market/addresses','POST',{label:'Maison',recipient:'Acheteur',phone:'0100000000',locality:'Diabo',district:'Saya',address:'Devant le stade',instructions:'Appeler',is_default:false},201)).id;
const addr2=(await req('market/addresses','POST',{label:'Bureau',recipient:'Responsable',phone:'0700000000',locality:'Bouaké',address:'Marché',is_default:true},201)).id;
let saved=await req('market/addresses');assert.equal(saved.length,2);assert.equal(saved.find(x=>x.is_default).id,addr2);
cookie='';await req('market/register','POST',{name:'Autre acheteur',email:'other-buyer@example.com',phone:'0500000000',password:'test-password-123',confirm:'test-password-123',accept:true},201);const buyer2=cookie;
assert.equal((await req('market/favorites')).length,0);assert.equal((await req('market/addresses')).length,0);assert.equal((await req('market/history')).total,0);
await req('market/addresses','DELETE',{id:addr1},404);
await req('market/checkout','POST',{request_key:'checkout-address-foreign',mode:'delivery',address_id:addr1,items:[{id:prodA,quantity:1,price:500}]},404);
cookie=buyerCookie1;
await req('market/addresses','DELETE',{id:addr2});assert.equal((await req('market/addresses'))[0].is_default,1);
const fresh=await req('market/checkout','POST',{request_key:'checkout-address-own-01',mode:'delivery',address_id:addr1,items:[{id:prodA,quantity:1,price:500}]},201);assert.equal(fresh.orders[0].address,'Diabo · Saya · Devant le stade · Appeler');assert.equal(fresh.orders[0].customer_name,'Acheteur');
await req('market/orders','PATCH',{id:fresh.orders[0].id});
await req('market/favorites','DELETE',{id:prodA});assert.equal((await req('market/favorites')).length,0);
await req('market/profile','PATCH',{name:'Acheteur mis à jour',phone:'0100000001'});assert.equal((await req('market/me')).name,'Acheteur mis à jour');
await req('market/password','POST',{old:'wrong',password:'new-password-123',confirm:'new-password-123'},403);
await req('market/password','POST',{old:'test-password-123',password:'new-password-123',confirm:'new-password-123'});
cookie=buyerCookie1;await req('market/me','GET',undefined,401);
await req('market/login','POST',{email:'buyer@example.com',password:'new-password-123'});
assert.equal((await req('market/addresses')).length,1);
cookie=buyer2;assert.equal((await req('market/me')).name,'Autre acheteur');
console.log('OK V1.4: favoris privés, historique, adresses enregistrées et par défaut, commande avec adresse, profil, changement de mot de passe et isolation acheteurs.');

// Prestations sans stock ni livraison ; paramètres et commandes strictement isolés.
cookie=acookie;
const svc=(await req('records/boutique/services?tenant='+t,'POST',{data:{"Désignation":"Reprographie","Catégorie":"Impression","Tarif":100}},201)).id;
await req('market/seller/listing?tenant='+t,'POST',{id:svc,visible:true,description:'Impression de documents'});
cookie=buyer2;assert.equal((await req('market/product/'+svc)).kind,'service');
const serviceOrder=(await req('market/checkout','POST',{request_key:'service-only-1234567',mode:'delivery',items:[{id:svc,quantity:3,price:100}]},201)).orders[0];
assert.equal(serviceOrder.total,300);assert.equal(serviceOrder.delivery_mode,'pickup');assert.equal(serviceOrder.address,'');assert.equal(serviceOrder.lines[0].kind,'service');
assert.equal(serviceOrder.terms.wave_phone,''); // avant validation, pas de coordonnées de paiement
await req('market/payment','POST',{id:serviceOrder.id,method:'Espèces',amount:300},409);
cookie=acookie;await req('market/seller/orders?tenant='+t,'PATCH',{id:serviceOrder.id,status:'accepted'});
cookie=buyer2;assert.equal((await req('market/orders?id='+serviceOrder.id))[0].terms.wave_phone,'0700000000');
await req('market/payment','POST',{id:serviceOrder.id,method:'Espèces',amount:300},201);
cookie=acookie;await req('market/seller/payment?tenant='+t,'PATCH',{id:serviceOrder.id,status:'confirmed',reference:'CASH-'+serviceOrder.id});
assert.equal((await req('market/seller/treasury?tenant='+t)).summary.n,2);
assert.equal(JSON.parse(db.prepare('SELECT data FROM records WHERE id=?').get(svc).data).Stock,undefined);
console.log('OK V1.5: services publiés, aucune livraison/stock pour prestation seule, coordonnées après validation et encaissement espèces.');

// V1.6 – intégration du logiciel complet fourni, identité MEGA et vente directe.
let proCsrf="",proSeller=false;
async function pro(path,method="GET",data,expected=200){
 const headers={Cookie:cookie,Origin:"https://finalmega.test","X-CSRF":proCsrf,...(proSeller?{"X-Mega-Boutique-Context":"seller"}:{})};
 if(data!==undefined)headers["Content-Type"]="application/json";
 const r=await worker.fetch(new Request("https://finalmega.test/api/boutique-pro/"+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 const raw=await r.text();assert.equal(r.status,expected,path+" "+raw);return JSON.parse(raw);
}
cookie=acookie;proSeller=true;
const am=await pro("me");assert.equal(am.role,"ADMIN");assert.equal(am.shop.id,t);proCsrf=am.csrf;
const ad=await pro("load");assert.ok(ad.data.products.some(p=>p.id===prodA));assert.ok(ad.data.products.some(p=>p.id===svc));
ad.data.products.push({id:"new-stock",name:"Article A",code:"AA",type:"Produit",category:"Test",price:400,cost:100,stock:8,published:true,publicDescription:"Article test",publicImage:""});
await pro("save","POST",{version:ad.version,data:ad.data});
await pro("shop/delivery","POST",{city:"Diabo",districts:["Saya"],cities:["Bouaké"],methods:[{name:"Transport",fee:1000}],wave:"https://pay.wave.com/m/abc/c/ci/?amount=",usdt:"",whatsapp:"+2250700000000"});
cookie=bSeller;const bm=await pro("me");assert.equal(bm.shop.id,t2);proCsrf=bm.csrf;const bd=await pro("load");
bd.data.products.push({id:"new-stock-b",name:"Article B",code:"BB",type:"Produit",category:"Test",price:600,cost:200,stock:5,published:true,publicDescription:"Article test B",publicImage:""});
await pro("save","POST",{version:bd.version,data:bd.data});
cookie=root;await pro("shop/orders","GET",undefined,403);await pro("admin/central","GET",undefined,404);
cookie=buyer2;proSeller=false;const cm=await pro("me");assert.equal(cm.role,"CLIENT");proCsrf=cm.csrf;
let cs=await pro("client/state");const ag=t+"-new-stock",bg=t2+"-new-stock-b";
const catPro=await pro("catalog");assert.ok(catPro.some(x=>x.id===ag));assert.ok(catPro.some(x=>x.id===bg));
await pro("client/update","POST",{version:cs.version,kind:"cart",id:ag,qty:2});cs=await pro("client/state");
await pro("client/update","POST",{version:cs.version,kind:"cart",id:bg,qty:1});cs=await pro("client/state");
const ordReq={version:cs.version,prices:{[ag]:400,[bg]:600},recipient:{name:"Acheteur",phone:"0100000000"},choices:{[t]:{mode:"pickup"},[t2]:{mode:"pickup"}}};
const quotes=await pro("client/quote","POST",ordReq);assert.equal(quotes.length,2);
await pro("client/checkout","POST",{...ordReq,totals:Object.fromEntries(quotes.map(q=>[q.shop,q.total]))},201);
const os=await pro("client/orders");assert.equal(os.length,2);assert.ok(os.every(x=>!x.central));const ao=os.find(x=>x.total===800),bo=os.find(x=>x.total===600);assert.ok(ao&&bo);
cookie=acookie;proSeller=true;proCsrf=am.csrf;
const aos=await pro("shop/orders");assert.equal(aos.length,1);assert.equal(aos[0].id,ao.id);
await pro("shop/orders/status","POST",{id:bo.id,status:"accepted"},404);
await pro("shop/orders/status","POST",{id:ao.id,status:"accepted"});
cookie=buyer2;proSeller=false;proCsrf=cm.csrf;
const approved=(await pro("client/orders")).find(o=>o.id===ao.id);assert.equal(approved.delivery.payment.wave,"https://pay.wave.com/m/abc/c/ci/?amount=");
await pro("client/orders/declare","POST",{id:ao.id,method:"Wave",reference:"REF-PAID-A",amount:800});
const declared=(await pro("client/orders")).find(o=>o.id===ao.id);
cookie=acookie;proSeller=true;proCsrf=am.csrf;
await pro("shop/orders/pay","POST",{id:ao.id,method:"Wave",reference:"REF-PAID-A",amount:800,declarationId:declared.declaration.id});
const paidPro=await pro("load");assert.equal(paidPro.data.products.find(p=>p.id==="new-stock").stock,6);assert.ok(paidPro.data.sales.some(s=>s.id===ao.id&&s.total===800&&s.onlineOrder));
await pro("shop/orders/pay","POST",{id:ao.id,method:"Wave",reference:"REF-PAID-A",amount:800,declarationId:declared.declaration.id},409);
await pro("shop/orders/notice","POST",{id:ao.id,stage:"paid:preparing",channel:"sms"});
await pro("shop/orders/notice","POST",{id:ao.id,stage:"paid:preparing",channel:"sms"},409);
await pro("shop/orders/fulfil","POST",{id:ao.id,stage:"delivered"},409);
await pro("shop/orders/fulfil","POST",{id:ao.id,stage:"ready"});
await pro("shop/orders/notice","POST",{id:ao.id,stage:"paid:ready",channel:"sms"});
await pro("shop/orders/fulfil","POST",{id:ao.id,stage:"delivered"});
assert.equal((await pro("shop/orders"))[0].fulfilment,"delivered");
cookie=bSeller;proCsrf=bm.csrf;const other=await pro("load");assert.equal(other.data.products.find(p=>p.id==="new-stock-b").stock,5);assert.ok(!other.data.sales.some(s=>s.id===ao.id));
cookie=root;await pro("load","GET",undefined,403);
const mod=(await req("market/admin")).shops.find(s=>s.tenant_id===t);assert.ok(mod);
await req("market/admin","PATCH",{tenant_id:t,blocked:true});assert.ok(!(await pro("catalog")).some(x=>x.shop===t));await req("market/admin","PATCH",{tenant_id:t,blocked:false});
assert.ok((await pro("catalog")).some(x=>x.shop===t));
console.log("OK V1.6: intégration complète, comptes MEGA, deux vendeurs, commandes séparées, règlement direct Wave, vente et stock liés, contrôle de double encaissement.");
// V1.6.2: old persisted records from V1.6 and fully populated ledgers, no destructive migration.
{
 cookie=acookie;proSeller=true;proCsrf=am.csrf;
 const row=db.prepare("SELECT data,version FROM gg_data WHERE shop=?").get(t),legacy=JSON.parse(row.data);
 const registries=["obligations","stockMovements","cashAdjustments","closures","audit","serviceCategories","serviceBillingModes"];
 // Simulate an old uninitialized set of optional registers (retain stock movements and actual audit entries).
 for(const k of registries.filter(k=>!["stockMovements","audit"].includes(k)))delete legacy[k];
 const raw=JSON.stringify(legacy);
 db.prepare("UPDATE gg_data SET data=? WHERE shop=?").run(raw,t);
 const recovered=await pro("load");for(const k of registries)assert.ok(Array.isArray(recovered.data[k]),k);
 assert.deepEqual(recovered.data.sales,legacy.sales);assert.deepEqual(recovered.data.products,legacy.products);
 assert.deepEqual(recovered.data.stockMovements,legacy.stockMovements);
 assert.equal(recovered.version,row.version);assert.equal(db.prepare("SELECT data FROM gg_data WHERE shop=?").get(t).data,raw,"read does not erase/rewrite data");
 recovered.data.obligations.push({id:"obl-1",label:"Loyer",amount:2000,start:"2026-12-01",payments:[{month:"2026-12",amount:500,date:"2026-12-24"}]});
 recovered.data.cashAdjustments.push({id:"cash-1",date:"2026-12-24",type:"Entrée",label:"Solde initial",method:"Espèces",amount:1000});
 await pro("save","POST",{version:recovered.version,data:recovered.data});
 const reopened=await pro("load");assert.deepEqual(reopened.data.obligations,recovered.data.obligations);assert.deepEqual(reopened.data.cashAdjustments,recovered.data.cashAdjustments);assert.deepEqual(reopened.data.sales,legacy.sales);
 const corrupt={...reopened.data,obligations:{legacy:"do not erase"}};
 await pro("save","POST",{version:reopened.version,data:corrupt},409);
 assert.deepEqual((await pro("load")).data.obligations,reopened.data.obligations);
 console.log("OK V1.6.2 : ancienne sauvegarde incomplète récupérée ; obligations, trésorerie, stock, ventes payées et données comptables préservés ; registre malformé refusé.");
}
// V1.6.2: emulate Cloudflare Pages' pretty URLs, redirecting every HTML file request.
{
 const {readFile}=await import("node:fs/promises");
 const sellerHtml=await readFile(new URL("../public/boutique-pro-assets/gestion.html",import.meta.url),"utf8");
 const catalogHtml=await readFile(new URL("../public/boutique-pro-assets/index.html",import.meta.url),"utf8");
 const seen=[];const saved=env.ASSETS;
 env.ASSETS={fetch:async r=>{const p=new URL(r.url).pathname;seen.push(p);
  if(p==="/boutique-pro-assets/gestion.html")return new Response(null,{status:308,headers:{Location:"/boutique-pro-assets/gestion"}});
  if(p==="/boutique-pro-assets/index.html")return new Response(null,{status:308,headers:{Location:"/boutique-pro-assets/"}});
  if(p==="/boutique-pro-assets/gestion")return new Response(sellerHtml,{headers:{"Content-Type":"text/html","Content-Security-Policy":"default-src 'self'; script-src 'self'","Cache-Control":"public, max-age=86400"}});
  if(p==="/boutique-pro-assets/")return new Response(catalogHtml,{headers:{"Content-Type":"text/html"}});
  return new Response('<html><title>MEGA SERVICES ERP</title><div id="app"></div></html>',{headers:{"Content-Type":"text/html"}});
 }};
 const origin="https://megaservices.pages.dev";
 for(const path of ["/gestion","/gestion/dashboard","/gestion/produits","/gestion/commandes","/gestion/tresorerie","/boutique-pro-assets/gestion","/boutique-pro-assets/gestion.html"]){
  const r=await worker.fetch(new Request(origin+path),env);
  assert.equal(r.status,200,path);assert.equal(r.headers.get("Location"),null,path);assert.equal(r.headers.get("X-Mega-Boutique-Page"),"gestion");assert.equal(r.headers.get("X-Mega-Boutique-Version"),"1.7.13");assert.match(r.headers.get("Content-Security-Policy"),/script-src-elem 'self'/);assert.match(r.headers.get("Content-Security-Policy"),/script-src-attr 'unsafe-inline'/);assert.match(await r.text(),/id="dashboard"/);
 }
 for(const path of ["/boutique-pro","/boutique-pro-assets/","/boutique-pro-assets/index","/client/commandes","/produit/test","/service/test","/boutique/test","/boutiques","/produits","/services"]){
  const r=await worker.fetch(new Request(origin+path),env);assert.equal(r.status,200,path);assert.equal(r.headers.get("X-Mega-Boutique-Page"),"catalogue");assert.match(await r.text(),/id="mainNav"/);
 }
 assert.ok(seen.every(p=>p==="/boutique-pro-assets/gestion"||p==="/boutique-pro-assets/"),"requests use only pretty paths");
 const head=await worker.fetch(new Request(origin+"/gestion/dashboard",{method:"HEAD"}),env);assert.equal(head.status,200);assert.equal(await head.text(),"");
 env.ASSETS={fetch:async()=>new Response('<html><title>MEGA SERVICES ERP</title></html>')};const missing=await worker.fetch(new Request(origin+"/gestion/dashboard"),env);assert.equal(missing.status,503);assert.match(await missing.text(),/fichier de gestion indisponible/);
 env.ASSETS=saved;
 console.log("OK V1.6.2 : adresse exacte signalée, accès direct, anciennes URL, chemins Cloudflare sans extension, absence de redirection, CSP vendeur, erreur de déploiement explicite.");
}
// V1.6.3: shuffle is a permutation, never changes source or loses items.
{
 const {shuffleCatalog,paginateCatalog}=await import("../public/boutique-pro-assets/catalog-pagination.js");
 const original=Array.from({length:51},(_,i)=>i), shuffled=shuffleCatalog(original,()=>0);
 assert.deepEqual(original,Array.from({length:51},(_,i)=>i));
 assert.equal(new Set(shuffled).size,51);assert.notDeepEqual(shuffled,original);
 assert.deepEqual([...paginateCatalog(shuffled,0).items,...paginateCatalog(shuffled,1).items,...paginateCatalog(shuffled,2).items],shuffled);
 assert.deepEqual(shuffleCatalog([]),[]);assert.deepEqual(shuffleCatalog([1]),[1]);
 console.log("OK V1.6.3: mélange sans doublon ni perte, pagination complète, catalogue vide.");
}
if(process.env.MEGA_BROWSER_TEST==="1"){
 cookie=acookie;proSeller=true;proCsrf=am.csrf;
 const more=await pro("load");
 for(let i=0;i<27;i++)more.data.products.push({id:"test-public-"+i,name:"Offre pagination "+i,code:"PAGE"+i,type:"Produit",category:"Pagination",price:500,cost:100,stock:9,published:true,publicDescription:"Test",publicImage:""});
 await pro("save","POST",{version:more.version,data:more.data});

 const {createServer}=await import("node:http");const {readFile}=await import("node:fs/promises");const {resolve,extname}=await import("node:path");const {fileURLToPath}=await import("node:url");
 const mime={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".json":"application/json"};
 const rootDir=fileURLToPath(new URL("../public/",import.meta.url));env.ASSETS={fetch:async r=>{let path=new URL(r.url).pathname;if(path==="/boutique-pro-assets/gestion")path+=".html";if(path==="/boutique-pro-assets/")path+="index.html";const file=resolve(rootDir,"."+ (path==="/"?"/index.html":path));if(!file.startsWith(rootDir))return new Response("Forbidden",{status:403});try{return new Response(await readFile(file),{headers:{"Content-Type":mime[extname(file)]||"application/octet-stream"}})}catch{return new Response("Not found",{status:404})}}};
 const server=createServer(async (r,res)=>{try{const body=[];for await(const chunk of r)body.push(chunk);const blob=Buffer.concat(body);const a=await worker.fetch(new Request("http://127.0.0.1:"+server.address().port+r.url,{method:r.method,headers:r.headers,body:blob.length?blob:undefined}),env);res.writeHead(a.status,Object.fromEntries(a.headers));res.end(Buffer.from(await a.arrayBuffer()))}catch(e){res.writeHead(500);res.end(String(e))}});
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const {createRequire}=await import("node:module");const require=createRequire(import.meta.url);const {chromium}=require("playwright");
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});const base="http://127.0.0.1:"+server.address().port;const context=await browser.newContext({viewport:{width:1400,height:900}});const page=await context.newPage();let errors=[];page.on("pageerror",e=>errors.push(e.message));await context.addCookies([{name:"mega_session",value:acookie.split("=")[1],url:base}]);
  await page.goto(base+"/apps/boutique/tableau-de-bord");await page.waitForURL(/\/gestion\/dashboard(?:\?.*)?$/);await page.locator("#dashboard.active").waitFor();await page.waitForTimeout(300);
  await page.goto(base+"/gestion/produits");await page.locator("#products.active").waitFor();await page.locator("#productsTable").getByText("Article A",{exact:true}).waitFor();assert.equal(await page.locator("#productDialog").count(),1);
  for(const route of ["clients","ventes","creances","stocks","tresorerie","obligations","cloture","depenses","rapports","etiquettes","parametres","commandes"]){await page.goto(base+"/gestion/"+route);await page.waitForTimeout(150);assert.equal(await page.locator(".page.active").count(),1,route);}
  await page.goto(base+"/gestion/dashboard");await page.screenshot({path:"/tmp/mega-v16-dashboard.png",fullPage:true});assert.deepEqual(errors,[]);
  await context.clearCookies();await context.addCookies([{name:"mega_buyer",value:buyer2.split("=")[1],url:base}]);await page.goto(base+"/boutique-pro");await page.getByText("Article A",{exact:true}).first().waitFor();await page.goto(base+"/client/commandes");await page.getByText("Mes commandes",{exact:true}).first().waitFor();await page.screenshot({path:"/tmp/mega-v16-client.png",fullPage:true});assert.deepEqual(errors,[]);
  console.log("OK V1.6 navigateur Chromium : accès depuis ERP, tableau de bord, produits, 12 pages boutique, catalogue et commandes acheteur.");
 }finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
}
// V1.7: real password recovery, authorization, single-use token and session revocation.
{
 const initialPassword="test-password-123", newPassword="recovered-password-2026";
 cookie=acookie;
 const agent=(await req("admin/users","POST",{name:"Agent A",email:"agent-a@example.test",role:"agent",password:initialPassword},201)).id;
 await req("admin/users","POST",{name:"Peer admin",email:"peer-a@example.test",role:"admin",password:initialPassword},403);
 await req("admin/users/"+agent,"PATCH",{name:"Agent A",email:"agent-a@example.test",role:"admin",password:initialPassword},403);
 cookie=bSeller;
 const agentB=(await req("admin/users","POST",{name:"Agent B",email:"agent-b@example.test",role:"viewer",password:initialPassword},201)).id;
 cookie="";await req("login","POST",{email:"agent-a@example.test",password:initialPassword});const oldAgentCookie=cookie;
 await req("password-recovery","GET",undefined,403);
 const generic=await req("recovery/request","POST",{email:"agent-a@example.test"});
 const unknown=await req("recovery/request","POST",{email:"unknown@example.test"});assert.deepEqual(generic,unknown);
 await req("recovery/request","POST",{email:"agent-a@example.test"}); // no duplicate active demand
 await req("recovery/request","POST",{email:"a@example.com"});
 await req("recovery/request","POST",{email:"agent-b@example.test"});
 await req("recovery/request","POST",{email:"root@example.com"}); // root not self-recoverable
 cookie=acookie;const own=await req("password-recovery");assert.equal(own.length,1);assert.equal(own[0].email,"agent-a@example.test");
 const demand=own[0].id;assert.ok(!("code_hash" in own[0]));
 cookie=bSeller;const other=await req("password-recovery");assert.equal(other.length,1);assert.equal(other[0].email,"agent-b@example.test");
 await req("password-recovery/"+demand,"POST",{action:"approve",verified:true},409);
 cookie=root;const top=await req("password-recovery");assert.equal(top.length,1);assert.equal(top[0].email,"a@example.com");
 await req("password-recovery/"+demand,"POST",{action:"approve",verified:true},409);
 cookie=acookie;await req("password-recovery/"+top[0].id,"POST",{action:"approve",verified:true},409);
 await req("password-recovery/"+demand,"POST",{action:"approve",verified:false},400);
 const issued=await req("password-recovery/"+demand,"POST",{action:"approve",verified:true});assert.match(issued.code,/^[a-f0-9]{32}$/);
 assert.ok(issued.expires_at>Math.floor(Date.now()/1000));
 const stored=db.prepare("SELECT * FROM password_recovery WHERE id=?").get(demand);assert.notEqual(stored.code_hash,issued.code);assert.equal(stored.code_hash.length,64);
 await req("password-recovery/"+demand,"POST",{action:"approve",verified:true},409);
 assert.ok(!(JSON.stringify(await req("password-recovery"))).includes(issued.code));
 cookie="";await req("recovery/redeem","POST",{email:"agent-b@example.test",code:issued.code,password:newPassword,confirm:newPassword},400);
 await req("recovery/redeem","POST",{email:"agent-a@example.test",code:issued.code,password:newPassword,confirm:"wrong"},400);
 await req("recovery/redeem","POST",{email:"agent-a@example.test",code:issued.code,password:newPassword,confirm:newPassword});
 await req("recovery/redeem","POST",{email:"agent-a@example.test",code:issued.code,password:newPassword,confirm:newPassword},400);
 cookie=oldAgentCookie;await req("me","GET",undefined,401);
 cookie="";await req("login","POST",{email:"agent-a@example.test",password:initialPassword},401);
 await req("login","POST",{email:"agent-a@example.test",password:newPassword});
 assert.equal((await req("me")).id,agent);
 cookie=root;const adminCode=await req("password-recovery/"+top[0].id,"POST",{action:"approve",verified:true});assert.match(adminCode.code,/^[0-9a-f]{32}$/);
 cookie="";await req("recovery/redeem","POST",{email:"a@example.com",code:adminCode.code,password:newPassword,confirm:newPassword});
 cookie=acookie;await req("me","GET",undefined,401);
 cookie="";await req("login","POST",{email:"a@example.com",password:newPassword});assert.equal((await req("me")).role,"admin");
 const newAdmin=cookie;
 cookie=bSeller;const refused=other[0].id;await req("password-recovery/"+refused,"POST",{action:"refuse"});assert.equal((await req("password-recovery"))[0].status,"refused");
 cookie="";await req("recovery/request","POST",{email:"agent-b@example.test"});
 cookie=bSeller;const second=(await req("password-recovery")).find(x=>x.status==="pending");const expired=await req("password-recovery/"+second.id,"POST",{action:"approve",verified:true});
 db.prepare("UPDATE password_recovery SET expires_at=0 WHERE id=?").run(second.id);
 cookie="";await req("recovery/redeem","POST",{email:"agent-b@example.test",code:expired.code,password:newPassword,confirm:newPassword},400);
 await req("recovery/request","POST",{email:"agent-b@example.test"});
 cookie=bSeller;const third=(await req("password-recovery")).find(x=>x.status==="pending");const revoked=await req("password-recovery/"+third.id,"POST",{action:"approve",verified:true});await req("password-recovery/"+third.id,"POST",{action:"revoke"});
 cookie="";await req("recovery/redeem","POST",{email:"agent-b@example.test",code:revoked.code,password:newPassword,confirm:newPassword},400);
 await req("recovery/request","POST",{email:"agent-b@example.test"});
 cookie=bSeller;const fourth=(await req("password-recovery")).find(x=>x.status==="pending");const invalidated=await req("password-recovery/"+fourth.id,"POST",{action:"approve",verified:true});
 await req("admin/users/"+agentB,"PATCH",{name:"Agent B",email:"agent-b@example.test",role:"viewer",status:"active",password:"other-password-2026"});
 cookie="";await req("recovery/redeem","POST",{email:"agent-b@example.test",code:invalidated.code,password:newPassword,confirm:newPassword},400);
 cookie=newAdmin;assert.equal((await req("password-recovery")).find(x=>x.id===demand).status,"used");
 assert.equal(db.prepare("SELECT COUNT(*) n FROM audit WHERE action='mot de passe récupéré'").get().n,2);
 assert.ok(db.prepare("SELECT COUNT(*) n FROM audit WHERE action='récupération : approved'").get().n>=5);
 console.log("OK V1.7: récupération réelle administrateur/utilisateur, permissions et entreprises isolées, demandes génériques/dédupliquées, code haché, expiration/refus/révocation, usage unique, ancien mot de passe et sessions invalidés, audit.");
}
// V1.7.1 buyer popup uses market identity only, never professional authentication.
{
 cookie="";
 await req("market/login","POST",{email:"root@example.com",password:"test-password-123"},401);
 await req("market/login","POST",{email:"a@example.com",password:"recovered-password-2026"},401);
 assert.equal(cookie,"");
 await req("market/register","POST",{name:"Client popup",phone:"0102030405",email:"popup-client@example.test",password:"popup-password-123",confirm:"popup-password-123",accept:true},201);
 const popupBuyerCookie=cookie;assert.match(cookie,/^mega_buyer=/);
 assert.equal((await req("market/me")).email,"popup-client@example.test");
 await req("me","GET",undefined,401); // no professional session from buyer signup
 proSeller=false;assert.equal((await pro("me")).role,"CLIENT");
 cookie="";await req("market/login","POST",{email:"popup-client@example.test",password:"popup-password-123"});assert.match(cookie,/^mega_buyer=/);
 assert.equal((await req("market/me")).email,"popup-client@example.test");
 assert.notEqual(cookie,popupBuyerCookie);
 await req("me","GET",undefined,401);
 console.log("OK V1.7.1: inscription/connexion acheteur réelles, cookie acheteur distinct, identifiants professionnels refusés et portail professionnel protégé.");
}

// V1.7.3: authenticated buyer session with safe initialization and isolation.
{
 const buyerCookie=cookie;
 const buyer=db.prepare("SELECT id FROM market_buyers WHERE email=?").get("popup-client@example.test").id;
 cookie="";await pro("client/session","GET",undefined,401);
 cookie=root;await pro("client/session","GET",undefined,401);
 cookie=buyerCookie;
 const session=await pro("client/session");assert.equal(session.role,"CLIENT");assert.ok(session.csrf);assert.equal(session.state.email,"popup-client@example.test");
 assert.equal(session.state.profile.name,"Client popup");
 const original=db.prepare("SELECT * FROM gg_client_state WHERE uid=?").get(buyer);
 db.prepare("UPDATE gg_client_state SET cart=?, favorites=? WHERE uid=?").run('{"new-stock":2}','["new-stock"]',buyer);
 const retained=await pro("client/session");assert.deepEqual(retained.state.cart,{"new-stock":2});assert.deepEqual(retained.state.favorites,["new-stock"]);
 db.prepare("UPDATE gg_client_state SET cart=?, favorites=? WHERE uid=?").run('null','',buyer);
 const normalized=await pro("client/session");assert.deepEqual(normalized.state.cart,{});assert.deepEqual(normalized.state.favorites,[]);
 db.prepare("UPDATE gg_client_state SET cart=? WHERE uid=?").run('oops',buyer);
 await pro("client/session","GET",undefined,409);
 assert.equal(db.prepare("SELECT cart FROM gg_client_state WHERE uid=?").get(buyer).cart,'oops');
 db.prepare("UPDATE gg_client_state SET cart=?, favorites=? WHERE uid=?").run(original.cart,original.favorites,buyer);
 // In-memory database only: simulate an absent migration table and retain original data.
 db.exec("ALTER TABLE gg_client_state RENAME TO gg_client_state_test_backup");
 const repaired=await pro("client/session");assert.equal(repaired.state.profile.name,"Client popup");assert.deepEqual(repaired.state.cart,{});
 db.exec("DROP TABLE gg_client_state; ALTER TABLE gg_client_state_test_backup RENAME TO gg_client_state");
 assert.deepEqual(db.prepare("SELECT * FROM gg_client_state WHERE uid=?").get(buyer),original);
 console.log("OK V1.7.3 : session acheteur, accès professionnel refusé, données conservées, registre absent initialisé, registre invalide signalé sans écrasement.");
}

// V1.7.8: even a cached legacy seller client cannot revoke the shared ERP session.
{
 const buyerCookie=cookie;
 cookie="";await req("login","POST",{email:"a@example.com",password:"recovered-password-2026"});
 const professionalCookie=cookie;
 proSeller=true;proCsrf=(await pro("me")).csrf;
 const response=await worker.fetch(new Request("https://finalmega.test/api/boutique-pro/logout",{method:"POST",headers:{Cookie:professionalCookie,Origin:"https://finalmega.test","X-CSRF":proCsrf,"X-Mega-Boutique-Context":"seller","Content-Type":"application/json"},body:"{}"}),env);
 assert.equal(response.status,200);assert.equal(response.headers.get("Set-Cookie"),null);
 assert.equal((await response.json()).exit,"/espace/mes-logiciels");
 assert.equal((await req("me")).role,"admin");assert.ok(Array.isArray(await req("subscriptions")));
 // The buyer may still log out independently while retaining their ERP account.
 cookie=buyerCookie;proSeller=false;proCsrf=(await pro("client/session")).csrf;
 await pro("logout","POST",{});
 await req("market/me","GET",undefined,401);
 cookie=professionalCookie;assert.equal((await req("me")).role,"admin");
 await req("logout","POST",{});cookie=professionalCookie;await req("me","GET",undefined,401);
 console.log("OK V1.7.8 : sortie boutique historique non destructive ; session ERP conservée ; déconnexion acheteur indépendante ; déconnexion ERP réelle.");
}
// V1.7.10: the professional identity endpoint remains independent of buyer identity.
{
 cookie="";await req("market/login","POST",{email:"popup-client@example.test",password:"popup-password-123"});
 const buyerCookie=cookie;
 for(const [email,password,role] of [
  ["a@example.com","recovered-password-2026","admin"],
  ["agent-a@example.test","recovered-password-2026","agent"],
  ["agent-b@example.test","other-password-2026","viewer"],
  ["root@example.com","test-password-123","superadmin"]]){
  cookie="";await req("login","POST",{email,password});const professionalCookie=cookie;
  cookie=professionalCookie+"; "+buyerCookie;
  assert.equal((await req("me")).role,role);assert.equal((await req("market/me")).email,"popup-client@example.test");
  assert.ok(Array.isArray(await req("subscriptions")));
  assert.equal((await req("me")).role,role);
 }
 cookie=buyerCookie;await req("me","GET",undefined,401);
 assert.equal((await req("market/me")).email,"popup-client@example.test");
 console.log("OK V1.7.10 : les quatre rôles professionnels sont reconnus indépendamment du compte acheteur, sans révocation des sessions.");
}

// V1.7.11: a browser with both cookies loses only its buyer session.
{
 for(const [email,password,role] of [
  ["a@example.com","recovered-password-2026","admin"],
  ["agent-a@example.test","recovered-password-2026","agent"],
  ["agent-b@example.test","other-password-2026","viewer"],
  ["root@example.com","test-password-123","superadmin"]]){
  cookie="";await req("login","POST",{email,password});const professionalCookie=cookie;
  cookie="";await req("market/login","POST",{email:"popup-client@example.test",password:"popup-password-123"});const buyerCookie=cookie;
  cookie=professionalCookie+"; "+buyerCookie;
  assert.equal((await req("me")).role,role);assert.equal((await req("market/me")).email,"popup-client@example.test");
  const r=await worker.fetch(new Request("https://finalmega.test/api/market/logout",{method:"POST",headers:{Cookie:cookie,Origin:"https://finalmega.test","Content-Type":"application/json"},body:"{}"}),env);
  assert.equal(r.status,200);assert.match(r.headers.get("Set-Cookie"),/^mega_buyer=;/);assert.match(r.headers.get("Set-Cookie"),/Max-Age=0/);
  assert.deepEqual(await r.json(),{ok:true});
  assert.equal((await req("me")).role,role);await req("market/me","GET",undefined,401);
  cookie=professionalCookie;assert.equal((await req("me")).role,role);
 }
 console.log("OK V1.7.11 : déconnexion acheteur avec deux cookies, révocation du jeton acheteur uniquement, ERP conservé pour les quatre rôles.");
}
