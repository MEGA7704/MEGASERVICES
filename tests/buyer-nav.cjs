// Verify the actual historical header and shared active-state/route renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.join(__dirname,'../public');
const shared=require('../public/buyer-nav.js');
for(const legacy of [false,true]){
 const pages=legacy?['panier','commandes','favoris','historique','coordonnees-livraison','parametres']:['panier','commandes','favoris','historique','livraison','parametres'];
 for(const page of pages){
  const route=(legacy?'/commerce/':'/client/')+page,html=shared.markup({path:route,count:3,legacy});
  assert.equal((html.match(/class="buyer-nav-item/g)||[]).length,8);
  assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
  assert.ok(html.includes('href="'+route+'"'));
  assert.ok(html.includes('aria-label="Mon panier (3)"'));
  assert.ok(!/href="[^"]*connexion|Logiciels|Achats antérieurs/.test(html));
 }
}
const context=vm.createContext({globalThis:null,location:{pathname:'/commerce/panier'},Math,document:{addEventListener(){},querySelectorAll(){return[]}},localStorage:{getItem:()=>JSON.stringify([{id:'p',quantity:2}])},esc:x=>String(x),brand:()=>'<a href="/">MEGA SERVICES</a>',MegaBuyerNav:shared});
context.globalThis=context;
vm.runInContext(fs.readFileSync(path.join(dir,'market-ui.js'),'utf8'),context);
vm.runInContext('marketBuyer={name:"CLIENT SECRET"}',context);
const rendered=vm.runInContext('mHeader()',context);
assert.ok(!rendered.includes('CLIENT SECRET'));assert.ok(!rendered.includes('Logiciels'));assert.ok(!rendered.includes('/commerce/connexion'));assert.ok(rendered.includes('buyer-connected-nav'));assert.equal((rendered.match(/class="buyer-nav-item/g)||[]).length,8);
const css=fs.readFileSync(path.join(dir,'buyer-nav.css'),'utf8');
assert.match(css,/grid-template-columns:repeat\(8,minmax\(0,1fr\)\)/);assert.match(css,/overflow:visible!important/);
console.log('OK V1.7.2 : 8 actions, anciens et nouveaux parcours, sélection active, compteur, ni nom ni Logiciels ni Connexion ; CSS grille responsive.');

for(const role of ['admin','agent','viewer','superadmin']){
 const dest=role==='superadmin'?'/superadmin/tableau-de-bord':'/espace/mes-logiciels';
 for(const legacy of [true,false]){
  const h=shared.markup({path:legacy?'/commerce/panier':'/client/panier',legacy,professionalRole:role});
  assert.ok(h.includes('href="'+dest+'"'));assert.match(h,/Espace ERP/);assert.doesNotMatch(h,/Déconnexion|clientLogout|data-market-action="logout"/);assert.equal((h.match(/class="buyer-nav-item/g)||[]).length,8);
 }
 context.user={role};
 vm.runInContext('marketBuyer={name:"Client"}',context);
 const h=vm.runInContext('mHeader()',context);assert.ok(h.includes('href="'+dest+'"'));assert.doesNotMatch(h,/Déconnexion/);
 vm.runInContext('marketBuyer=null',context);assert.ok(vm.runInContext('mHeader()',context).includes('href="'+dest+'"'));
}
console.log('OK V1.7.10 : navigation commerciale historique et nouvelle adaptées au compte professionnel.');
