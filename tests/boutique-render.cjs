// DOM-contract regression (not a real browser): execute the actual merchant bundle, its startup,
// and real rendering functions against simulated MEGA API responses and all real HTML IDs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../public/boutique-pro-assets');
const html=fs.readFileSync(path.join(dir,'gestion.html'),'utf8'),script=fs.readFileSync(path.join(dir,'gestion.js'),'utf8'),schema=fs.readFileSync(path.join(dir,'schema.js'),'utf8');
const initial={company:{name:'Boutique existante',phone:'0102030405'},clients:[],products:[],sales:[],expenses:[],counter:{client:0,product:0,sale:0,expense:0}};
const withData={...structuredClone(initial),clients:[{id:'c1',code:'CLI-00001',name:'Marie',type:'Particulier',phone:'0102030405',email:'',address:'Diabo'}],products:[{id:'p1',code:'PR-00001',name:'Riz',type:'Produit',stock:5,cost:500,price:1000,minStock:1,category:'Alimentation',published:true,publicImage:'',publicDescription:''}],sales:[{id:'s1',number:'FAC-00001',date:'2026-12-24',clientId:'c1',lines:[{productId:'p1',name:'Riz',qty:1,price:1000,cost:500}],discount:0,total:1000,payments:[{id:'pay1',date:'2026-12-24',amount:1000,method:'Espèces'}]}],expenses:[{id:'e1',code:'DEP-1',date:'2026-12-24',label:'Transport',amount:100,category:'Transport',method:'Espèces'}],obligations:[{id:'o1',label:'Loyer',category:'Loyer',amount:200,start:'2026-01-01',payments:[{month:'2026-12',amount:50,date:'2026-12-24'}]}],cashAdjustments:[{id:'a1',date:'2026-12-24',type:'Entrée',label:'Ouverture',method:'Espèces',amount:500}],closures:[],audit:[],stockMovements:[]};
function dom(){
 const nodes=new Map(),idset=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 let startupError=null;
 function make(id=''){
  const set=new Set(),attrs=new Map();const elem={rows:[],children:[],id,value:'',innerHTML:'',textContent:'',style:{},dataset:{},hidden:false,checked:false,disabled:false,open:false,files:[],options:[],selectedOptions:[],classList:{contains:k=>set.has(k),add:k=>set.add(k),remove:k=>set.delete(k),toggle:(k,v)=>v===undefined?(set.has(k)?(set.delete(k),false):(set.add(k),true)):(v?set.add(k):set.delete(k),!!v)},addEventListener(){},removeEventListener(){},setAttribute(k,v){attrs.set(k,String(v))},removeAttribute(k){attrs.delete(k)},getAttribute(k){return attrs.get(k)||null},append(...args){this.children.push(...args)},appendChild(x){this.children.push(x)},remove(){},replaceChildren(){},insertAdjacentHTML(){},focus(){},blur(){},reset(){},showModal(){this.open=true},close(){this.open=false},click(){},contains(){return false},querySelector(q){return q.startsWith('#')&&idset.has(q.slice(1))?get(q.slice(1)):make()},querySelectorAll(){return []},prepend(x){this.children.unshift(x);for(const m of String(x.innerHTML||'').matchAll(/id="([^"]+)"/g)){idset.add(m[1]);nodes.set(m[1],make(m[1]))}},closest(q){if(q==='table')return {tHead:{rows:[make()]}};return make()},matches(){return false}};
  elem.elements=new Proxy({}, {get(o,k){if(typeof k!=='string')return undefined;if(!(k in o))o[k]=make(k);return o[k]}});
  return elem;
 }
 function get(id){if(id==='selectAllSales'&&!idset.has(id))return null;assert.ok(idset.has(id),'Missing actual HTML ID: '+id);if(!nodes.has(id))nodes.set(id,make(id));return nodes.get(id)}
 for(const m of html.matchAll(/<(?:input|select|textarea)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const elem=get(m[1]),value=m[0].match(/\bvalue="([^"]*)"/);if(value)elem.value=value[1]}
 const events={};const document={getElementById:get,querySelector:q=>q.startsWith('#')&&idset.has(q.slice(1))?get(q.slice(1)):make(),querySelectorAll:()=>[],createElement:()=>make(),addEventListener(k,fn){(events[k]??=[]).push(fn)},removeEventListener(){},body:{replaceChildren(box){startupError=box;}}};
 return {document,nodes,get,events,startupError:()=>startupError};
}
async function test(data,label){
 const d=dom(),errors=[],redirects=[],requests=[], location={pathname:'/gestion/dashboard',search:'',origin:'https://megaservices.pages.dev',href:'https://megaservices.pages.dev/gestion/dashboard',assign(href){redirects.push(href)}};
 const sandbox={console:{...console,error:(...e)=>errors.push(e.join(' '))},document:d.document,location,history:{replaceState(){},pushState(_,__,u){location.pathname=u}},crypto:require('node:crypto').webcrypto,URL,Blob,TextEncoder,structuredClone,setTimeout,clearTimeout,alert:e=>errors.push(String(e)),confirm:()=>false,fetch:async url=>{const r=String(url);requests.push(r);const body=r.endsWith('/me')?{role:'ADMIN',shop:{id:'shop',name:data.company.name,plan:'STANDARD',status:'active'}}:r.endsWith('/load')?{data:structuredClone(data),csrf:'test',version:1,shop:data.company.name}:r.endsWith('/orders')?[]:{};return {ok:true,status:200,json:async()=>body}},addEventListener(){},removeEventListener(){},scrollTo(){},print(){}};
 sandbox.window=sandbox;vm.createContext(sandbox);
 vm.runInContext(schema,sandbox,{filename:'schema.js'});
 vm.runInContext(fs.readFileSync(path.join(dir,'../erp-drawer.js'),'utf8'),sandbox,{filename:'erp-drawer.js'});
 vm.runInContext(script,sandbox,{filename:'gestion.js'});
 await new Promise(r=>setTimeout(r,50));
 assert.equal(d.startupError(),null,label+': startup displayed error: '+d.startupError()?.children?.[1]?.textContent);
 assert.equal(d.get('companyTop').textContent,data.company.name,label+': company rendered');
 assert.ok(d.get('stats').innerHTML.includes('Ventes du jour'),label+': dashboard rendered');
 const top=html.match(/<div class="sidefoot">.*?<\/div>/)[0];assert.doesNotMatch(top,/Mes logiciels MEGA|Demandes de mot de passe|Anciennes commandes/);assert.doesNotMatch(html,/Anciennes commandes \(V1\.5\)/);
 const drawer=html.match(/<nav id="erpDrawerPanel"[^>]*>[\s\S]*?<\/nav>/)[0];
 for(const path of ['mes-logiciels','catalogue','abonnements','paiements','profil','utilisateurs','demandes-mot-de-passe','journal'])assert.ok(drawer.includes('href="/espace/'+path+'"'),path);
 const panel=d.get('erpDrawerPanel'),tab=d.get('erpDrawerToggle');
 assert.equal(panel.hidden,true);assert.equal(tab.getAttribute('aria-expanded'),'false');
 tab.onclick();assert.equal(panel.hidden,false);assert.equal(tab.getAttribute('aria-expanded'),'true');assert.equal(d.get('erpDrawerBackdrop').hidden,false);
 tab.onclick();assert.equal(panel.hidden,true);tab.onclick();d.get('erpDrawerClose').onclick();assert.equal(panel.hidden,true);
 tab.onclick();d.get('erpDrawerBackdrop').onclick();assert.equal(panel.hidden,true);
 tab.onclick();for(const fn of d.events.keydown||[])fn({key:'Escape',preventDefault(){}});assert.equal(panel.hidden,true);
 tab.onclick();vm.runInContext('navigate("products")',sandbox);assert.equal(panel.hidden,true);
 tab.onclick();let prevented=false;await panel.onclick({button:0,target:{closest:()=>({getAttribute:()=>'/espace/abonnements'})},preventDefault(){prevented=true}});assert.ok(prevented);assert.equal(panel.hidden,true);assert.deepEqual(redirects,['/espace/abonnements']);
 assert.match(top,/href="\/espace\/mes-logiciels" id="shopExit"/);await d.get('shopExit').onclick({preventDefault(){}});assert.equal(redirects.at(-1),'/espace/mes-logiciels');assert.ok(!requests.some(x=>x.endsWith('/logout')));


 d.get('obMonth').value='2026-12';for(const name of ['dashboard','clients','products','labels','orders','sales','debts','stock','cash','obligations','closing','audit','expenses','reports','settings'])vm.runInContext('navigate('+JSON.stringify(name)+')',sandbox);
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(errors,[],label);
 const rendered=JSON.parse(vm.runInContext('JSON.stringify(db)',sandbox));
 for(const key of ['obligations','stockMovements','cashAdjustments','closures','audit','serviceCategories','serviceBillingModes'])assert.ok(Array.isArray(rendered[key]),key);
 if(data.obligations){assert.deepEqual(rendered.obligations,data.obligations);assert.deepEqual(rendered.sales,data.sales);assert.deepEqual(rendered.cashAdjustments,data.cashAdjustments);assert.ok(d.get('obRows').innerHTML.includes('Loyer'))}
}
(async()=>{await test(initial,'V1.6 historical data without obligations');await test(withData,'Existing populated ledgers');console.log('OK V1.7.6: volet ERP, fermeture par clic/Echap/navigation, liens et menu principal allégé ; merchant JS startup and 15 sections using actual HTML ID contract, old and populated data (DOM simulation).')})().catch(e=>{console.error(e);process.exitCode=1});
