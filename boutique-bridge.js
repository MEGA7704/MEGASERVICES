const boutiquePages=/^\/(gestion(?:\/.*)?|client(?:\/.*)?|produit\/[^/]+|service\/[^/]+|boutique\/[^/]+|produits|services|boutiques|boutique-pro\/?|boutique-pro-assets(?:\/|\/(?:gestion|index)(?:\.html)?\/?)?)$/;
const boutiqueSellerPage=path=>/^\/gestion(?:\/|$)/.test(path)||/^\/boutique-pro-assets\/gestion(?:\.html)?\/?$/.test(path);
const boutiqueRevision="1.7.7";
async function boutiqueHtml(req,env,url){
 const seller=boutiqueSellerPage(url.pathname);
 const target=new URL(seller?"/boutique-pro-assets/gestion":"/boutique-pro-assets/",url.origin);
 // Pages serves HTML at the pretty path. Never transmit its asset redirects to the browser.
 let asset=await env.ASSETS.fetch(new Request(target,{method:"GET",headers:{Accept:"text/html"}}));
 if(asset.status>=300&&asset.status<400){
  const loc=asset.headers.get("Location");if(loc){const to=new URL(loc,target);if(to.origin===url.origin&&to.pathname.startsWith("/boutique-pro-assets/")&&to.href!==target.href)asset=await env.ASSETS.fetch(new Request(to,{method:"GET",headers:{Accept:"text/html"}}));}
 }
 const html=asset.ok?await asset.text():"";
 const valid=seller?html.includes('id="companyTop"')&&html.includes('id="dashboard"'):html.includes('id="mainNav"')&&html.includes('id="main"');
 if(!valid)return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><title>MEGA BOUTIQUE — chargement</title><h1>MEGA BOUTIQUE : fichier de gestion indisponible</h1><p>Redéployez le dossier public complet de la version 1.7.7, incluant boutique-pro-assets et _worker.js.</p><p><a href="/espace/mes-logiciels">Retour aux logiciels MEGA</a></p></html>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 const headers=new Headers(asset.headers);
 for(const k of ["Location","Content-Length","Content-Encoding","ETag","Last-Modified","Content-Range"])headers.delete(k);
 headers.set("Content-Type","text/html; charset=utf-8");headers.set("Cache-Control","no-store, max-age=0");headers.set("X-Mega-Boutique-Version",boutiqueRevision);headers.set("X-Mega-Boutique-Page",seller?"gestion":"catalogue");
 // The supplied merchant interface uses inline event attributes. Script files themselves remain same-origin.
 headers.set("Content-Security-Policy",seller?"default-src 'self'; script-src 'self' 'unsafe-inline'; script-src-elem 'self'; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
 headers.set("X-Content-Type-Options","nosniff");headers.set("Referrer-Policy","same-origin");headers.set("X-Frame-Options","DENY");
 return new Response(req.method==="HEAD"?null:html,{status:200,headers});
}
function boutiqueRequestPath(path){return path.startsWith("/api/boutique-pro/")||path.startsWith("/api/media/")||boutiquePages.test(path);}
// Buyer session identity and private state are separate; no fallback to a seller for client APIs.
async function boutiqueBuyerIdentity(req,env){
 const buyer=await buyerAuth(req,env);
 return {id:buyer.id,email:buyer.email,name:buyer.name,phone:buyer.phone,role:"CLIENT",shop:null,force:0,csrf:await sha("boutique-buyer:"+marketToken(req))};
}
async function boutiqueBuyerState(env,identity){
 let row;
 try{row=await first(env,"SELECT * FROM gg_client_state WHERE uid=?",identity.id)}
 catch(e){
  if(!/no such table.*gg_client_state/i.test(String(e.message)))throw e;
  // Recover only the missing table defined by migration 0007; never replace an existing table.
  await run(env,"CREATE TABLE IF NOT EXISTS gg_client_state(uid TEXT PRIMARY KEY, version INTEGER NOT NULL DEFAULT 0, profile TEXT NOT NULL DEFAULT '{}', delivery TEXT NOT NULL DEFAULT '{}', cart TEXT NOT NULL DEFAULT '{}', favorites TEXT NOT NULL DEFAULT '[]')");
  row=await first(env,"SELECT * FROM gg_client_state WHERE uid=?",identity.id);
 }
 if(!row){
  let address=null;
  try{address=await first(env,"SELECT * FROM market_addresses WHERE buyer_id=? ORDER BY is_default DESC,created_at DESC LIMIT 1",identity.id)}
  catch(e){if(!/no such table.*market_addresses/i.test(String(e.message)))throw e;}
  const profile={name:identity.name||"",phone:identity.phone||""};
  const delivery=address?{name:address.recipient||profile.name,phone:address.phone||profile.phone,location:address.locality||"",address:[address.district,address.address,address.instructions].filter(Boolean).join(" · ")}:{...profile,location:"",address:""};
  await run(env,"INSERT OR IGNORE INTO gg_client_state(uid,profile,delivery) VALUES(?,?,?)",identity.id,JSON.stringify(profile),JSON.stringify(delivery));
  row=await first(env,"SELECT * FROM gg_client_state WHERE uid=?",identity.id);
 }
 if(!row)fail("Compte reconnu, mais le registre client n’a pas pu être ouvert (CLIENT_STATE).",503);
 return row;
}
async function boutiqueAccount(req,env,preferSeller=false){
 if(!preferSeller&&marketToken(req)){
  try{return await boutiqueBuyerIdentity(req,env)}catch(e){if(e.status!==401)throw e}
 }
 let professional=null;
 try{professional=await auth(req,env)}catch(e){if(e.status!==401)throw e}
 if(!professional)return null;if(professional.role!=="admin"){if(preferSeller)fail("L’accès à la gestion MEGA BOUTIQUE est réservé à l’administrateur de la boutique.",403);return null;}
 const t=professional.tenant_id;
 try{await scope(env,professional,t,"boutique")}catch(e){if(preferSeller)throw e;return null}
 const company=await first(env,"SELECT t.*,s.plan,s.expires,sh.name AS shop_name,sh.phone AS shop_phone,sh.locality,sh.blocked FROM tenants t JOIN subscriptions s ON s.tenant_id=t.id AND s.product_id='boutique' LEFT JOIN market_shops sh ON sh.tenant_id=t.id WHERE t.id=?",t);
 if(!company)return null;
 const expiry=company.expires?Date.parse(company.expires.slice(0,10)+"T23:59:59.999Z"):null;
 await run(env,"INSERT INTO gg_shops(id,name,slug,phone,location,status,plan,expiry,blocked) VALUES(?,?,?,?,?,'active',?,?,?) ON CONFLICT(id) DO UPDATE SET status='active',plan=excluded.plan,expiry=excluded.expiry",t,company.shop_name||company.name,t,company.shop_phone||company.contact||"",company.locality||"",company.plan,expiry,company.blocked?1:0);
 await boutiqueInit(env,company,t,professional.email);
 const token=(req.headers.get("Cookie")||"").match(/(?:^|;\s*)mega_session=([a-f0-9]+)/)?.[1]||"";
 return {id:professional.id,email:professional.email,role:"ADMIN",shop:t,force:0,csrf:await sha("boutique-seller:"+token)};
}
// Import once existing basic catalogue and clients. Historical accounting remains available in V1.5.
async function boutiqueInit(env,company,t,email){
 if(await first(env,"SELECT shop FROM gg_data WHERE shop=?",t))return;
 const source=await all(env,"SELECT r.*,l.visible,l.description AS listing_description,l.image_key FROM records r LEFT JOIN market_listings l ON l.record_id=r.id WHERE r.tenant_id=? AND r.product='boutique' AND r.module IN ('produits','services','clients')",t);
 const products=[],clients=[];
 const sh=await first(env,"SELECT published,blocked FROM market_shops WHERE tenant_id=?",t);
 for(const r of source){const d=JSON.parse(r.data);
  if(r.module==="clients"){if(!r.archived)clients.push({id:r.id,code:"CL-"+String(clients.length+1).padStart(5,"0"),name:d.Nom||r.title||"",phone:d.Contact||"",address:d.Adresse||"",type:"Particulier",email:""});continue}
  const service=r.module==="services",price=Number(service?d.Tarif:d["Prix vente"]),cost=service?0:Number(d["Prix achat"]),stock=service?0:Number(d.Stock);
  products.push({id:r.id,code:d["Code-barres"]||"PR-"+String(products.length+1).padStart(5,"0"),name:d["Désignation"]||r.title||"Article",type:service?"Service":"Produit",category:d.Catégorie||"",price:Number.isSafeInteger(price)&&price>=0?price:0,cost:Number.isSafeInteger(cost)&&cost>=0?cost:0,stock:Number.isSafeInteger(stock)&&stock>=0?stock:0,minStock:Number(d.Seuil)||0,serviceFee:0,billingMode:service?"À l’unité":"",archived:!!r.archived,published:!!(sh?.published&&!sh?.blocked&&r.visible!==0&&!r.archived&&price>0),publicDescription:r.listing_description||"",publicImage:""});
 }
 const data=MegaBoutiqueData.normalize({company:{name:company.shop_name||company.name,phone:company.shop_phone||company.contact||"",address:company.locality||"",email,rccm:"",taxId:"",manager:"",capital:"",currency:"XOF",footer:"Merci pour votre confiance !"},clients,products,sales:[],expenses:[],counter:{client:clients.length,product:products.length,sale:0,expense:0},stockMovements:[],audit:[]},company.shop_name||company.name);
 const payload=JSON.stringify(data);if(payload.length>1700000)fail("Catalogue historique trop volumineux pour la migration automatique.",409);
 const statements=[bind(env,"INSERT OR IGNORE INTO gg_data(shop,version,data) VALUES(?,0,?)",t,payload)];
 // Initial publications and data atomically; do not overwrite existing updated offers.
 statements.push(bind(env,`INSERT OR IGNORE INTO gg_public(id,shop,name,price,category,type,description,image,stock) SELECT ?||'-'||json_extract(value,'$.id'),?,json_extract(value,'$.name'),json_extract(value,'$.price'),json_extract(value,'$.category'),json_extract(value,'$.type'),json_extract(value,'$.publicDescription'),'',json_extract(value,'$.stock') FROM json_each(?,'$.products') WHERE json_extract(value,'$.published')=1 AND EXISTS(SELECT 1 FROM gg_data WHERE shop=? AND version=0 AND data=?)`,t,t,payload,t,payload));
 await env.DB.batch(statements);
}
async function boutiqueDispatch(req,env,url){
 const path=url.pathname;
 if(boutiquePages.test(path)){if(!["GET","HEAD"].includes(req.method))return new Response("Méthode interdite",{status:405});return boutiqueHtml(req,env,url)
 }
 const action=path.startsWith("/api/media/")?path.slice(5):path.slice("/api/boutique-pro/".length);
 if(!/^(catalog|me|logout|password|load|save|media\/[a-zA-Z0-9_-]+\/[a-f0-9]{64}\.jpg|shop\/(delivery|orders(?:\/(status|pay|payment-reject|fulfil|notice))?)|client\/(session|state|orders(?:\/(declare|hide))?|delivery-options|update|checkout|quote))$/.test(action))return json({error:"Route non autorisée. Utilisez les comptes MEGA SERVICES."},404);
 const seller=req.headers.get("X-Mega-Boutique-Context")==="seller"||action.startsWith("shop/")||["load","save"].includes(action);
 const client=action.startsWith("client/");
 const identity=action==="catalog"?null:client?await boutiqueBuyerIdentity(req,env):await boutiqueAccount(req,env,seller);
 if(client){
  try{await boutiqueBuyerState(env,identity)}
  catch(e){console.error("MEGA client state",String(e.message).slice(0,300));if(e.status)throw e;fail("Votre compte est reconnu, mais les données client ne sont pas accessibles (CLIENT_STATE). Vérifiez la migration 0007.",503)}
 }
 if(action==="password"){
   if(identity?.role!=="CLIENT"||req.method!=="POST"||req.headers.get("Origin")!==url.origin||req.headers.get("X-CSRF")!==identity.csrf)return json({error:"Accès refusé"},403);
   const d=await req.json();return marketApi(req,env,url,["market","password"],"POST",async()=>({old:d.current,password:d.password,confirm:d.confirmation}));
 }
 if(action==="logout"){
  if(!identity)return json({ok:true});
  if(req.method!=="POST"||req.headers.get("Origin")!==url.origin||req.headers.get("X-CSRF")!==identity.csrf)return json({error:"Origine ou session invalide"},403);
  if(identity.role==="CLIENT"){await run(env,"DELETE FROM market_buyer_sessions WHERE token_hash=?",await sha(marketToken(req)));return json({ok:true},200,{"Set-Cookie":buyerCookie("",0)})}
  const token=(req.headers.get("Cookie")||"").match(/mega_session=([a-f0-9]+)/)?.[1];await run(env,"DELETE FROM sessions WHERE token_hash=?",await sha(token));return json({ok:true},200,{"Set-Cookie":cookie("",0)})
 }
 if(action!=="catalog"&&!action.startsWith("media/")&&!identity)return json({error:"Connexion ou abonnement MEGA BOUTIQUE actif requis."},401);
 // The bridge only accepts trusted session-derived identity. No independent GG login or central admin.
 const target=new URL("/api/"+action,url);
 const response=await boutiqueWorker.fetch(new Request(target,req),{DB:env.DB,MEDIA:env.R2,ASSETS:env.ASSETS,MEGA_IDENTITY:identity});
 return response;
}
