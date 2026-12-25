// Execute actual ES modules and public storefront startup in a minimal DOM contract.
// No layout or real browser is simulated; API responses are in-memory fixtures.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), path=require('node:path');
const dir=path.join(__dirname,'../public/boutique-pro-assets');
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const offers=Array.from({length:53},(_,i)=>({id:'offer-'+i,name:'Article '+i,shop:i%2?'boutique-b':'boutique-a',shop_name:i%2?'Boutique B':'Boutique A',location:'Diabo',type:i===52?'Service':'Produit',category:i===52?'Prestations':'Commerce',description:'Description '+i,price:100+i,stock:5,phone:'2250102030405',image:'',serviceFee:0,buyerNotice:''}));
const state=()=>({version:0,profile:{name:'Client test',phone:'0102030405'},email:'buyer@example.test',delivery:{name:'Client test',phone:'0102030405',location:'Diabo',address:'Saya'},cart:{},favorites:[]});
async function boot(route,{client=false,list=offers,initial=state(),sessionError=false,professionalRole=""}={}){
 const nodes=new Map(),events=[], errors=[], requests=[], redirects=[];
 let store=structuredClone(initial),buyer=client;
 function node(id=''){
  let content='',classes=new Set();const n={id,value:'',textContent:'',elements:{email:{value:''},password:{type:'password'},confirm:{type:'password'}},values:{},dataset:{},disabled:false,hidden:false,open:false,style:{},classList:{contains:k=>classes.has(k),toggle(k,v){if(v===undefined)v=!classes.has(k);if(v)classes.add(k);else classes.delete(k);return v},remove:k=>classes.delete(k),add:k=>classes.add(k)},setAttribute(){},removeAttribute(){},getAttribute(){return null},addEventListener(){},scrollIntoView(){},showModal(){this.open=true},close(){this.open=false},replaceChildren(){},querySelector:q=>get(q),querySelectorAll:q=>q.includes('input')||q.includes('select')?[...nodes.values()].filter(x=>['#search','#category','#shopFilter','#typeFilter','#max','#checkoutName','#checkoutPhone','#commonReception'].includes(x.id)):[],append(){}};
  Object.defineProperty(n,'innerHTML',{get:()=>content,set:v=>{content=v;for(const m of v.matchAll(/\bid="([^"]+)"/g)){const k='#'+m[1];if(!nodes.has(k))nodes.set(k,node(k));}}});
  return n;
 }
 function get(q){if(['#commonReception','#commonExtra','#receptionHint'].includes(q)&&!nodes.has(q))return null;if(!nodes.has(q)){if(q.startsWith('#')&&!html.includes('id="'+q.slice(1)+'"'))throw Error('Missing DOM ID: '+q);nodes.set(q,node(q))}return nodes.get(q)}
 // Main navigation may contain the logout button in client mode.
 get('#mainNav').querySelector=q=>q==='#clientLogout'&&!get('#mainNav').innerHTML.includes('clientLogout')?null:get(q);
 const doc={querySelector:get,getElementById:id=>get('#'+id),addEventListener:(t,f)=>events.push([t,f]),createElement:()=>node(),body:node()};
 const loc={pathname:route,origin:'https://mega.test',href:'https://mega.test'+route,search:'',assign:p=>redirects.push(p),replace:p=>redirects.push(p),reload(){redirects.push('reload:'+route)}};
 const context=vm.createContext({console,document:doc,location:loc,history:{replaceState(){},pushState(){}},URL,encodeURIComponent,decodeURIComponent,structuredClone,FormData:class{constructor(f){this.f=f}*[Symbol.iterator](){yield*Object.entries(this.f.values||{})}},setTimeout,clearTimeout,alert:e=>errors.push(String(e)),fetch:async(url,opt)=>{const name=String(url).replace(/^\/api\/boutique-pro\//,'').replace(/^\/api\/market\//,'market/');requests.push(name);let body,status=200;
  if(name==='/api/me'){body=professionalRole?{role:professionalRole}:{error:'Connexion requise'};status=professionalRole?200:401;}
  else if(name==='me'){body=buyer?{role:'CLIENT',csrf:'test'}:professionalRole==='admin'?{role:'ADMIN',csrf:'test'}:{error:'Connexion requise'};status=buyer||professionalRole==='admin'?200:401;}
  else if(name==='client/session'){status=!buyer?401:sessionError?503:200;body=!buyer?{error:'Connexion requise'}:sessionError?{error:'Données indisponibles (CLIENT_STATE)'}:{role:'CLIENT',csrf:'test',state:store};}
  else if(name==='market/login'||name==='market/register'){const d=JSON.parse(opt.body);if(d.email==='bad@example.test'){status=401;body={error:'Identifiants acheteur invalides'}}else{buyer=true;body={ok:true};if(name==='market/register')assert.equal(d.accept,true)}}
  else if(name==='market/logout'){buyer=false;body={ok:true};}
  else if(name==='catalog')body=list;
  else if(name==='client/state')body=store;
  else if(name==='client/delivery-options')body={};
  else if(name==='client/orders')body=[];
  else if(name==='client/update'){const b=JSON.parse(opt.body);assert.equal(b.version,store.version);if(b.kind==='cart'){if(b.qty)store.cart[b.id]=b.qty;else delete store.cart[b.id]}else if(b.kind==='favorite')store.favorites.push(b.id);else if(b.kind==='delivery')store.delivery={name:b.name,phone:b.phone,location:b.location,address:b.address};else if(b.kind==='profile')store.profile={name:b.name,phone:b.phone};store.version++;body={ok:true};}
  else throw Error('Unexpected API '+name);
  return {ok:status===200,status,json:async()=>structuredClone(body)};
 },addEventListener(){},scrollTo(){}});
 context.window=context;
 const modules=new Map();
 function load(file){if(!modules.has(file))modules.set(file,new vm.SourceTextModule(fs.readFileSync(file,'utf8'),{context,identifier:file}));return modules.get(file)}
 const root=load(path.join(dir,'app.js'));
 await root.link((specifier,parent)=>load(path.resolve(path.dirname(parent.identifier),specifier.split('?')[0])));
 await root.evaluate();
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(errors,[]);
 assert.ok(!get('#main').innerHTML.includes('role="alert">shuffleCatalog'));
 assert.ok(!get('#main').innerHTML.startsWith('<p role="alert">'),get('#main').innerHTML);
 return {get,requests,redirects,errors,state:()=>store,clickLink(href){const a={href:'https://mega.test'+href};let intercepted=false;events.filter(x=>x[0]==='click')[0][1]({target:{closest:()=>a},button:0,preventDefault(){intercepted=true}});return intercepted},async submit(values){const f=get('#buyerAuthForm');f.values=values;await f.onsubmit({preventDefault(){}})},async action(dataset){const b={dataset,disabled:false,classList:{contains:()=>false},textContent:''};const fn=events.filter(x=>x[0]==='click').at(-1)[1];await fn({target:{closest:()=>b},preventDefault(){}});assert.deepEqual(errors,[]);return b}};
}
(async()=>{
 let d=await boot('/boutique-pro');
 assert.match(html,/<a href="\/">Gérer ma boutique<\/a>/);assert.ok(!d.clickLink('/'));assert.ok(!html.includes('Mes logiciels MEGA'));assert.ok(d.clickLink('/client/connexion'));assert.equal(d.get('#authModal').open,true);assert.ok(!d.clickLink('/connexion?retour=%2Fapps%2Fboutique%2Ftableau-de-bord'));assert.match(d.get('#authBody').innerHTML,/data-buyer-password/);
 d=await boot('/client/inscription');assert.equal(d.get('#authModal').open,true);assert.match(d.get('#authBody').innerHTML,/Créer un compte client/);await d.submit({name:'Client',phone:'0102030405',email:'new@example.test',password:'test-password-123',confirm:'different',accept:'on'});assert.match(d.get('#buyer-auth-error').textContent,/correspondent pas/);assert.ok(!d.requests.includes('market/register'));await d.submit({name:'Client',phone:'0102030405',email:'new@example.test',password:'test-password-123',confirm:'test-password-123',accept:'on'});assert.ok(d.requests.includes('market/register'));assert.equal(d.redirects[0],'/boutique-pro');
 d=await boot('/client/panier');assert.equal(d.get('#authModal').open,true);await d.submit({email:'buyer@example.test',password:'test-password-123'});assert.equal(d.redirects.length,0);assert.equal(d.get('#authModal').open,false);assert.match(d.get('#mainNav').innerHTML,/id="clientLogout"/);assert.match(d.get('#main').innerHTML,/Votre panier est vide/);
 d=await boot('/client/panier',{sessionError:true});await d.submit({email:'buyer@example.test',password:'test-password-123'});assert.equal(d.get('#authModal').open,true);assert.match(d.get('#buyer-auth-error').textContent,/CLIENT_STATE/);assert.ok(!d.get('#mainNav').innerHTML.includes('clientLogout'));
 d=await boot('/boutique-pro',{client:true});
 assert.equal((d.get('#mainNav').innerHTML.match(/class="buyer-nav-item/g)||[]).length,7);
 assert.ok(!d.get('#mainNav').innerHTML.includes('Achats antérieurs'));
 assert.ok(!d.get('#mainNav').innerHTML.includes('Logiciels'));
 assert.ok(!d.get('#mainNav').innerHTML.includes('/client/connexion'));
 assert.ok(d.get('#mainNav').innerHTML.includes('aria-label="Mon panier (0)"'));
 assert.ok(d.get('#mainNav').classList.contains('buyer-connected-nav'));
 d=await boot('/boutique-pro');
 const ids=()=>[...d.get('#items').innerHTML.matchAll(/data-add-cart="([^"]+)"/g)].map(x=>x[1]);
 const page1=ids();assert.equal(page1.length,24);d.get('#next').onclick();const page2=ids();assert.equal(page2.length,24);d.get('#next').onclick();const page3=ids();assert.equal(page3.length,5);assert.equal(new Set([...page1,...page2,...page3]).size,53);
 d.get('#prev').onclick();assert.deepEqual(ids(),page2);
 d.get('#search').value='Article 52';d.get('#search').oninput();assert.deepEqual(ids(),['offer-52']);d.get('#resetFilters').onclick();assert.equal(ids().length,24);
 d=await boot('/boutique/boutique-b');assert.ok(d.get('#items').innerHTML.includes('Boutique B'));assert.ok(!d.get('#items').innerHTML.includes('Boutique A'));
 d=await boot('/services');assert.ok(d.get('#items').innerHTML.includes('Article 52'));assert.equal((d.get('#items').innerHTML.match(/data-add-cart=/g)||[]).length,1);
 d=await boot('/produit/offer-1');assert.match(d.get('#main').innerHTML,/detail-title">Article 1</);assert.match(d.get('#main').innerHTML,/href="\/boutique\/boutique-b"/);await d.action({addCart:'offer-1'});assert.equal(d.get('#authModal').open,true);assert.equal(d.redirects.length,0);assert.match(d.get('#authBody').innerHTML,/Se connecter/);await d.submit({email:'bad@example.test',password:'bad'});assert.match(d.get('#buyer-auth-error').textContent,/Identifiants acheteur invalides/);assert.equal(d.redirects.length,0);await d.submit({email:'buyer@example.test',password:'test-password-123'});assert.equal(d.redirects.length,0);assert.equal(d.get('#authModal').open,false);assert.match(d.get('#mainNav').innerHTML,/id="clientLogout"/);assert.match(d.get('#main').innerHTML,/detail-title">Article 1/);assert.ok(d.requests.includes('market/login'));
 d=await boot('/service/offer-52',{client:true});assert.match(d.get('#main').innerHTML,/Commander ce service/);await d.action({addCart:'offer-52'});await d.action({favorite:'offer-52'});assert.equal(d.state().cart['offer-52'],1);assert.deepEqual(d.state().favorites,['offer-52']);
 const saved=d.state();d=await boot('/client/panier',{client:true,initial:saved});assert.match(d.get('#main').innerHTML,/Article 52/);assert.match(d.get('#main').innerHTML,/Total des services/);await d.action({cartRemove:'offer-52'});assert.match(d.get('#main').innerHTML,/Votre panier est vide/);
 d=await boot('/client/favoris',{client:true,initial:saved});assert.match(d.get('#main').innerHTML,/href="\/service\/offer-52"/);
 d=await boot('/produit/missing');assert.match(d.get('#main').innerHTML,/Article indisponible/);
 d=await boot('/boutique-pro',{list:[]});assert.match(d.get('#items').innerHTML,/Aucune offre trouvée/);
 
 for(const role of ['admin','agent','viewer','superadmin']){
  const dest=role==='superadmin'?'/superadmin/tableau-de-bord':'/espace/mes-logiciels';
  for(const client of [false,true]){
   d=await boot('/boutique-pro',{client,professionalRole:role});
   const nav=d.get('#mainNav').innerHTML;assert.ok(nav.includes('href="'+dest+'"'));assert.match(nav,/Espace ERP/);assert.doesNotMatch(nav,/professionalLogout|Mon espace boutique/);assert.ok(!d.clickLink(dest));assert.ok(!d.requests.includes('logout'));assert.equal(d.redirects.length,0);
   if(client){assert.equal((nav.match(/class="buyer-nav-item/g)||[]).length,8);assert.match(nav,/clientLogout/);assert.ok(d.get('#mainNav').classList.contains('buyer-has-erp'));await d.get('#clientLogout').onclick();assert.ok(d.requests.includes('market/logout'));assert.ok(!d.requests.includes('logout'));assert.equal(d.redirects[0],'/boutique-pro');}
   else {assert.match(nav,/href="\/client\/connexion"/);assert.doesNotMatch(nav,/Déconnexion|clientLogout/);}
  }
  d=await boot('/client/panier',{client:true,professionalRole:role});assert.match(d.get('#mainNav').innerHTML,/Espace ERP/);assert.match(d.get('#mainNav').innerHTML,/clientLogout/);
 }
 // All three settings are grouped, with an independent save operation for each.
 for(const route of ['/client/parametres','/client/livraison']){
  d=await boot(route,{client:true});const view=d.get('#main').innerHTML;
  assert.match(view,/<h1>Paramètres<\/h1>/);assert.match(view,/id="deliveryForm"/);assert.match(view,/id="profileForm"/);assert.match(view,/id="passwordForm"/);
  assert.match(d.get('#mainNav').innerHTML,/href="\/client\/parametres"[^>]*aria-current="page"/);assert.doesNotMatch(d.get('#mainNav').innerHTML,/href="\/client\/livraison"/);
  const delivery=d.get('#deliveryForm');delivery.values={name:'Nouveau destinataire',phone:'0700000000',location:'Bouaké',address:'Quartier A'};await delivery.onsubmit({preventDefault(){}});
  assert.equal(d.state().delivery.address,'Quartier A');assert.equal(d.state().profile.name,'Client test');assert.match(d.get('#deliveryMessage').textContent,/enregistrées/);
  const profile=d.get('#profileForm');profile.values={name:'Client modifié',phone:'0102030405'};await profile.onsubmit({preventDefault(){}});assert.equal(d.state().profile.name,'Client modifié');assert.equal(d.state().delivery.address,'Quartier A');
 }
 console.log('OK V1.7.12 : paramètres groupés, adresses et profil enregistrés indépendamment, ancienne URL préservée.');
 d=await boot('/boutique-pro',{client:true});assert.match(d.get('#mainNav').innerHTML,/clientLogout/);assert.doesNotMatch(d.get('#mainNav').innerHTML,/Espace ERP/);
 await d.get('#clientLogout').onclick();assert.ok(d.requests.includes('market/logout'));assert.equal(d.redirects[0],'/boutique-pro');
 console.log('OK V1.7.12 : retour ERP et déconnexion acheteur distincts, pour les quatre rôles, avec ou sans compte acheteur.');
 console.log('OK V1.7.4 : accès direct à l’accueil MEGA SERVICES, session client combinée, erreur serveur affichée, menu acheteur immédiat, sept boutons, popup connexion/inscription, retour à la fiche, accès professionnel distinct, vrais modules JS, accueil, 53 offres, 3 pages stables, recherche, vitrine, service, produit, connexion invitée, panier et favoris, catalogue vide (DOM simulé).');
})().catch(e=>{console.error(e);process.exitCode=1});
