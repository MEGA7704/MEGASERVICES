// Verify the actual historical header and shared active-state/route renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.join(__dirname,'../public');
const shared=require('../public/buyer-nav.js');
for(const legacy of [false,true]){
 const pages=legacy?['panier','commandes','favoris','historique','coordonnees-livraison','parametres']:['panier','commandes','favoris','historique','livraison','parametres'];
 for(const page of pages){
  const route=(legacy?'/commerce/':'/client/')+page,html=shared.markup({path:route,count:3,legacy});
  assert.equal((html.match(/class="buyer-nav-item/g)||[]).length,7);
  assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
  const dest=page==='livraison'||page==='coordonnees-livraison'?(legacy?'/commerce/parametres':'/client/parametres'):route;
  assert.ok(html.includes('href="'+dest+'"'));
  assert.doesNotMatch(html,/Mes coordonnées de livraison|href="\/(client\/livraison|commerce\/coordonnees-livraison)"/);
  assert.ok(html.includes('aria-label="Mon panier (3)"'));
  assert.ok(!/href="[^"]*connexion|Logiciels|Achats antérieurs/.test(html));
 }
}
const context=vm.createContext({globalThis:null,location:{pathname:'/commerce/panier'},Math,document:{addEventListener(){},querySelectorAll(){return[]}},localStorage:{getItem:()=>JSON.stringify([{id:'p',quantity:2}])},esc:x=>String(x),brand:()=>'<a href="/">MEGA SERVICES</a>',MegaBuyerNav:shared});
context.globalThis=context;
vm.runInContext(fs.readFileSync(path.join(dir,'market-ui.js'),'utf8'),context);
vm.runInContext('marketBuyer={name:"CLIENT SECRET"}',context);
const rendered=vm.runInContext('mHeader()',context);
assert.ok(!rendered.includes('CLIENT SECRET'));assert.ok(!rendered.includes('Logiciels'));assert.ok(!rendered.includes('/commerce/connexion'));assert.ok(rendered.includes('buyer-connected-nav'));assert.equal((rendered.match(/class="buyer-nav-item/g)||[]).length,7);
const css=fs.readFileSync(path.join(dir,'buyer-nav.css'),'utf8');
assert.match(rendered,/<header class="market-top buyer-connected"/);
assert.match(rendered,/class="brand-logo"[^>]*src="\/icon.svg"/);
assert.match(css,/grid-template-columns:max-content minmax\(0,1fr\);grid-template-rows:auto/);
assert.match(css,/grid-column:1;grid-row:1/);assert.match(css,/grid-column:2;grid-row:1/);
assert.match(css,/\.brand \.brand-logo\{width:32px;height:32px\}/);
console.log('OK V1.7.13 : logo et navigation dans les deux colonnes de la même ligne, logo seul à faible largeur, version historique comprise.');
assert.match(css,/grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);assert.match(css,/grid-template-rows:auto/);assert.match(css,/grid-auto-flow:column/);
console.log('OK V1.7.12 : 7 actions, anciens et nouveaux parcours, sélection active, compteur, ni nom ni Logiciels ni Connexion ; CSS grille responsive.');

for(const role of ['admin','agent','viewer','superadmin']){
 const dest=role==='superadmin'?'/superadmin/tableau-de-bord':'/espace/mes-logiciels';
 for(const legacy of [true,false]){
  const h=shared.markup({path:legacy?'/commerce/panier':'/client/panier',legacy,professionalRole:role});
  assert.ok(h.includes('href="'+dest+'"'));assert.match(h,/Espace ERP/);assert.match(h,/Déconnexion du compte acheteur/);assert.match(h,legacy?/data-market-action="logout"/:/id="clientLogout"/);assert.equal((h.match(/class="buyer-nav-item/g)||[]).length,8);
 }
 context.user={role};
 vm.runInContext('marketBuyer={name:"Client"}',context);
 const h=vm.runInContext('mHeader()',context);assert.ok(h.includes('href="'+dest+'"'));assert.match(h,/Déconnexion/);assert.match(h,/buyer-has-erp/);
 vm.runInContext('marketBuyer=null',context);const guest=vm.runInContext('mHeader()',context);assert.ok(guest.includes('href="'+dest+'"'));assert.doesNotMatch(guest,/Déconnexion|market-top buyer-connected/);
}
assert.match(css,/grid-template-columns:repeat\(8,minmax\(0,1fr\)\)/);
console.log('OK V1.7.12 : 8 actions avec deux sessions, 7 avec session acheteur seule, retour ERP sans acheteur, grille sans défilement.');

// The historic address editor and list remain available from settings.
const legacyRows=[{id:'addr-1',label:'Maison',recipient:'Client',phone:'0102030405',locality:'Diabo',district:'Saya',address:'Maison 1',is_default:1}];
const nodes=new Map();context.$=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)};context.api=async route=>{assert.equal(route,'market/addresses');return legacyRows};context.heading=t=>'<h1>'+t+'</h1>';context.field=(label,name)=>'<input name="'+name+'">';
context.app={innerHTML:''};context.location.pathname='/commerce/parametres';
vm.runInContext('marketBuyer={name:"Client",phone:"0102030405",email:"client@example.test"}',context);
(async()=>{
 await vm.runInContext('marketSettingsView()',context);
 assert.match(context.app.innerHTML,/Mes coordonnées de livraison/);assert.match(context.app.innerHTML,/Maison 1/);assert.match(context.app.innerHTML,/action=ajouter/);assert.match(context.app.innerHTML,/action=modifier/);assert.match(context.app.innerHTML,/buyer-profile-form/);assert.match(context.app.innerHTML,/buyer-password-form/);
 context.location.pathname='/commerce/coordonnees-livraison';await vm.runInContext('marketAddressesView({})',context);assert.match(context.app.innerHTML,/<h1>Paramètres<\/h1>/);assert.match(context.app.innerHTML,/Maison 1/);
 console.log('OK V1.7.12 : historique des adresses accessible dans Paramètres et ancienne URL conservée.');
})().catch(e=>{console.error(e);process.exitCode=1});
