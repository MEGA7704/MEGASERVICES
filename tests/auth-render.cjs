// Actual application script, minimal DOM contract (no visual/browser claims).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base=require('node:path').join(__dirname,'../public/');
async function boot(url,role=null){
 const nodes=new Map(),handlers={},calls=[],alerts=[];
 function get(q){
  if(!nodes.has(q)){let html='';const n={style:{},open:false,textContent:'',dataset:{},disabled:false,value:'',querySelector:get,querySelectorAll:()=>[],classList:{toggle(){}},addEventListener(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false},replaceChildren(){this.innerHTML=''}};
   Object.defineProperty(n,'innerHTML',{get:()=>html,set:v=>{html=v;for(const m of v.matchAll(/id="([^"]+)"/g))get('#'+m[1]);}});
   nodes.set(q,n);
  }return nodes.get(q);
 }
 const me=role?{id:'admin-id',name:'Test',tenant_id:'tenant-a',role}:null;
 const route={href:'https://mega.test'+url,pathname:url.split('?')[0],search:url.includes('?')?'?'+url.split('?')[1]:'',origin:'https://mega.test',assign(){}};
 const document={querySelector:get,querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn,title:''};
 const sandbox=vm.createContext({document,location:route,window:null,URL,URLSearchParams,console,FormData:class{constructor(t){this.t=t}*[Symbol.iterator](){yield*Object.entries(this.t.values||{})}},setTimeout:()=>0,clearTimeout(){},navigator:{},history:{replaceState(){},pushState(){}},addEventListener(){},fetch:async(path,opts)=>{calls.push([path,opts.method]);let status=200,body;
 if(path==='/api/me'){body=me||{error:'Connexion requise'};status=me?200:401}
 else if(path==='/api/setup')body={initialized:true};
 else if(path==='/api/recovery/request')body={ok:true,message:'Demande transmise'};
 else if(path==='/api/password-recovery')body=[{id:'r1',name:'Agent',email:'agent@example.test',role:role==='superadmin'?'admin':'agent',company:'Entreprise A',requested_at:100,expires_at:200,status:'pending'}];
 else if(path==='/api/subscriptions')body=[];
 else {status=404;body={error:'Unknown '+path}}
 return {ok:status===200,status,json:async()=>body}},alert:m=>alerts.push(m)});
 sandbox.window=sandbox;
 for(const file of ['catalog.js','routes.js','app.js'])vm.runInContext(fs.readFileSync(base+file,'utf8'),sandbox,{filename:file});
 await new Promise(r=>setTimeout(r,10));
 return {get,handlers,calls,sandbox,html:()=>get('#app').innerHTML};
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
 console.log('OK V1.7 interface simulée : connexion, affichage/masquage, retour logiciel, demande, code, listes administrateur/Super Admin et agent interdit.');
})().catch(e=>{console.error(e);process.exitCode=1});
