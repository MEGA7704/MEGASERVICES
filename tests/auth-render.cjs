// Actual application script, minimal DOM contract (no visual/browser claims).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base=require('node:path').join(__dirname,'../public/');
async function boot(url,role=null,loginRole="admin"){
 const nodes=new Map(),handlers={},calls=[],alerts=[];
 function get(q){
  if(!nodes.has(q)){let html='';const attrs=new Map(),classes=new Set();const n={style:{},open:false,textContent:'',dataset:{},disabled:false,value:'',querySelector:get,querySelectorAll:()=>[],classList:{toggle(k,v){if(v===undefined)v=!classes.has(k);if(v)classes.add(k);else classes.delete(k);return v},add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},addEventListener(){},setAttribute(k,v){attrs.set(k,String(v))},getAttribute:k=>attrs.get(k)||null,focus(){},showModal(){this.open=true},close(){this.open=false},replaceChildren(){this.innerHTML=''}};
   Object.defineProperty(n,'innerHTML',{get:()=>html,set:v=>{html=v;for(const m of v.matchAll(/id="([^"]+)"/g))get('#'+m[1]);}});
   nodes.set(q,n);
  }return nodes.get(q);
 }
 let me=role?{id:'admin-id',name:'Test',tenant_id:'tenant-a',role}:null;const payloads=[];
 const route={href:'https://mega.test'+url,pathname:url.split('?')[0],search:url.includes('?')?'?'+url.split('?')[1]:'',origin:'https://mega.test',assign(){}};
 function setRoute(href){const u=new URL(href,route.origin);route.href=u.href;route.pathname=u.pathname;route.search=u.search;}
 const document={querySelector:get,querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn,removeEventListener:(name,fn)=>{if(handlers[name]===fn)delete handlers[name]},title:''};
 const sandbox=vm.createContext({document,location:route,window:null,URL,URLSearchParams,console,FormData:class{constructor(t){this.t=t}*[Symbol.iterator](){yield*Object.entries(this.t.values||{})}},setTimeout:()=>0,clearTimeout(){},navigator:{},history:{replaceState(a,b,h){setRoute(h)},pushState(a,b,h){setRoute(h)}},addEventListener(){},fetch:async(path,opts)=>{calls.push([path,opts.method]);let status=200,body;
 if(path==='/api/me'){body=me||{error:'Connexion requise'};status=me?200:401}
 else if(path==='/api/login'||path==='/api/register'){const d=JSON.parse(opts.body);payloads.push(d);if(d.email==='bad@example.test'){status=401;body={error:'Identifiants invalides'}}else{me={id:'test-id',name:'Test',tenant_id:'tenant-a',role:path==='/api/register'?'admin':loginRole};body={ok:true};if(path==='/api/register')status=201}}
 else if(path==='/api/logout'){me=null;body={ok:true}}
 else if(path==='/api/settings')body={company:'MEGA SERVICES',headline:'Accueil',description:'Test',contact:'Diabo'};
 else if(path==='/api/catalog')body=[{id:'banque'},{id:'boutique'}];
 else if(path==='/api/self-service/catalog')body={products:[],plans:[],requests:[],payments:[]};
 else if(path==='/api/admin/overview')body={Entreprises:1};
 else if(path==='/api/setup')body={initialized:true};
 else if(path==='/api/recovery/request')body={ok:true,message:'Demande transmise'};
 else if(path==='/api/password-recovery')body=[{id:'r1',name:'Agent',email:'agent@example.test',role:role==='superadmin'?'admin':'agent',company:'Entreprise A',requested_at:100,expires_at:200,status:'pending'}];
 else if(path==='/api/subscriptions')body=Object.keys(sandbox.CATALOG).map(product_id=>({product_id,tenant_id:'tenant-a'}));
 else if(path.startsWith('/api/stats/'))body=[];
 else {status=404;body={error:'Unknown '+path}}
 return {ok:status>=200&&status<300,status,json:async()=>body}},alert:m=>alerts.push(m)});
 sandbox.window=sandbox;
 for(const file of ['catalog.js','routes.js','erp-drawer.js','app.js'])vm.runInContext(fs.readFileSync(base+file,'utf8'),sandbox,{filename:file});
 await new Promise(r=>setTimeout(r,10));
 return {get,handlers,calls,sandbox,route,payloads,click(href){handlers.click({button:0,preventDefault(){},target:{closest:q=>q==='a[data-route]'?{href:'https://mega.test'+href}:null}})},async submit(mode,values){await get('#'+mode+'-form').onsubmit({preventDefault(){},target:{querySelector:()=>({disabled:false}),values}})},html:()=>get('#app').innerHTML};
}
(async()=>{
 let d=await boot('/connexion?retour=%2Fapps%2Fboutique%2Ftableau-de-bord');
 assert.match(d.html(),/Connexion professionnelle/);assert.match(d.html(),/data-password-toggle/);assert.match(d.html(),/mot-de-passe-oublie\?retour=%2Fapps%2Fboutique%2Ftableau-de-bord/);assert.match(d.html(),/autocomplete="current-password"/);
 const input={type:'password'},button={parentElement:{querySelector:()=>input},setAttribute(){},textContent:'Afficher'};
 d.handlers.click({target:{closest:q=>q==='[data-password-toggle]'?button:null}});
 assert.equal(input.type,'text');assert.equal(button.textContent,'Masquer');
 d.handlers.click({target:{closest:q=>q==='[data-password-toggle]'?button:null}});
 assert.equal(input.type,'password');assert.equal(button.textContent,'Afficher');
 d=await boot('/mot-de-passe-oublie');assert.match(d.html(),/Envoyer ma demande/);assert.match(d.html(),/Super Admin/);
 await d.get('#recovery-form').onsubmit({preventDefault(){},target:{querySelector:()=>({disabled:false}),values:{email:'agent@example.test'}}});
 assert.match(d.get('#recovery-success').textContent,/Demande transmise/);
 d=await boot('/reinitialiser-mot-de-passe');assert.match(d.html(),/Code de récupération/);assert.equal((d.html().match(/data-password-toggle/g)||[]).length,2);
 for(const role of ['admin','superadmin']){
  d=await boot((role==='admin'?'/espace':'/superadmin')+'/demandes-mot-de-passe',role);
  assert.match(d.get('#content').innerHTML,/Demandes de mot de passe/);assert.match(d.get('#content').innerHTML,/data-recovery="approve"/);
 }
 d=await boot('/espace/demandes-mot-de-passe','agent');assert.match(d.html(),/Accès réservé/);assert.ok(!d.calls.some(x=>x[0]==='/api/password-recovery'));
 // Public professional popup, one form for all three roles.
 for(const [role,expected] of [['superadmin','/superadmin/tableau-de-bord'],['admin','/espace/catalogue'],['agent','/espace/mes-logiciels'],['viewer','/espace/mes-logiciels']]){
  d=await boot('/',null,role);
  assert.ok(!d.html().split('</header>')[0].includes('Créer un compte'));
  d.click('/connexion');assert.equal(d.route.pathname,'/');assert.equal(d.get('#professional-auth').open,true);
  assert.match(d.get('#professional-auth-content').innerHTML,/Mot de passe oublié/);
  assert.match(d.get('#professional-auth-content').innerHTML,/data-password-toggle/);
  await d.submit('login',{email:'bad@example.test',password:'wrong'});assert.equal(d.get('#professional-auth').open,true);assert.match(d.get('#login-error').textContent,/Identifiants invalides/);
  await d.submit('login',{email:'test@example.test',password:'test-password-123'});
  assert.equal(d.get('#professional-auth').open,false);assert.equal(d.route.pathname,expected);
  assert.equal(d.payloads.at(-1).role,undefined);
 }
 d=await boot('/');d.click('/inscription');assert.equal(d.get('#professional-auth').open,true);
 assert.match(d.get('#professional-auth-content').innerHTML,/Confirmer le mot de passe/);
 d.get('#professional-mode-login').onclick();assert.match(d.get('#professional-auth-content').innerHTML,/login-form/);
 d.get('#professional-mode-register').onclick();
 await d.submit('register',{name:'Test',contact:'01020304',email:'new@example.test',password:'test-password-123',confirm:'mismatch',accept:'on'});
 assert.match(d.get('#register-error').textContent,/confirmation/);assert.equal(d.payloads.length,0);
 await d.submit('register',{name:'Test',contact:'01020304',email:'new@example.test',password:'test-password-123',confirm:'test-password-123',accept:'on'});
 assert.equal(d.get('#professional-auth').open,false);assert.equal(d.route.pathname,'/espace/catalogue');assert.equal(d.payloads[0].accept,true);
 assert.equal(d.payloads[0].role,undefined);
 d=await boot('/logiciels');d.click('/connexion');assert.equal(d.get('#professional-auth').open,true);d.get('#professional-close').onclick();assert.equal(d.route.pathname,'/logiciels');assert.equal(d.get('#professional-auth').open,false);
 
 // Verify drawer on every app shell, including historic boutique management; new seller page has separate test.
 const keys=Object.keys(d.sandbox.CATALOG);assert.equal(keys.length,16);
 for(const product of keys){
   const url='/apps/'+product+'/tableau-de-bord'+(product==='boutique'?'?ancien=1':'');
   d=await boot(url,'admin');assert.equal(d.get('#erpDrawerHost').hidden,false,product);
   assert.match(d.get('#erpDrawerHost').innerHTML,/href="\/espace\/mes-logiciels"/);
   assert.equal(d.get('#erpDrawerPanel').hidden,true);
   d.get('#erpDrawerToggle').onclick();assert.equal(d.get('#erpDrawerPanel').hidden,false);
   d.get('#erpDrawerToggle').onclick();assert.equal(d.get('#erpDrawerPanel').hidden,true);
   assert.match(d.html(),/href="\/espace\/mes-logiciels" data-route>Quitter le logiciel/);
   assert.doesNotMatch(d.html(),/data-action="logout"/);
   await vm.runInContext('navigate("/espace/mes-logiciels")',d.sandbox);
   assert.equal(d.route.pathname,'/espace/mes-logiciels');assert.equal(vm.runInContext('user.role',d.sandbox),'admin');
   assert.ok(!d.calls.some(x=>x[0]==='/api/logout'));
   assert.match(d.html(),/data-action="logout">Déconnexion ERP/);
   await vm.runInContext('navigate("/apps/banque/tableau-de-bord")',d.sandbox);assert.equal(d.route.pathname,'/apps/banque/tableau-de-bord');
 }
 for(const role of ['agent','viewer','superadmin']){
  d=await boot('/apps/banque/tableau-de-bord',role);
  const menu=d.get('#erpDrawerHost').innerHTML;
  if(role==='superadmin'){assert.match(menu,/\/superadmin\/tableau-de-bord/);assert.doesNotMatch(menu,/\/espace\/utilisateurs/)}
  else{assert.match(menu,/\/espace\/mes-logiciels/);assert.doesNotMatch(menu,/\/espace\/utilisateurs|\/espace\/demandes-mot-de-passe|\/espace\/journal/)}
 }
 d=await boot('/apps/banque/tableau-de-bord','admin');d.get('#erpDrawerToggle').onclick();let prevented=false;
 await d.get('#erpDrawerPanel').onclick({button:0,target:{closest:()=>({getAttribute:()=>'/espace/abonnements'})},preventDefault(){prevented=true}});
 assert.ok(prevented);assert.equal(d.route.pathname,'/espace/abonnements');assert.equal(d.get('#erpDrawerHost').hidden,true);
 for(const role of ['agent','viewer','superadmin']){
  d=await boot('/apps/banque/tableau-de-bord',role);
  const target=role==='superadmin'?'/superadmin/espaces-logiciels':'/espace/mes-logiciels';
  assert.ok(d.html().includes('href="'+target+'" data-route>Quitter le logiciel'));
  await vm.runInContext('dispatchAction("logout")',d.sandbox);assert.equal(d.route.pathname,target);
  assert.equal(vm.runInContext('user.role',d.sandbox),role);assert.ok(!d.calls.some(x=>x[0]==='/api/logout'));
 }
 d=await boot('/espace/mes-logiciels','admin');await vm.runInContext('dispatchAction("logout")',d.sandbox);assert.equal(vm.runInContext('user',d.sandbox),null);assert.equal(d.route.pathname,'/');assert.ok(d.calls.some(x=>x[0]==='/api/logout'&&x[1]==='POST'));
 console.log('OK V1.7.8 : sortie de chacun des logiciels, session ERP conservée, réouverture et déconnexion générale séparée.');
 // Grouped horizontal ERP navigation: preserve every existing destination and role restriction.
 for(const [role,url] of [['admin','/espace/catalogue'],['agent','/espace/mes-logiciels'],['viewer','/espace/mes-logiciels'],['superadmin','/superadmin/tableau-de-bord']]){
  d=await boot(url,role);const header=d.html().split('</header>')[0];
  assert.match(header,/class="erp-portal-header"/);assert.doesNotMatch(header,/<aside class="side">/);
  assert.match(header,/class="erp-portal-nav"/);assert.match(header,/data-action="logout">Déconnexion ERP/);
  assert.equal((header.match(/<details class="erp-menu-group/g)||[]).length,role==='superadmin'?5:role==='admin'?4:3);
  assert.equal((header.match(/class="erp-menu-direct"/g)||[]).length,role==='superadmin'?0:1);
  const routes=role==='superadmin'?Object.values(d.sandbox.MegaRoutes.admin).map(x=>'/superadmin/'+x):['mes-logiciels','catalogue','abonnements','paiements','profil',...(role==='admin'?['utilisateurs','demandes-mot-de-passe','journal']:[])].map(x=>'/espace/'+x);
  for(const route of routes)assert.ok(header.includes('href="'+route+'"'),role+' '+route);
  if(role==='agent'||role==='viewer')assert.doesNotMatch(header,/\/espace\/(utilisateurs|demandes-mot-de-passe|journal)/);
  assert.match(header,/aria-current="page"/);
 }
 const css=fs.readFileSync(base+'style.css','utf8');
 assert.match(css,/\.erp-portal-nav\{[^}]*flex-wrap:nowrap/);
 d=await boot('/espace/catalogue','admin');await vm.runInContext('navigate("/espace/abonnements")',d.sandbox);assert.equal(d.route.pathname,'/espace/abonnements');assert.match(d.html(),/href="\/espace\/abonnements"[^>]*aria-current="page"/);
 d=await boot('/apps/banque/tableau-de-bord','admin');assert.match(d.html(),/<aside class="side">/);assert.equal(d.get('#erpDrawerHost').hidden,false);
 console.log('OK V1.7.9 : menu ERP horizontal groupé, routes complètes et sélection active, rôles respectés, menus métier et volet conservés.');

 d=await boot('/');assert.equal(d.get('#erpDrawerHost').hidden,true);
 console.log('OK V1.7.7 : volet commun aux 16 logiciels, administrateur/agent/lecture seule/Super Admin, fermeture et navigation sans accès public.');
console.log('OK V1.7.5 : popup professionnel, inscription, erreurs, fermeture, quatre rôles orientés automatiquement et aucune sélection de rôle.');
 console.log('OK V1.7 interface simulée : connexion, affichage/masquage, retour logiciel, demande, code, listes administrateur/Super Admin et agent interdit.');
})().catch(e=>{console.error(e);process.exitCode=1});
