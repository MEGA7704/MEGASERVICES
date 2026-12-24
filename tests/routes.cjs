const assert=require('node:assert/strict');
require('../public/catalog.js');
const R=require('../public/routes.js'),C=globalThis.CATALOG;
assert.equal(R.parse('/',C).kind,'home');
assert.equal(R.parse('/logiciels',C).kind,'catalog');
assert.equal(R.parse('/connexion',C).kind,'login');
assert.equal(R.parse('/inscription',C).kind,'register');
assert.equal(R.parse('/initialisation',C).kind,'setup');
for(const p of Object.keys(C)){
 assert.equal(R.parse('/logiciels/'+p,C).product,p);
 for(const mod of ['dashboard',...Object.keys(C[p].modules)]){
  const path=R.workspacePath(mod,p,'TENANT-X','superadmin');
  const route=R.parse(path,C);
  assert.equal(route.view,mod);assert.equal(route.product,p);assert.equal(route.tenant,'TENANT-X');
  const customer=R.parse(R.workspacePath(mod,p,'TENANT-X','admin'),C);assert.equal(customer.tenant,'');
 }
}
for(const v of Object.keys(R.admin)){const p=R.parse(R.workspacePath(v,'','','superadmin'),C);assert.equal(p.view,v);assert.equal(p.zone,'admin')}
for(const v of Object.keys(R.customer)){const p=R.parse(R.workspacePath(v,'','','admin'),C);assert.equal(p.view,v);assert.equal(p.zone,'customer')}
const path=R.withQuery('/apps/banque/clients',{page:3,limite:50,action:'fiche',id:'stable-id'});
const route=R.parse(path,C);assert.equal(route.page,3);assert.equal(route.limit,50);assert.equal(route.action,'fiche');assert.equal(route.id,'stable-id');
assert.equal(R.actionFor('modifier',true),'edit');assert.equal(R.actionFor('modifier',false),'adminedit');
assert.equal(R.safeReturn('https://evil.example'),'');assert.equal(R.safeReturn('//evil.example'),'');assert.equal(R.safeReturn('/apps/banque/clients'),'/apps/banque/clients');
assert.equal(R.parse('/apps/banque/nonexistent',C).kind,'missing');
assert.equal(R.parse('/logiciels/nonexistent',C).kind,'missing');
assert.equal(R.parse('/apps/banque/clients?page=-1&limite=10000',C).page,1);
console.log('OK: '+Object.keys(C).length+' logiciels, '+Object.values(C).reduce((n,c)=>n+Object.keys(c.modules).length,0)+' rubriques, routes publiques, espace client, superadmin, actions, pagination et protection des retours.');
assert.equal(R.parse('/commerce',C).kind,'market');
assert.equal(R.parse('/commerce/produit/abc',C).marketId,'abc');
assert.equal(R.parse('/commerce/panier',C).marketView,'panier');
assert.equal(R.parse('/commerce/boutique/xyz',C).marketView,'boutique');
assert.equal(R.parse('/superadmin/espace-commercial',C).view,'market-admin');
assert.equal(R.parse('/apps/boutique/commandes-web',C).view,'commandes_web');
for(const name of ['favoris','historique','coordonnees-livraison','parametres']){const r=R.parse('/commerce/'+name,C);assert.equal(r.kind,'market');assert.equal(r.marketView,name)}
assert.equal(R.parse('/commerce/coordonnees-livraison?action=modifier&id=stable-id',C).id,'stable-id');

assert.equal(R.parse("/mot-de-passe-oublie?retour=%2Fapps%2Fbanque%2Fclients",C).returnTo,"/apps/banque/clients");
assert.equal(R.parse("/reinitialiser-mot-de-passe",C).kind,"redeem");
assert.equal(R.parse("/superadmin/demandes-mot-de-passe",C).view,"password-recovery");
assert.equal(R.parse("/espace/demandes-mot-de-passe",C).view,"password-recovery");
