/* Routes françaises, indépendantes de l'état de navigation. */
(function(root){
const customer={workspace:"mes-logiciels",marketplace:"catalogue", "my-subscriptions":"abonnements","my-payments":"paiements",profile:"profil",users:"utilisateurs","password-recovery":"demandes-mot-de-passe",audit:"journal"};
const admin={overview:"tableau-de-bord",tenants:"entreprises",products:"logiciels",subscriptions:"abonnements",requests:"demandes-abonnement",plans:"formules-tarifs",payments:"paiements",settings:"parametres",users:"utilisateurs","password-recovery":"demandes-mot-de-passe",audit:"journal",workspace:"espaces-logiciels","market-admin":"espace-commercial"};
const actions={add:"ajouter",edit:"modifier",detail:"fiche",adminadd:"ajouter",adminedit:"modifier",accountstatus:"statut",reverse:"contre-passer",receipt:"recu","request-review":"traiter",subscribe:"souscrire","profile-edit":"modifier-profil",password:"mot-de-passe",trial:"essai","cancel-request":"annuler-demande","cancel-sub":"resilier",toggle:"modifier-statut"};
const key=(o,v)=>Object.keys(o).find(k=>o[k]===v);
const clean=s=>String(s??"").replace(/_/g,"-");
const positive=(v,fallback,max)=>{const n=Number(v);return Number.isSafeInteger(n)&&n>=1&&n<=max?n:fallback};
function workspacePath(view,product,tenant,role){
 if(product){const base="/apps/"+encodeURIComponent(product)+"/"+(view==="dashboard"?"tableau-de-bord":encodeURIComponent(clean(view)));
 return base+(role==="superadmin"&&tenant?"?entreprise="+encodeURIComponent(tenant):"")}
 const map=role==="superadmin"?admin:customer;return "/"+(role==="superadmin"?"superadmin":"espace")+"/"+(map[view]||map[role==="superadmin"?"overview":"marketplace"]);
}
function withQuery(path,values){const u=new URL(path,"https://mega.local");for(const [k,v] of Object.entries(values)){if(v===null||v===""||v===undefined)u.searchParams.delete(k);else u.searchParams.set(k,String(v))}return u.pathname+u.search}
function safeReturn(value){if(typeof value!=="string"||!/^\/(espace|superadmin|apps)(?:\/|\?|$)/.test(value)||value.includes("\\"))return "";try{const u=new URL(value,"https://mega.local");return u.origin==="https://mega.local"?u.pathname+u.search:""}catch{return ""}}
function parse(href,catalog){
 let u;try{u=new URL(href,"https://mega.local")}catch{return {kind:"missing"}};let p;try{p=u.pathname.split("/").filter(Boolean).map(decodeURIComponent)}catch{return {kind:"missing"}}
 const q=u.searchParams, slug=q.get("action")||"",out={page:positive(q.get("page"),1,100000),limit:[10,25,50,100].includes(Number(q.get("limite")))?Number(q.get("limite")):25,tenant:q.get("entreprise")||"",action:slug,id:q.get("id")||"",returnTo:safeReturn(q.get("retour"))};
 if(!p.length||(p.length===1&&p[0]==="accueil"))return {...out,kind:"home"};
 if(p.length===1&&["mot-de-passe-oublie","reinitialiser-mot-de-passe"].includes(p[0]))return {...out,kind:p[0]==="mot-de-passe-oublie"?"recovery":"redeem"};
 if(p.length===1&&["connexion","inscription","initialisation"].includes(p[0]))return {...out,kind:{connexion:"login",inscription:"register",initialisation:"setup"}[p[0]]};
 if(["gestion","boutique-pro-assets","boutique-pro","client","produit","service","boutique","produits","services"].includes(p[0]))return {...out,kind:"boutique-fallback"};
 if(p[0]==="commerce"){if(p.length===1)return {...out,kind:"market",marketView:"catalog"};if(p.length===2&&["panier","connexion","inscription","commandes","favoris","historique","coordonnees-livraison","parametres"].includes(p[1]))return {...out,kind:"market",marketView:p[1]};if(p.length===3&&["produit","boutique","commande"].includes(p[1]))return {...out,kind:"market",marketView:p[1],marketId:p[2]};return {...out,kind:"missing"}}
 if(p[0]==="logiciels"&&p.length===1)return {...out,kind:"catalog"};
 if(p[0]==="logiciels"&&p.length===2&&Object.hasOwn(catalog,p[1]))return {...out,kind:"product",product:p[1]};
 if(p[0]==="espace"||p[0]==="superadmin"){const zone=p[0]==="espace"?"customer":"admin",map=zone==="admin"?admin:customer,view=p.length===1?(zone==="admin"?"overview":"marketplace"):p.length===2?key(map,p[1]):null;if(view)return {...out,kind:"protected",zone,view,product:""}}
 if(p[0]==="apps"&&p.length>=2&&p.length<=3&&Object.hasOwn(catalog,p[1])){const product=p[1],view=p.length===2||p[2]==="tableau-de-bord"?"dashboard":Object.keys(catalog[product].modules).find(k=>clean(k)===p[2]);if(view)return {...out,kind:"protected",zone:"app",view,product}}
 return {...out,kind:"missing"};
}
function actionFor(slug,inProduct){if(slug==="ajouter")return inProduct?"add":"adminadd";if(slug==="modifier")return inProduct?"edit":"adminedit";return key(actions,slug)||""}
const api={customer,admin,actions,workspacePath,withQuery,parse,actionFor,safeReturn};root.MegaRoutes=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
