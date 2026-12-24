
'use strict';
const routes={dashboard:'/gestion/dashboard',clients:'/gestion/clients',products:'/gestion/produits',labels:'/gestion/etiquettes',orders:'/gestion/commandes',sales:'/gestion/ventes',debts:'/gestion/creances',stock:'/gestion/stocks',cash:'/gestion/tresorerie',obligations:'/gestion/obligations',closing:'/gestion/cloture',audit:'/gestion/audit',expenses:'/gestion/depenses',reports:'/gestion/rapports',settings:'/gestion/parametres'}; const STORE='global_gestion_pro_local_v1';
const defaults=()=>MegaBoutiqueData.fresh('MEGA BOUTIQUE');
function normalizeDB(data,shopName){return MegaBoutiqueData.normalize(data,shopName)}
let db=defaults(); let currentWave=''; let version=0, csrf='', queue=Promise.resolve();
function validDB(x){return x&&typeof x==='object'&&x.company&&typeof x.company.name==='string'&&['clients','products','sales','expenses'].every(k=>Array.isArray(x[k]))&&x.counter&&typeof x.counter==='object'}
if(!validDB(db))db=defaults();
const money=n=>Math.round(Number(n)||0).toLocaleString('fr-FR')+' F CFA';const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const iso=()=>new Date().toLocaleDateString('en-CA');const id=()=>crypto.randomUUID?crypto.randomUUID():'id'+Date.now()+Math.random().toString(36).slice(2);const num=(n)=>Number(n)||0;
function safeRender(){try{renderAll()}catch(err){console.error('Actualisation interface',err);try{renderProducts()}catch(e){console.error(e)}}}
function save({optimistic=true,notify=true,restore=false}={}){const snapshot=JSON.stringify(db);queue=queue.catch(()=>{}).then(async()=>{const r=await fetch('/api/boutique-pro/save',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf,'X-Mega-Boutique-Context':'seller'},body:JSON.stringify({version,data:JSON.parse(snapshot),restore})});let saved;try{saved=await r.json()}catch{throw Error('Réponse serveur illisible (HTTP '+r.status+'). Vérifiez le déploiement Cloudflare.') }if(!r.ok)throw Error((saved.error||'Sauvegarde refusée')+' (HTTP '+r.status+')');version=saved.version;const sent=JSON.parse(snapshot);for(const change of saved.imageUpdates||[]){const item=db.products.find(p=>p.id===change.id),original=sent.products.find(p=>p.id===change.id);if(item&&original&&item.publicImage===original.publicImage)item.publicImage=change.url;}if(!optimistic)safeRender();}).catch(e=>{if(notify)alert('Sauvegarde refusée : '+e.message+' — exportez votre sauvegarde avant de recharger.');throw e});if(optimistic)safeRender();return queue;}

function next(key,prefix){db.counter[key]=num(db.counter[key])+1;return prefix+String(db.counter[key]).padStart(5,'0')}
function clientName(cid){return cid==='walkin'?'Client comptoir':db.clients.find(x=>x.id===cid)?.name||'Client archivé'}
function paid(s){return (s.payments||[]).reduce((a,p)=>a+num(p.amount),0)}function due(s){return Math.max(0,num(s.total)-paid(s))}function status(s){return due(s)===0?'Payée':paid(s)>0?'Partielle':'Impayée'}
function badge(s){const t=status(s);return `<span class="pill ${t==='Payée'?'':t==='Partielle'?'warn':'bad'}">${t}</span>`}
function empty(cols,msg='Aucune donnée enregistrée'){return `<tr><td class="empty" colspan="${cols}">${msg}</td></tr>`}
function toggleMenu(){document.getElementById('sidebar').classList.toggle('open')}
function navigate(name){setErpDrawer(false);const route=routes[name];if(route&&location.pathname!==route)history.pushState({},"",route);document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===name));document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===name));document.getElementById('pageTitle').textContent=({dashboard:'Tableau de bord',clients:'Clients',products:'Produits & services',labels:'Étiquettes de vente',orders:'Commandes clients',sales:'Ventes',expenses:'Dépenses',reports:'Rapports',debts:'Créances clients',stock:'Stocks & inventaire',cash:'Trésorerie',obligations:'Obligations',closing:'Clôture de caisse',audit:'Journal d’audit',settings:'Paramètres'})[name];document.getElementById('sidebar').classList.remove('open');renderAll();if(name==='orders')renderShopOrders();scrollTo(0,0)}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
function openDialog(t){document.getElementById(t).showModal()}function closeDialog(t){document.getElementById(t).close()}
function statHtml(label,value,detail){return `<div class="stat"><div class="k">${label}</div><div class="v">${value}</div><div class="detail">${detail||'&nbsp;'}</div></div>`}
function renderDashboard(){const day=iso(),month=day.slice(0,7),today=db.sales.filter(x=>!x.cancelled&&x.date===day),ms=db.sales.filter(x=>!x.cancelled&&x.date.startsWith(month)),turn=x=>x.reduce((a,s)=>a+num(s.total),0);const received=db.sales.filter(s=>!s.cancelled).reduce((a,s)=>a+paid(s),0),debts=db.sales.filter(s=>!s.cancelled).reduce((a,s)=>a+due(s),0),ex=db.expenses.reduce((a,e)=>a+num(e.amount),0);document.getElementById('stats').innerHTML=statHtml('Ventes du jour',money(turn(today)),today.length+' vente(s)')+statHtml('Ventes du mois',money(turn(ms)),ms.length+' vente(s)')+statHtml('Total encaissé',money(received),'Toutes périodes')+statHtml('Créances clients',money(debts),'Non encaissé')+statHtml('Dépenses enregistrées',money(ex),'Toutes périodes')+statHtml('Clients',db.clients.length,'Clients enregistrés')+statHtml('Produits et services',activeProducts().length,'Catalogue')+statHtml('Factures impayées',db.sales.filter(x=>!x.cancelled&&due(x)>0).length,'Total ou partiellement impayées');const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));return d.toLocaleDateString('en-CA')});const vals=days.map(d=>turn(db.sales.filter(s=>!s.cancelled&&s.date===d))),max=Math.max(1,...vals);document.getElementById('chart').innerHTML=days.map((d,i)=>`<div class="barcol" title="${d} : ${money(vals[i])}"><div class="bar" style="height:${Math.max(2,Math.round(vals[i]/max*145))}px"></div><small>${d.slice(5)}</small></div>`).join('');document.getElementById('recentSales').innerHTML=db.sales.slice(-6).reverse().map(s=>`<tr><td>${esc(s.number)}</td><td>${esc(clientName(s.clientId))}</td><td>${money(s.total)}</td><td>${badge(s)}</td></tr>`).join('')||empty(4)}
function renderClients(){const q=document.getElementById('clientSearch').value.toLowerCase();const list=db.clients.filter(c=>[c.name,c.phone,c.email,c.code].join(' ').toLowerCase().includes(q));document.getElementById('clientCount').textContent=list.length+' client(s)';document.getElementById('clientsTable').innerHTML=list.map(c=>{let sales=db.sales.filter(s=>!s.cancelled&&s.clientId===c.id);return `<tr><td>${esc(c.code)}</td><td><strong>${esc(c.name)}</strong><div class="hint">${esc(c.type)}</div></td><td>${esc(c.phone||'—')}</td><td>${esc(c.email||'—')}</td><td>${money(sales.reduce((a,s)=>a+s.total,0))}</td><td>${money(sales.reduce((a,s)=>a+due(s),0))}</td><td><button class="btn sm" onclick="openClient('${c.id}')">Modifier</button></td></tr>`}).join('')||empty(7)}
function openClient(cid){const form=document.getElementById('clientForm');form.reset();const c=db.clients.find(c=>c.id===cid);document.getElementById('clientDialogTitle').textContent=c?'Modifier le client':'Nouveau client';if(c)for(const k of ['id','name','type','phone','email','address'])form.elements[k].value=c[k]||'';openDialog('clientDialog')}
document.getElementById('clientForm').onsubmit=e=>{e.preventDefault();const f=e.target,old=db.clients.find(c=>c.id===f.elements.id.value);const c={id:old?.id||id(),code:old?.code||next('client','CLI-'),name:f.elements.name.value.trim(),type:f.elements.type.value,phone:f.elements.phone.value.trim(),email:f.elements.email.value.trim(),address:f.elements.address.value.trim()};if(!c.name)return;if(old)Object.assign(old,c);else db.clients.push(c);save();closeDialog('clientDialog')};
function activeProducts(){return db.products.filter(p=>!p.archived)}
let deletingProduct=false;
async function deleteProduct(pid){if(deletingProduct)return;const p=db.products.find(x=>x.id===pid&&!x.archived);if(!p)return;deletingProduct=true;let before=null;try{if(!await dbConfirm(`Supprimer « ${p.name} » du catalogue ? Il ne sera plus disponible pour de nouvelles ventes. Les ventes, commandes existantes et données comptables seront conservées.`,{title:"Supprimer cet article ?",action:"Supprimer",danger:true}))return;await queue.catch(()=>{});const current=db.products.find(x=>x.id===pid&&!x.archived);if(!current)return;before=JSON.stringify(db);current.archived=true;current.published=false;db.audit??=[];db.audit.push({id:id(),date:new Date().toISOString(),action:"Article retiré du catalogue",detail:current.code+" · "+current.name});db.audit=db.audit.slice(-5000);await save({optimistic:false,notify:false});before=null;dbNotify("Article supprimé du catalogue.","success")}catch(e){if(before){db=JSON.parse(before);safeRender()}dbNotify("Suppression impossible : "+e.message,"error")}finally{deletingProduct=false}}
function renderProducts(){const q=document.getElementById('productSearch').value.toLowerCase();const list=activeProducts().filter(p=>[p.name,p.code,p.category].join(' ').toLowerCase().includes(q));document.getElementById('productCount').textContent=list.length+' élément(s)';document.getElementById('productsTable').innerHTML=list.map(p=>`<tr><td>${esc(p.code)}</td><td><b>${esc(p.name)}</b><div class="hint">${esc(p.category||'Sans catégorie')}</div></td><td>${esc(p.type)}</td><td>${money(p.cost)}</td><td>${money(p.price)}</td><td>${p.type==='Service'?'—':`<span class="pill ${p.stock<=p.minStock?'warn':''}">${p.stock}</span>`}</td><td><span class="pill ${p.published?'':'warn'}">${p.published?'Publié':'Masqué'}</span>${p.published?` <a class="btn sm" target="_blank" rel="noopener" href="/${p.type==='Service'?'service':'produit'}/${encodeURIComponent(cloudShopId+'-'+p.id)}">Voir</a>`:''}</td><td><button class="btn sm" onclick="openProduct('${p.id}')">Modifier</button> <button class="btn sm danger" onclick="deleteProduct('${p.id}')">Supprimer</button></td></tr>`).join('')||empty(8)}
let cloudShopId='', productPhoto='', photoTask=Promise.resolve(), photoEpoch=0;
function previewProductPhoto(){const img=document.getElementById('productPhotoPreview');img.hidden=!productPhoto;if(productPhoto)img.src=productPhoto;else img.removeAttribute('src')}
const serviceCategories=["Numérique", "Informatique", "Assistance", "Prise en charge", "Reprographie", "Formation", "Consultation et conseil", "Transport", "Livraison et expédition", "Location", "Immobilier", "Bâtiment et construction", "Réparation et maintenance", "Installation", "Restauration", "Beauté et esthétique", "Couture et confection", "Nettoyage et entretien", "Agriculture", "Élevage", "Artisanat", "Événementiel", "Photographie et audiovisuel", "Publicité et marketing", "Services financiers", "Secrétariat", "Comptabilité", "Sécurité", "Recrutement", "Santé et bien-être", "Éducation", "Abonnements", "Intermédiation", "Main-d’œuvre", "Autres services"];
const billingModes=["À l’unité", "À l’heure", "À la journée", "À la semaine", "Au mois", "À l’année", "Au forfait", "Au pourcentage", "Au kilomètre", "Au m²", "Sur devis"];
const customChoice='__custom__';
function fillServiceSelect(el,defaults,custom,current){const values=[...new Set([...defaults,...custom,current].filter(x=>typeof x==='string'&&x.trim()&&x!==customChoice))];el.replaceChildren(new Option('Sélectionner…',''),...values.map(x=>new Option(x,x)),new Option('Autre — ajouter une valeur',customChoice));el.value=current||'';}
function syncCustomServiceFields(){for(const [selectId,inputId] of [['serviceCategory','customServiceCategory'],['billingMode','customBillingMode']]){const select=document.getElementById(selectId),input=document.getElementById(inputId),active=!select.disabled&&select.value===customChoice;input.hidden=!active;input.disabled=!active;input.required=active;}}
const servicePriceLabels={"À l’unité":"Prix de vente unitaire", "À l’heure":"Prix de l’heure", "À la journée":"Prix de journée", "À la semaine":"Prix de semaine", "Au mois":"Prix du mois", "À l’année":"Prix du mois (facturation annuelle)", "Au forfait":"Prix du forfait", "Au kilomètre":"Prix au km", "Au m²":"Prix au m²"};
function syncServicePricing(){const f=document.getElementById('productForm'),service=f.elements.type.value==='Service',mode=document.getElementById('billingMode').value,quote=service&&mode==='Sur devis',percent=service&&mode==='Au pourcentage',ready=service&&!!mode;const toggle=(id,name,visible,required=false)=>{document.getElementById(id).hidden=!visible;f.elements[name].disabled=!visible;f.elements[name].required=visible&&required;};toggle('productCostField','cost',!service,true);toggle('productStockField','stock',!service,true);toggle('productMinStockField','minStock',!service);toggle('productPriceField','price',!service||(ready&&!quote&&!percent),true);toggle('serviceRateField','generalRate',percent,true);toggle('serviceMarginField','marginRate',ready&&!quote,true);toggle('serviceFeeField','serviceFee',ready&&!quote&&!percent,true);document.getElementById('productPriceLabel').textContent=service?(servicePriceLabels[mode]||'Prix')+' (F CFA) *':'Prix de vente (F CFA) *';f.elements.published.disabled=quote||percent;document.getElementById('productPublishHint').textContent=quote||percent?'Tarification variable : vente manuelle uniquement, publication désactivée.':'Le prix de vente et le stock sont synchronisés automatiquement.';}
function syncServiceFee(){const f=document.getElementById('productForm'),active=f.elements.type.value==='Service';document.getElementById('serviceFeeField').hidden=!active;f.elements.serviceFee.disabled=!active;f.elements.serviceFee.required=active;document.getElementById('productCategoryField').hidden=active;f.elements.category.disabled=active;for(const [field,select] of [['serviceCategoryField','serviceCategory'],['billingModeField','billingMode']]){document.getElementById(field).hidden=!active;const el=document.getElementById(select);el.disabled=!active;el.required=active;}syncCustomServiceFields();syncServicePricing();}
function setupServiceFields(p){const services=db.products.filter(x=>x.type==='Service');fillServiceSelect(document.getElementById('serviceCategory'),serviceCategories,[...(db.serviceCategories||[]),...services.map(x=>x.category)],p?.type==='Service'?p.category:'');fillServiceSelect(document.getElementById('billingMode'),billingModes,[...(db.serviceBillingModes||[]),...services.map(x=>x.billingMode)],p?.type==='Service'?(p.billingMode||''):'');for(const id of ['customServiceCategory','customBillingMode'])document.getElementById(id).value='';}
function serviceValue(selectId,inputId){const value=document.getElementById(selectId).value;return (value===customChoice?document.getElementById(inputId).value:value).trim();}
document.getElementById('productForm').elements.type.addEventListener('change',syncServiceFee);
for(const id of ['serviceCategory','billingMode'])document.getElementById(id).addEventListener('change',()=>{syncCustomServiceFields();syncServicePricing();});
function syncBuyerNotice(){const f=document.getElementById('productForm'),on=f.elements.informBuyer.checked;document.getElementById('buyerNoticeField').hidden=!on;f.elements.buyerNotice.disabled=!on;f.elements.buyerNotice.required=on;}
document.getElementById('productForm').elements.informBuyer.addEventListener('change',syncBuyerNotice);
let editingProductId=null;
function newProductIdentity(){const ids=new Set(db.products.map(p=>p.id));let uid=id();while(ids.has(uid))uid=id();let highest=Number.isSafeInteger(Number(db.counter.product))?Math.max(0,Number(db.counter.product)):0;for(const p of db.products){const m=/^PRD-(\d+)$/.exec(p.code||'');if(m&&Number.isSafeInteger(Number(m[1])))highest=Math.max(highest,Number(m[1]));}if(!Number.isSafeInteger(highest+1))throw Error('Compteur de références épuisé');db.counter.product=highest+1;return {id:uid,code:'PRD-'+String(highest+1).padStart(5,'0')};}
function openProduct(pid){let f=document.getElementById('productForm');f.reset();photoEpoch++;photoTask=Promise.resolve();const p=pid==null?null:db.products.find(p=>p.id===pid&&!p.archived);if(pid!=null&&!p){dbNotify('Article introuvable.','error');return;}editingProductId=p?.id??null;f.elements.id.value=editingProductId??'';document.getElementById('productDialogTitle').textContent=p?'Modifier le produit':'Nouveau produit';if(p)for(const k of ['id','name','type','category','cost','price','stock','minStock','publicDescription'])f.elements[k].value=p[k]??'';f.elements.serviceFee.value=p?.serviceFee??0;f.elements.generalRate.value=p?.generalRate??0;f.elements.marginRate.value=p?.marginRate??(p?.price>0?Math.max(0,Math.min(100,Math.round((1-p.cost/p.price)*10000)/100)):0);setupServiceFields(p);syncServiceFee();f.elements.informBuyer.checked=p?.informBuyer===true;f.elements.buyerNotice.value=p?.buyerNotice||'';syncBuyerNotice();f.elements.published.value=p?.published?'yes':'no';productPhoto=p?.publicImage||'';previewProductPhoto();openDialog('productDialog')}
async function compressProductPhoto(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Choisissez une image JPEG, PNG ou WebP de 10 Mo maximum.');const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();if(im.width*im.height>40000000)throw Error('Image trop grande');const c=document.createElement('canvas');const scale=Math.min(1,640/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);for(let quality=.85;quality>=.25;quality-=.1){const data=c.toDataURL('image/jpeg',quality);if(data.length<=110000)return data}throw Error('Image trop détaillée : choisissez une image plus petite.')}finally{URL.revokeObjectURL(url)}}
document.getElementById('productForm').elements.publicFile.onchange=e=>{const file=e.target.files[0],epoch=++photoEpoch;if(!file)return;photoTask=compressProductPhoto(file).then(data=>{if(epoch===photoEpoch){productPhoto=data;previewProductPhoto()}}).catch(err=>{if(epoch===photoEpoch){alert(err.message);e.target.value=''}})};
document.getElementById('removeProductPhoto').onclick=()=>{photoEpoch++;photoTask=Promise.resolve();productPhoto='';document.getElementById('productForm').elements.publicFile.value='';previewProductPhoto()};
document.getElementById('productForm').onsubmit=async e=>{e.preventDefault();const f=e.target,button=f.querySelector('.dialog-foot .primary');button.disabled=true;let before=null;try{await photoTask;await queue.catch(()=>{});before=JSON.stringify(db);const old=editingProductId===null?null:db.products.find(p=>p.id===editingProductId&&!p.archived);if(editingProductId!==null&&!old)throw Error('Article introuvable : aucune modification effectuée.');const p={id:old?.id,code:old?.code,name:f.elements.name.value.trim(),type:f.elements.type.value,category:f.elements.type.value==='Service'?serviceValue('serviceCategory','customServiceCategory'):f.elements.category.value.trim(),billingMode:f.elements.type.value==='Service'?serviceValue('billingMode','customBillingMode'):'',cost:num(f.elements.cost.value),serviceFee:f.elements.type.value==='Service'?Number(f.elements.serviceFee.value):0,price:num(f.elements.price.value),stock:num(f.elements.stock.value),minStock:num(f.elements.minStock.value),published:f.elements.published.value==='yes',publicDescription:f.elements.publicDescription.value.trim(),publicImage:productPhoto,informBuyer:f.elements.informBuyer.checked,buyerNotice:f.elements.informBuyer.checked?f.elements.buyerNotice.value.trim():''};if(p.informBuyer&&!p.buyerNotice)return alert('Veuillez renseigner l’information destinée à l’acheteur.');if(!p.name||[p.cost,p.price,p.stock,p.minStock,p.serviceFee].some(v=>!Number.isSafeInteger(v)||v<0))return alert('Veuillez saisir des montants et quantités valides.');if(p.type==='Service'){const quote=p.billingMode==='Sur devis',percent=p.billingMode==='Au pourcentage';p.stock=0;p.minStock=0;p.marginRate=quote?null:Number(f.elements.marginRate.value);p.generalRate=percent?Number(f.elements.generalRate.value):null;if([p.marginRate,p.generalRate].some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))return alert('Les pourcentages doivent être compris entre 0 et 100.');if(quote||percent){p.price=0;p.cost=0;p.serviceFee=0;p.published=false;}else{p.cost=Math.round(p.price*(1-p.marginRate/100));}if(!p.category||!p.billingMode||p.category.length>160||p.billingMode.length>160)return alert('Précisez la catégorie et le mode de facturation.');db.serviceCategories=[...new Set([...(db.serviceCategories||[]),p.category])];db.serviceBillingModes=[...new Set([...(db.serviceBillingModes||[]),p.billingMode])];}else{p.marginRate=null;p.generalRate=null;}if(old)Object.assign(old,p);else{Object.assign(p,newProductIdentity());db.products.push(p);}await save({optimistic:false,notify:false});before=null;closeDialog('productDialog');dbNotify('Article enregistré avec succès.','success')}catch(err){if(before){db=JSON.parse(before);safeRender()}console.error(err);dbNotify('Enregistrement impossible : '+err.message+' Votre saisie est conservée dans le formulaire.','error')}finally{button.disabled=false}};
let saleRowCounter=0;function openSale(){if(!activeProducts().length)return alert('Ajoutez au moins un produit ou service avant de créer une vente.');const sel=document.getElementById('saleClient');sel.innerHTML='<option value="walkin">Client comptoir</option>'+db.clients.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');document.getElementById('saleForm').reset();document.getElementById('saleDate').value=iso();document.getElementById('saleDueDate').value='';document.getElementById('saleItems').innerHTML='';saleRowCounter=0;addSaleRow();updateCreditClientRequirement();openDialog('saleDialog')}
function addSaleRow(){const box=document.getElementById('saleItems'),rid='sr'+(++saleRowCounter),div=document.createElement('div');div.className='saleitem';div.id=rid;div.innerHTML=`<div><label>Produit / service</label><select class="line-product" onchange="recalcSale()">${activeProducts().map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)} ${p.type==='Produit'?'(stock : '+p.stock+')':''}</option>`).join('')}</select></div><div><label>Quantité</label><input class="line-qty" type="number" min="1" step="1" value="1" oninput="recalcSale()"></div><div><label>Prix unitaire hors frais</label><input class="line-price" type="number" min="0" step="1" value="${activeProducts()[0]?.price||0}" oninput="recalcSale()"></div><div class="line-fee-field" hidden><label>Frais de service / unité</label><input class="line-fee" readonly></div><div class="line-cost-field" hidden><label>Coût réel unitaire (devis)</label><input class="line-cost" type="number" min="0" step="1" disabled oninput="recalcSale()"></div><div><button type="button" class="btn danger sm" onclick="document.getElementById('${rid}').remove();recalcSale()">×</button></div>`;box.appendChild(div);const syncQuoteCost=()=>{const p=db.products.find(p=>p.id===div.querySelector('.line-product').value);div.querySelector('.line-fee-field').hidden=p?.type!=='Service'||!num(p.serviceFee);div.querySelector('.line-fee').value=money(p?.type==='Service'?num(p.serviceFee):0);const quote=p?.type==='Service'&&p.billingMode==='Sur devis',field=div.querySelector('.line-cost-field'),input=div.querySelector('.line-cost');field.hidden=!quote;input.disabled=!quote;input.required=quote;input.value='';};div.querySelector('.line-product').addEventListener('change',()=>{let p=db.products.find(p=>p.id===div.querySelector('.line-product').value);div.querySelector('.line-price').value=p.price;syncQuoteCost();recalcSale()});syncQuoteCost();recalcSale()}
function getSaleLines(){return [...document.querySelectorAll('#saleItems .saleitem')].map(el=>{let p=db.products.find(p=>p.id===el.querySelector('.line-product').value);const basePrice=num(el.querySelector('.line-price').value),serviceFee=p?.type==='Service'?num(p.serviceFee):0;return {productId:p?.id,name:p?.name||'',type:p?.type,qty:num(el.querySelector('.line-qty').value),price:basePrice+serviceFee,serviceFee,cost:p?.type==='Service'&&p.billingMode==='Sur devis'?Number(el.querySelector('.line-cost').value):p?.type==='Service'&&Number.isFinite(p.marginRate)?Math.round(num(el.querySelector('.line-price').value)*(1-p.marginRate/100)):num(p?.cost)}})}
function updateCreditClientRequirement(){const sel=document.getElementById('saleClient'), hint=document.getElementById('creditClientHint');if(!sel||!hint)return;const gross=getSaleLines().reduce((a,l)=>a+l.qty*l.price,0),discount=num(document.getElementById('saleDiscount').value),paidNow=num(document.getElementById('salePaid').value);const credit=document.getElementById('saleMethod').value==='Crédit'||paidNow<Math.max(0,gross-discount);hint.style.color=credit?'#b45309':'';hint.textContent=credit?'⚠ Client enregistré obligatoire : sélectionnez son nom. Le client comptoir est interdit pour une vente à crédit.':'Client comptoir autorisé si la vente est intégralement payée.';sel.setCustomValidity(credit&&sel.value==='walkin'?'Sélectionnez un client nominatif pour cette vente à crédit.':'');}
function recalcSale(){const sum=getSaleLines().reduce((a,l)=>a+l.qty*l.price,0),discount=num(document.getElementById('saleDiscount').value),paidNow=num(document.getElementById('salePaid').value),total=Math.max(0,sum-discount);document.getElementById('saleTotal').textContent=money(total);document.getElementById('saleRemainder').textContent='Reste à payer : '+money(Math.max(0,total-paidNow));updateCreditClientRequirement()}
document.getElementById('saleForm').onsubmit=e=>{e.preventDefault();const lines=getSaleLines(),discount=num(document.getElementById('saleDiscount').value),paidNow=num(document.getElementById('salePaid').value),gross=lines.reduce((a,l)=>a+l.qty*l.price,0),total=gross-discount;if(!lines.length||lines.some(l=>!l.productId||!Number.isInteger(l.qty)||l.qty<=0||!Number.isSafeInteger(l.price)||l.price<0||l.price<num(l.serviceFee)||!Number.isSafeInteger(l.serviceFee)||l.serviceFee<0||!Number.isSafeInteger(l.cost)||l.cost<0||((db.products.find(p=>p.id===l.productId)?.type==='Service'&&['Sur devis','Au pourcentage'].includes(db.products.find(p=>p.id===l.productId)?.billingMode))&&l.price===0)))return alert('Vérifiez les articles, quantités, coûts et prix. Les services à tarif variable nécessitent un prix réel.');if(!Number.isInteger(discount)||discount<0||discount>gross||!Number.isInteger(paidNow)||paidNow<0||paidNow>total)return alert('Montants de remise ou de paiement invalides.');const clientId=document.getElementById('saleClient').value,method=document.getElementById('saleMethod').value,isCredit=method==='Crédit'||paidNow<total;if(isCredit&&(clientId==='walkin'||!db.clients.some(c=>c.id===clientId&&String(c.name||'').trim()))){document.getElementById('saleClient').setCustomValidity('Le nom du client est obligatoire pour une vente à crédit.');document.getElementById('saleClient').reportValidity();return;}document.getElementById('saleClient').setCustomValidity('');let counts={};for(const l of lines)if(l.type==='Produit')counts[l.productId]=(counts[l.productId]||0)+l.qty;for(const [pid,qty] of Object.entries(counts)){let p=db.products.find(x=>x.id===pid);if(p.stock<qty)return alert(`Stock insuffisant pour ${p.name} : ${p.stock} disponible(s), ${qty} demandé(s).`)}for(const [pid,qty] of Object.entries(counts))db.products.find(x=>x.id===pid).stock-=qty;const s={id:id(),number:next('sale','FAC-'+new Date().getFullYear()+'-'),date:document.getElementById('saleDate').value,clientId:document.getElementById('saleClient').value,dueDate:document.getElementById('saleDueDate').value,lines,discount,total,payments:paidNow?[{id:id(),date:iso(),amount:paidNow,method:document.getElementById('saleMethod').value}]:[],note:document.getElementById('saleNote').value.trim()};db.sales.push(s);v3Log('Vente enregistrée',s.number+' '+money(s.total));save();closeDialog('saleDialog');navigate('sales');showInvoice(s.id)};
function renderSales(){let q=document.getElementById('saleSearch').value.toLowerCase(),list=db.sales.filter(s=>[s.number,clientName(s.clientId)].join(' ').toLowerCase().includes(q));document.getElementById('salesTable').innerHTML=list.slice().reverse().map(s=>`<tr><td><b>${esc(s.number)}</b></td><td>${esc(s.date)}</td><td>${esc(clientName(s.clientId))}</td><td>${money(s.total)}</td><td>${money(paid(s))}</td><td>${money(due(s))}</td><td>${badge(s)}</td><td><div class="actions"><button class="btn sm" onclick="showInvoice('${s.id}')">Facture</button>${due(s)>0?`<button class="btn sm primary" onclick="openPayment('${s.id}')">Encaisser</button>`:''}</div></td></tr>`).join('')||empty(8)}
function openPayment(sid){const s=db.sales.find(x=>x.id===sid);if(!s||due(s)<=0)return;const f=document.getElementById('paymentForm');f.reset();f.elements.saleId.value=sid;f.elements.date.value=iso();f.elements.amount.max=due(s);f.elements.amount.value=due(s);document.getElementById('paymentInfo').innerHTML=`Facture <strong>${esc(s.number)}</strong> — Reste à payer : <strong>${money(due(s))}</strong>`;openDialog('paymentDialog')}
document.getElementById('paymentForm').onsubmit=e=>{e.preventDefault();const f=e.target,s=db.sales.find(x=>x.id===f.elements.saleId.value),a=Number(f.elements.amount.value);if(!s||!Number.isInteger(a)||a<=0||a>due(s))return alert('Montant invalide ou supérieur au reste à payer.');s.payments.push({id:id(),date:f.elements.date.value,amount:a,method:f.elements.method.value});v3Log('Paiement enregistré',s.number+' '+money(a));save();closeDialog('paymentDialog')};
function openExpense(){const f=document.getElementById('expenseForm');f.reset();f.elements.date.value=iso();openDialog('expenseDialog')}
document.getElementById('expenseForm').onsubmit=e=>{e.preventDefault();const f=e.target,a=Number(f.elements.amount.value);if(!Number.isInteger(a)||a<=0)return alert('Montant invalide.');db.expenses.push({id:id(),code:next('expense','DEP-'),date:f.elements.date.value,label:f.elements.label.value.trim(),category:f.elements.category.value,amount:a,method:f.elements.method.value});v3Log('Dépense enregistrée',f.elements.label.value.trim()+' '+money(a));save();closeDialog('expenseDialog')};
function renderExpenses(){document.getElementById('expensesTable').innerHTML=db.expenses.slice().reverse().map(e=>`<tr><td>${esc(e.date)}</td><td><b>${esc(e.label)}</b></td><td>${esc(e.category)}</td><td>${money(e.amount)}</td><td><span class="hint">${esc(e.code)}</span></td></tr>`).join('')||empty(5)}
function reportMonthBounds(year,month){const y=Number(year),m=Number(month);if(!Number.isInteger(y)||y<1900||y>9998||!Number.isInteger(m)||m<1||m>12)return null;const prefix=String(y)+'-'+String(m).padStart(2,'0');return [prefix+'-01',prefix+'-'+new Date(Date.UTC(y,m,0)).getUTCDate()]}
function selectReportPeriod(mode){const year=document.getElementById('reportYear'),month=document.getElementById('reportMonth'),from=document.getElementById('reportFrom'),to=document.getElementById('reportTo');if(!year.value){const today=iso();year.value=today.slice(0,4);month.value=Number(today.slice(5,7))}if(mode==='monthly'){const bounds=reportMonthBounds(year.value,month.value);if(!bounds){alert('Veuillez saisir une année valide.');return}[from.value,to.value]=bounds}else if(mode==='general'){from.value='';to.value=''}document.getElementById('reportMonthFields').style.display=mode==='monthly'?'grid':'none';document.getElementById('reportCustomFields').style.display=mode==='custom'?'grid':'none';for(const [id,key] of [['reportGeneral','general'],['reportMonthly','monthly'],['reportCustom','custom']]){const b=document.getElementById(id);b.classList.toggle('primary',key===mode);b.setAttribute('aria-pressed',String(key===mode))}renderReports()}
function getReport(){let from=document.getElementById('reportFrom').value||'0000-01-01',to=document.getElementById('reportTo').value||'9999-12-31';return {from,to,sales:db.sales.filter(s=>!s.cancelled&&s.date>=from&&s.date<=to),expenses:db.expenses.filter(e=>e.date>=from&&e.date<=to)}}
// Les frais facturés au client sont neutralisés en marge, y compris sur les anciennes commandes.
const isDeliveryCharge=(sale,line)=>sale.onlineOrder===true&&line.productId==='delivery-fee';
const effectiveLineCost=(sale,line)=>num(line.qty)*num(isDeliveryCharge(sale,line)?line.price:line.cost);
const lineServiceFee=(sale,line)=>!isDeliveryCharge(sale,line)&&line.type==='Service'?Math.max(0,Math.min(num(line.price),num(line.serviceFee)))*num(line.qty):0;
const saleNetServiceFees=sale=>{const pre=(sale.lines||[]).reduce((n,l)=>n+num(l.qty)*num(l.price),0);return pre>0?(sale.lines||[]).reduce((n,l)=>n+lineServiceFee(sale,l),0)*Math.max(0,pre-num(sale.discount))/pre:0;};
function reportData(){
 const r=getReport(),sales=r.sales,expenses=r.expenses,from=r.from,to=r.to;
 const groups=new Map(), cats=new Map(),expGroups=new Map();let gross=0,cost=0,quantity=0,discounts=0,serviceFees=0;
 for(const s of sales){gross+=num(s.total);discounts+=num(s.discount);const pre=(s.lines||[]).reduce((v,l)=>v+num(l.qty)*num(l.price),0);
  for(const l of s.lines||[]){const p=db.products.find(p=>p.id===l.productId),category=isDeliveryCharge(s,l)?'Livraison / expédition':p?.category||'Sans catégorie';const key=category+'\u0001'+(l.productId||l.name);const o=groups.get(key)||{category,name:l.name,sales:new Set(),clients:new Set(),quantity:0,revenue:0,cost:0,serviceFees:0};let lineAmount=num(l.qty)*num(l.price);let allocated=pre>0?num(s.discount)*lineAmount/pre:0;let revenue=lineAmount-allocated;const fee=lineAmount>0?lineServiceFee(s,l)*Math.max(0,revenue)/lineAmount:0;o.serviceFees+=fee;serviceFees+=fee;o.sales.add(s.id);o.clients.add(s.clientId==='walkin'?s.id:s.clientId);o.quantity+=isDeliveryCharge(s,l)?0:num(l.qty);o.revenue+=revenue;o.cost+=effectiveLineCost(s,l);quantity+=isDeliveryCharge(s,l)?0:num(l.qty);cost+=effectiveLineCost(s,l);groups.set(key,o);
   const c=cats.get(category)||{name:category,sales:new Set(),revenue:0,margin:0};c.sales.add(s.id);c.revenue+=revenue;c.margin+=revenue-effectiveLineCost(s,l);cats.set(category,c);
  }
 }
 let ex=0;for(const e of expenses){ex+=num(e.amount);let c=expGroups.get(e.category)||{name:e.category,count:0,total:0};c.count++;c.total+=num(e.amount);expGroups.set(e.category,c)}
 const paymentsPeriod=db.sales.filter(s=>!s.cancelled).flatMap(s=>(s.payments||[]).filter(p=>p.date>=from&&p.date<=to).map(p=>({...p,sale:s})));const collected=paymentsPeriod.reduce((a,p)=>a+num(p.amount),0);const collectedServiceFees=paymentsPeriod.reduce((a,p)=>a+(p.sale.total>0?saleNetServiceFees(p.sale)*num(p.amount)/p.sale.total:0),0);const collectedOnSelected=sales.reduce((a,s)=>a+(s.payments||[]).filter(p=>p.date>=from&&p.date<=to).reduce((b,p)=>b+num(p.amount),0),0);const outstanding=sales.reduce((a,s)=>a+due(s),0);const allOutstanding=db.sales.filter(s=>!s.cancelled).reduce((a,s)=>a+due(s),0);const margin=gross-cost,result=margin-ex;
 return {...r,groups:[...groups.values()].sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name)),categories:[...cats.values()].sort((a,b)=>b.revenue-a.revenue),expenseGroups:[...expGroups.values()].sort((a,b)=>b.total-a.total),gross,cost,quantity,discounts,serviceFees,collectedServiceFees,ex,margin,result,collected,collectedOnSelected,outstanding,allOutstanding,paymentsPeriod};
}
function reportIndicators(d){return [
 ['Nombre total de ventes',String(d.sales.length)],['Nombre de clients distincts identifiables',String(new Set(d.sales.filter(s=>s.clientId!=='walkin').map(s=>s.clientId)).size)],['Quantité totale vendue',String(d.quantity)],['Chiffre d’affaires total',money(d.gross)],['Frais de service facturés (inclus dans le CA et la marge)',money(d.serviceFees)],['Frais de service encaissés (quote-part proportionnelle)',money(d.collectedServiceFees)],['Frais de livraison et expédition (charges directes incluses dans les coûts)',money(d.sales.reduce((a,s)=>a+(s.lines||[]).filter(l=>isDeliveryCharge(s,l)).reduce((n,l)=>n+effectiveLineCost(s,l),0),0))],['Coûts directs (articles et livraison / expédition)',money(d.cost)],['Marge brute estimée',money(d.margin)],['Dépenses enregistrées',money(d.ex)],['Résultat de gestion estimé après dépenses',money(d.result)],['Encaissements reçus pendant la période (toutes ventes)',money(d.collected)],['Encaissements reçus sur les ventes de la période',money(d.collectedOnSelected)],['Créances encore dues sur les ventes de la période',money(d.outstanding)],['Créances totales de l’entreprise à ce jour',money(d.allOutstanding)]
]}
function reportTr(o){return `<tr><td>${esc(o.category)}</td><td>${esc(o.name)}</td><td>${o.sales.size}</td><td>${o.clients.size}</td><td>${o.quantity}</td><td>${money(o.revenue)}</td><td>${money(o.serviceFees)}</td><td>${money(o.cost)}</td><td>${money(o.revenue-o.cost)}</td></tr>`}
function reportTotalTr(d){return `<tr class="totalrow"><td colspan="2"><b>TOTAL GLOBAL</b></td><td><b>${d.sales.length}</b></td><td><b>${new Set(d.sales.filter(s=>s.clientId!=='walkin').map(s=>s.clientId)).size}</b></td><td><b>${d.quantity}</b></td><td><b>${money(d.gross)}</b></td><td><b>${money(d.serviceFees)}</b></td><td><b>${money(d.cost)}</b></td><td><b>${money(d.margin)}</b></td></tr>`}
function renderReports(){const d=reportData();document.getElementById('reportPeriodLabel').textContent=d.from==='0000-01-01'&&d.to==='9999-12-31'?'Toutes périodes':'Période : '+(d.from==='0000-01-01'?'Début':d.from.split('-').reverse().join('/'))+' au '+(d.to==='9999-12-31'?'Aujourd’hui':d.to.split('-').reverse().join('/'));document.getElementById('reportStats').innerHTML=statHtml('Chiffre d’affaires',money(d.gross),d.sales.length+' vente(s)')+statHtml('Marge brute estimée',money(d.margin),'CA – coût des ventes')+statHtml('Dépenses enregistrées',money(d.ex),d.expenses.length+' dépense(s)')+statHtml('Résultat estimé',money(d.result),'Marge – dépenses')+statHtml('Encaissements de la période',money(d.collected),'Y compris factures antérieures')+statHtml('Créances totales',money(d.allOutstanding),'Toutes les ventes');
 document.getElementById('reportProductRows').innerHTML=d.groups.map(reportTr).join('')||empty(9,'Aucune vente sur cette période');document.getElementById('reportProductFoot').innerHTML=reportTotalTr(d);
 document.getElementById('reportSummaryRows').innerHTML=reportIndicators(d).map(([a,b])=>`<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td></tr>`).join('');document.getElementById('reportCategoryRows').innerHTML=d.categories.map(c=>`<tr><td>${esc(c.name)}</td><td>${c.sales.size}</td><td>${money(c.revenue)}</td><td>${money(c.margin)}</td></tr>`).join('')||empty(4);
 document.getElementById('reportExpenseRows').innerHTML=d.expenseGroups.map(c=>`<tr><td>${esc(c.name)}</td><td>${c.count}</td><td>${money(c.total)}</td></tr>`).join('')||empty(3);
 document.getElementById('reportPaymentsRows').innerHTML=[['Encaissements de la période',d.collected],['Créances sur ventes filtrées',d.outstanding],['Créances toutes périodes',d.allOutstanding]].map(([label,v])=>`<tr><td>${esc(label)}</td><td><b>${money(v)}</b></td></tr>`).join('');
 document.getElementById('reportRows').innerHTML=d.sales.slice().reverse().map(s=>`<tr><td>${esc(s.date)}</td><td>${esc(s.number)}</td><td>${esc(clientName(s.clientId))}</td><td>${money(s.total)}</td><td>${money(paid(s))}</td><td>${money(due(s))}</td><td>${money((s.lines||[]).reduce((a,l)=>a+effectiveLineCost(s,l),0))}</td></tr>`).join('')||empty(7);
 document.getElementById('reportNarrative').textContent=reportNarrative(d);
}
function reportNarrative(d){return `La période étudiée comprend ${d.sales.length} vente(s), représentant ${money(d.gross)} de chiffre d’affaires pour ${d.quantity} unité(s) vendue(s). Le coût des ventes est estimé à ${money(d.cost)}, soit une marge brute de ${money(d.margin)}. Après ${money(d.ex)} de dépenses enregistrées, le résultat de gestion indicatif est de ${money(d.result)}. Les encaissements effectivement datés de la période représentent ${money(d.collected)} (y compris les règlements de ventes antérieures). Les créances restant dues sur les ventes de cette période atteignent ${money(d.outstanding)} ; les créances totales de l’entreprise atteignent ${money(d.allOutstanding)}. Ces chiffres reposent exclusivement sur les opérations saisies et n’intègrent pas les taxes, ajustements d'inventaire ni autres obligations non enregistrées.`}
function downloadReportCSV(){const d=reportData();const rows=[['Catégorie','Produit/service','Nombre de ventes','Clients identifiables ou passages comptoir','Quantité','Chiffre d’affaires XOF','Frais de service séparés XOF','Charges estimées XOF','Bénéfice estimé XOF'],...d.groups.map(g=>[g.category,g.name,g.sales.size,g.clients.size,g.quantity,Math.round(g.revenue),Math.round(g.serviceFees),g.cost,Math.round(g.revenue-g.cost)])];downloadFile('\ufeff'+rows.map(csvLine).join('\r\n'),'BILAN_DETAILLE_'+iso()+'.csv','text/csv;charset=utf-8')}
function companyIdentityHTML(co){const currency=co.currency||'XOF';const cap=String(co.capital??'').trim();const moneyCapital=cap&&Number.isFinite(Number(cap))?Number(cap).toLocaleString('fr-FR')+' '+esc(currency):cap?esc(cap)+' '+esc(currency):'';const legal=[moneyCapital?'Capital social : '+moneyCapital:'',co.rccm?'RCCM : '+esc(co.rccm):''].filter(Boolean);const management=[co.taxId?'Compte Contribuable : '+esc(co.taxId):'',co.manager?'Gérant : '+esc(co.manager):''].filter(Boolean);return (legal.length?'<div>'+legal.join(' · ')+'</div>':'')+(management.length?'<div>'+management.join(' · ')+'</div>':'')}
function invoiceHTML(s){const c=db.clients.find(x=>x.id===s.clientId),co=db.company;return `<article class="invoice"><div class="invoice-header"><div><h2>${esc(co.name)}</h2><div>${esc(co.address||'')}</div><div>${esc(co.phone||'')}</div><div>${esc(co.email||'')}</div>${companyIdentityHTML(co)}</div><div style="text-align:right"><h2>FACTURE</h2><b>${esc(s.number)}</b><div>Date : ${esc(s.date)}</div><div>Statut : ${esc(status(s))}</div></div></div><div class="invoice-details"><div><b>Facturé à</b><div>${esc(c?.name||'Client comptoir')}</div><div>${esc(c?.address||'')}</div><div>${esc(c?.phone||'')}</div><div>${esc(c?.email||'')}</div></div><div style="text-align:right"><b>Devise : ${esc(co.currency||'XOF')}</b></div></div><div class="tablewrap"><table><thead><tr><th>Désignation</th><th>Qté</th><th>Prix unitaire</th><th>Montant</th></tr></thead><tbody>${s.lines.map(l=>`<tr><td>${esc(l.name)}${l.serviceFee?`<br><small>Dont frais de service : ${money(l.serviceFee)} / unité</small>`:''}</td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.qty*l.price)}</td></tr>`).join('')}</tbody></table></div><div class="totals"><div><span>Sous-total</span><span>${money(s.total+s.discount)}</span></div><div><span>Remise</span><span>${money(s.discount)}</span></div><div><span>Total</span><span>${money(s.total)}</span></div><div><span>Déjà payé</span><span>${money(paid(s))}</span></div><div><span>Reste à payer</span><span>${money(due(s))}</span></div></div>${s.note?`<p><b>Observations :</b> ${esc(s.note)}</p>`:''}<hr style="border:0;border-top:1px solid #e2e8f0;margin-top:45px"><small>${esc(co.footer||'Merci pour votre confiance !')}</small></article>`}
let currentInvoice=null;function showInvoice(sid){const s=db.sales.find(x=>x.id===sid);if(!s)return;currentInvoice=sid;document.getElementById('invoiceView').innerHTML=invoiceHTML(s);openDialog('invoiceDialog')}
function printInvoice(){let s=db.sales.find(x=>x.id===currentInvoice);if(!s)return;document.getElementById('printZone').innerHTML=invoiceHTML(s);window.print()}
function printReport(){const d=reportData(),co=db.company,now=new Date(),stamp=now.toLocaleString('fr-FR'),n='BILAN-'+now.getFullYear()+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')+'-'+String(now.getHours()).padStart(2,'0')+String(now.getMinutes()).padStart(2,'0'),header=`<div class="report-pdf-head"><div class="report-pdf-logo">GGP<small>GESTION PRO</small></div><div class="report-pdf-company"><strong>${esc(co.name)}</strong><div>${esc(co.address||'')}</div><div>${esc(co.phone||'')} ${co.email?' · '+esc(co.email):''}</div>${companyIdentityHTML(co)}</div></div>`;
const summary=reportIndicators(d).map(([k,v])=>`<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('');
const category=d.categories.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.sales.size}</td><td>${money(x.revenue)}</td><td>${money(x.margin)}</td></tr>`).join('');
const expenses=d.expenseGroups.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.count}</td><td>${money(x.total)}</td></tr>`).join('');
const rows=d.groups.map(reportTr).join('')||empty(9,'Aucune vente sur la période');
document.getElementById('printZone').innerHTML=`<article class="bilan-paper">${header}<div class="report-pdf-ribbon"><span>◷ &nbsp; ${esc(stamp)}</span><b>RAPPORT BILAN DÉTAILLÉ DE L’ENTREPRISE</b></div><div class="report-pdf-sub">${esc(co.name)} — Période : ${esc(d.from==='0000-01-01'?'Début':d.from)} au ${esc(d.to==='9999-12-31'?'Aujourd’hui':d.to)}<div>N° Rapport : ${n} &nbsp; | &nbsp; Édité le : ${esc(stamp)}</div></div><div class="report-pdf-section"><h3>VENTES GÉNÉRALES DES PRODUITS ET SERVICES VENDUS</h3><table class="report-pdf-table"><thead><tr><th>Catégorie</th><th>Produit / Service</th><th>Nombre de ventes</th><th>Clients servis*</th><th>Quantité totale</th><th>Chiffre d’affaires</th><th>Frais service</th><th>Charges estimées</th><th>Bénéfice estimé</th></tr></thead><tbody>${rows}${reportTotalTr(d)}</tbody></table></div><div class="report-pdf-section"><h3>RÉSUMÉ FINANCIER DE L’EXERCICE</h3><table class="report-pdf-summary"><thead><tr><th>Indicateur</th><th>Valeur</th></tr></thead><tbody>${summary}</tbody></table></div><div class="report-pdf-section"><h3>VENTES PAR CATÉGORIE</h3><table class="report-pdf-summary"><thead><tr><th>Catégorie</th><th>Ventes</th><th>Chiffre d’affaires</th><th>Marge estimée</th></tr></thead><tbody>${category||empty(4)}</tbody></table></div><div class="report-pdf-section"><h3>DÉPENSES ENREGISTRÉES</h3><table class="report-pdf-summary"><thead><tr><th>Catégorie</th><th>Nombre</th><th>Montant</th></tr></thead><tbody>${expenses||empty(3)}</tbody></table></div><div class="report-pdf-section"><h3>ANALYSE DE LA SITUATION</h3><p>${esc(reportNarrative(d))}</p></div><p class="report-pdf-notes">* Les clients au comptoir sans fiche individuelle ne peuvent pas être distingués de façon certaine. Les frais de service facturés sont inclus dans le chiffre d’affaires et la marge, sans double comptage. Ce rapport est une synthèse indicative de gestion, non un bilan comptable certifié.</p><div class="report-pdf-sign"><strong>LE RESPONSABLE</strong><div>Signature et cachet</div></div></article>`;window.print()}
function renderSettings(){let f=document.getElementById('settingsForm');for(let k of ['name','rccm','taxId','manager','address','phone','email','capital','currency','footer'])f.elements[k].value=db.company[k]||(k==='currency'?'XOF':'')}
function wavePrefixIsValid(raw){if(!raw)return true;try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname.toLowerCase()==='pay.wave.com'&&u.searchParams.has('amount')&&u.searchParams.get('amount')===''&&/amount=$/.test(raw)&&!u.hash}catch{return false}}
function wavePaymentLink(balance){const prefix=String(currentWave||'').trim();if(!wavePrefixIsValid(prefix)||!prefix)return '';const amount=Math.round(Number(balance));return Number.isSafeInteger(amount)&&amount>0?prefix+String(amount):''}
document.getElementById('settingsForm').onsubmit=async e=>{e.preventDefault();const f=e.target;for(let k of ['name','rccm','taxId','manager','address','phone','email','capital','currency','footer'])db.company[k]=f.elements[k].value.trim();save();try{await queue}catch{return}alert('Paramètres enregistrés.')};
function csvLine(xs){return xs.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(';')}
function downloadCSV(type){let rows=[['Numéro','Date','Client','Total XOF','Payé XOF','Reste XOF','Statut'],...db.sales.map(s=>[s.number,s.date,clientName(s.clientId),s.total,paid(s),due(s),status(s)])];downloadFile('\ufeff'+rows.map(csvLine).join('\r\n'),'global_gestion_ventes.csv','text/csv;charset=utf-8')}
function downloadFile(content,name,mime){const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportBackup(){downloadFile(JSON.stringify({format:'GLOBAL_GESTION_PRO',version:1,exportedAt:new Date().toISOString(),data:db},null,2),'GLOBAL_GESTION_PRO_sauvegarde_'+iso()+'.json','application/json')}
async function importBackup(event){const f=event.target.files?.[0];event.target.value='';if(!f)return;let parsed;try{parsed=JSON.parse(await f.text())}catch{return alert('Fichier JSON illisible.')}if(parsed.format!=='GLOBAL_GESTION_PRO'||parsed.version!==1||!validDB(parsed.data))return alert('Cette sauvegarde n’est pas compatible.');if(!await dbConfirm('ATTENTION : la restauration remplacera toutes les données actuelles. Continuer ?'))return;const previous=db;try{db=normalizeDB(parsed.data,db.company.name)}catch(err){alert(err.message);return}try{await save({optimistic:false,restore:true})}catch{db=previous;safeRender();return}navigate('dashboard');alert('Sauvegarde restaurée avec succès.')}
function renderAll(){document.getElementById('todayDate').textContent=new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});document.getElementById('companyTop').textContent=db.company.name;renderDashboard();renderClients();renderProducts();renderProductLabels();renderSales();renderExpenses();renderReports();if(!document.getElementById('settings').classList.contains('active'))renderSettings()}
// MEGA BOUTIQUE V3 — fonctionnalités complémentaires locales
function v3Init(){
 db=normalizeDB(db,db.company?.name);
}
v3Init();
function v3Log(action,detail){db.audit.push({id:id(),date:new Date().toISOString(),action,detail});if(db.audit.length>5000)db.audit.shift()}
function v3Val(x){return Number.isFinite(Number(x))?Number(x):0}
function v3Date(x){return new Date(x+'T12:00:00')}
function v3DaysBefore(a,b){return Math.round((v3Date(b)-v3Date(a))/86400000)}
function v3Outstanding(){return db.sales.filter(s=>!s.cancelled&&due(s)>0).sort((a,b)=>(a.dueDate||a.date).localeCompare(b.dueDate||b.date))}
function v3InPeriod(d,from,to){return d>=from&&d<=to}
function v3CashRows(){const rows=[];for(const s of db.sales)for(const p of s.payments||[])rows.push({id:p.id,date:p.date,type:'Entrée',source:'Facture '+s.number,label:clientName(s.clientId),method:p.method||'Non précisé',amount:v3Val(p.amount)});for(const e of db.expenses)rows.push({id:e.id,date:e.date,type:'Sortie',source:'Dépense '+e.code,label:e.label,method:e.method||'Espèces',amount:v3Val(e.amount)});for(const x of db.cashAdjustments)rows.push({id:x.id,date:x.date,type:x.type,source:'Ajustement de caisse',label:x.label,method:x.method,amount:x.amount});return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.source.localeCompare(b.source))}
function v3Balance(rows){return rows.reduce((a,r)=>a+(r.type==='Entrée'?r.amount:-r.amount),0)}
function cashPeriodData(rows,from,to){const filtered=rows.filter(x=>x.date>=from&&x.date<=to),opening=v3Balance(rows.filter(x=>x.date<from)),ending=v3Balance(rows.filter(x=>x.date<=to)),methods=new Map();for(const x of rows.filter(x=>x.date<=to))methods.set(x.method,(methods.get(x.method)||0)+(x.type==='Entrée'?x.amount:-x.amount));return {filtered,opening,ending,entries:filtered.filter(x=>x.type==='Entrée').reduce((n,x)=>n+x.amount,0),exits:filtered.filter(x=>x.type==='Sortie').reduce((n,x)=>n+x.amount,0),net:v3Balance(filtered),methods:[...methods].sort((a,b)=>b[1]-a[1])};}
function selectCashPeriod(mode){const el=id=>document.getElementById(id),year=el('cashYear'),month=el('cashMonth');if(!year.value){year.value=iso().slice(0,4);month.value=Number(iso().slice(5,7))}if(mode==='monthly'){const bounds=reportMonthBounds(year.value,month.value);if(!bounds)return alert('Veuillez saisir une année valide.');[el('cashFrom').value,el('cashTo').value]=bounds}else if(mode==='general'){el('cashFrom').value='';el('cashTo').value=''}el('cashMonthFields').style.display=mode==='monthly'?'grid':'none';el('cashCustomFields').style.display=mode==='custom'?'grid':'none';for(const [id,key] of [['cashGeneral','general'],['cashMonthly','monthly'],['cashCustom','custom']]){el(id).classList.toggle('primary',key===mode);el(id).setAttribute('aria-pressed',String(key===mode))}v3RenderCash()}
function currentCashPeriod(){const from=document.getElementById('cashFrom').value||'0000-01-01',to=document.getElementById('cashTo').value||'9999-12-31';if(from>to)return null;const label=from==='0000-01-01'&&to==='9999-12-31'?'Toutes périodes':(from==='0000-01-01'?'Depuis le début':'Du '+from.split('-').reverse().join('/'))+(to==='9999-12-31'?' à ce jour (mouvements enregistrés)':' au '+to.split('-').reverse().join('/'));return {...cashPeriodData(v3CashRows(),from,to),label}}
function cashSummary(d){return [['Solde initial',d.opening],['Encaissements',d.entries],['Décaissements',d.exits],['Flux net',d.net],['Solde final',d.ending]]}
function cashJournal(d){return d.filtered.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.source)}</td><td>${esc(x.label)}</td><td>${esc(x.method)}</td><td>${money(x.amount)}</td></tr>`).join('')||empty(6)}
function cashMethodRows(d){return d.methods.map(([k,v])=>`<tr><td>${esc(k)}</td><td>${money(v)}</td></tr>`).join('')||empty(2)}
function v3RenderCash(){const d=currentCashPeriod();document.getElementById('cashPeriodLabel').textContent=d?d.label:'Période invalide : la date de début dépasse la date de fin.';document.getElementById('cashStats').innerHTML=d?cashSummary(d).map(([k,v])=>statHtml(k,money(v),'')).join(''):'';document.getElementById('cashMethods').innerHTML=d?cashMethodRows(d):'';document.getElementById('cashRows').innerHTML=d?cashJournal(d):''}
function printCashPeriod(){const d=currentCashPeriod();if(!d)return alert('Veuillez choisir une période valide.');document.getElementById('printZone').innerHTML=`<article class="bilan-paper">${v3PrintHeader('RAPPORT DE TRÉSORERIE ET JOURNAL DE CAISSE')}<h3>${esc(d.label)}</h3><table class="report-pdf-summary"><tbody>${cashSummary(d).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${money(v)}</td></tr>`).join('')}</tbody></table><h3>Soldes par mode de règlement en fin de période</h3><table class="report-pdf-summary"><thead><tr><th>Mode</th><th>Solde</th></tr></thead><tbody>${cashMethodRows(d)}</tbody></table><h3>Journal des opérations</h3><table class="report-pdf-summary" style="white-space:normal;overflow-wrap:anywhere"><thead><tr><th>Date</th><th>Type</th><th>Référence</th><th>Description</th><th>Mode</th><th>Montant</th></tr></thead><tbody>${cashJournal(d)}</tbody></table><div class="report-pdf-sign">LE RESPONSABLE<br><br>_______________________</div></article>`;window.print()}
function v3RenderDebts(){const q=(document.getElementById('debtSearch').value||'').toLowerCase(),rows=v3Outstanding().filter(s=>(s.number+' '+clientName(s.clientId)).toLowerCase().includes(q)),today=iso(),overdue=rows.filter(s=>s.dueDate&&s.dueDate<today);document.getElementById('debtStats').innerHTML=statHtml('Créances totales',money(rows.reduce((a,s)=>a+due(s),0)),rows.length+' facture(s)')+statHtml('Créances échues',money(overdue.reduce((a,s)=>a+due(s),0)),overdue.length+' facture(s)')+statHtml('Acomptes reçus',money(rows.reduce((a,s)=>a+paid(s),0)),'Sur factures encore ouvertes')+statHtml('Clients débiteurs',new Set(rows.map(s=>s.clientId)).size,'Y compris comptoir');document.getElementById('debtRows').innerHTML=rows.map(s=>`<tr><td>${esc(s.number)}</td><td>${esc(clientName(s.clientId))}</td><td>${esc(s.date)}</td><td>${esc(s.dueDate||'—')}</td><td>${money(s.total)}</td><td>${money(paid(s))}</td><td><b>${money(due(s))}</b></td><td>${s.dueDate&&s.dueDate<today?'<span class="pill bad">Échue</span>':badge(s)}</td><td><button class="btn sm primary" onclick="openPayment('${s.id}')">Encaisser</button> <button class="btn sm" onclick="v3Relance('${s.id}')">WhatsApp</button></td></tr>`).join('')||empty(9)}
function v3Relance(sid){const s=db.sales.find(s=>s.id===sid);if(!s)return;const balance=due(s);if(!(balance>0)){alert('Cette facture est déjà soldée.');return;}const c=db.clients.find(c=>c.id===s.clientId);const wave=wavePaymentLink(balance);const formattedDate=String(s.date||'').match(/^\d{4}-\d{2}-\d{2}$/)?s.date.split('-').reverse().join('/'):s.date;const msg=`Bonjour, concernant la facture « ${s.number} » du « ${formattedDate} », le solde restant est de « ${money(balance)} ». Merci de nous contacter pour le règlement. ${db.company.name}${wave?' ou Payer avec Wave en cliquant sur ce lien :\n'+wave:''}`;const phone=(c?.phone||'').replace(/\D/g,'');if(!phone){navigator.clipboard?.writeText(msg).then(()=>alert('Client sans numéro. Message de relance copié.')).catch(()=>dbPrompt('Copiez le message :',msg));return}window.open('https://wa.me/'+(phone.startsWith('225')?phone:'225'+phone)+'?text='+encodeURIComponent(msg),'_blank','noopener')}

function v3RenderObligations(){const month=document.getElementById('obMonth').value||iso().slice(0,7);let dueThis=0,paidThis=0;const rows=db.obligations.map(o=>{const applies=(!o.start||o.start.slice(0,7)<=month)&&(!o.end||o.end.slice(0,7)>=month);if(!applies)return '';const p=(o.payments||[]).filter(p=>p.month===month).reduce((a,p)=>a+p.amount,0),rest=Math.max(0,o.amount-p);dueThis+=o.amount;paidThis+=p;return `<tr><td>${esc(o.label)}</td><td>${esc(o.category)}</td><td>${money(o.amount)}</td><td>${money(p)}</td><td>${money(rest)}</td><td>${esc(o.start?.slice(0,7)||'—')} → ${esc(o.end?.slice(0,7)||'Sans fin définie')}</td><td><button class="btn sm primary" onclick="v3PayObligation('${o.id}')" ${rest===0?'disabled':''}>Régler</button> <button class="btn sm danger" onclick="v3RemoveObligation('${o.id}')">Supprimer</button> <button class="btn sm" onclick="v3EditObligation('${o.id}')">Modifier</button></td></tr>`}).filter(Boolean);document.getElementById('obStats').innerHTML=statHtml('Obligations du mois',money(dueThis),'Total prévu')+statHtml('Déjà réglé',money(paidThis),'Paiements enregistrés')+statHtml('Reste à régler',money(dueThis-paidThis),'Non soldé')+statHtml('Taux de couverture',dueThis?Math.round(paidThis/dueThis*100)+' %':'—','Mois sélectionné');document.getElementById('obRows').innerHTML=rows.join('')||empty(7)}
async function v3PayObligation(key){const o=db.obligations.find(x=>x.id===key),month=document.getElementById('obMonth').value||iso().slice(0,7);if(!o)return;const already=(o.payments||[]).filter(p=>p.month===month).reduce((a,p)=>a+p.amount,0),remaining=Math.max(0,o.amount-already);if(!remaining)return;const str=await dbPrompt('Montant réglé pour '+o.label+' (reste '+money(remaining)+') :',remaining);if(str===null)return;const amount=Number(str);if(!Number.isInteger(amount)||amount<1||amount>remaining)return alert('Montant invalide.');const method=(await dbPrompt('Mode de paiement :','Espèces'))||'Espèces';const dat=await dbPrompt('Date du règlement (AAAA-MM-JJ) :',iso());if(!/^\d{4}-\d{2}-\d{2}$/.test(dat||''))return alert('Date invalide.');o.payments??=[];o.payments.push({id:id(),date:dat,month,amount,method});db.expenses.push({id:id(),code:next('expense','DEP-'),date:dat,label:'Obligation '+o.label+' ('+month+')',category:o.category,amount,method,obligationId:o.id});v3Log('Obligation réglée',o.label+' '+money(amount));save()}
async function v3RemoveObligation(key){const o=db.obligations.find(x=>x.id===key);if(!o||!await dbConfirm('Archiver cette obligation ? Les règlements déjà enregistrés seront conservés.'))return;o.end=iso().slice(0,7)+'-01';o.archived=true;v3Log('Obligation archivée',o.label);save()}
function v3RenderStock(){const low=activeProducts().filter(p=>p.type==='Produit'&&p.stock<=p.minStock),value=activeProducts().filter(p=>p.type==='Produit').reduce((a,p)=>a+p.stock*p.cost,0);document.getElementById('stockStats').innerHTML=statHtml('Références',activeProducts().filter(p=>p.type==='Produit').length,'Produits avec stock')+statHtml('Stock faible',low.length,'Au niveau du seuil')+statHtml('Valeur au coût',money(value),'Estimation sur le prix d’achat')+statHtml('Mouvements',db.stockMovements.length,'Ajustements documentés');document.getElementById('stockRows').innerHTML=activeProducts().filter(p=>p.type==='Produit').map(p=>`<tr><td>${esc(p.code)}</td><td>${esc(p.name)}</td><td>${money(p.cost)}</td><td>${p.stock}</td><td>${p.minStock}</td><td>${money(p.stock*p.cost)}</td><td>${p.stock<=p.minStock?'<span class="pill bad">À réapprovisionner</span>':'<span class="pill">OK</span>'}</td><td><button class="btn sm" onclick="v3AdjustStock('${p.id}')">Inventaire</button></td></tr>`).join('')||empty(8);document.getElementById('stockMovementRows').innerHTML=db.stockMovements.slice().reverse().slice(0,80).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.product)}</td><td>${x.previous}</td><td>${x.newStock}</td><td>${esc(x.reason)}</td></tr>`).join('')||empty(5)}
async function v3AdjustStock(pid){const p=db.products.find(p=>p.id===pid);if(!p)return;const n=await dbPrompt('Quantité réelle après inventaire pour '+p.name+' :',p.stock);if(n===null)return;const amount=Number(n);if(!Number.isInteger(amount)||amount<0)return alert('Stock invalide.');const reason=(await dbPrompt('Motif (inventaire, réception, casse...) :','Inventaire'))?.trim();if(!reason)return alert('Un motif est obligatoire.');db.stockMovements.push({id:id(),date:iso(),productId:p.id,product:p.name,previous:p.stock,newStock:amount,reason});v3Log('Stock ajusté',p.name+' : '+p.stock+' → '+amount+' ('+reason+')');p.stock=amount;save()}
async function v3RefundSale(sid){const s=db.sales.find(s=>s.id===sid);if(!s||s.cancelled)return;if(s.onlineOrder)return alert('Les remboursements des commandes en ligne ne sont pas encore pris en charge.');if(!await dbConfirm('Annuler cette vente ? Le stock sera restitué et les encaissements enregistrés seront contrepassés par des sorties de caisse. Cette action est tracée.'))return;const reason=await dbPrompt('Motif obligatoire de l’annulation :');if(!reason?.trim())return;for(const l of s.lines||[]){const p=db.products.find(p=>p.id===l.productId);if(p&&l.type==='Produit'){const old=p.stock;p.stock+=l.qty;db.stockMovements.push({id:id(),date:iso(),productId:p.id,product:p.name,previous:old,newStock:p.stock,reason:'Annulation '+s.number})}}for(const p of s.payments||[])db.cashAdjustments.push({id:id(),date:iso(),type:'Sortie',method:p.method||'Espèces',label:'Remboursement suite à annulation '+s.number,amount:p.amount});s.cancelled=true;s.cancelReason=reason.trim();s.cancelledAt=new Date().toISOString();v3Log('Vente annulée',s.number+' : '+reason);save()}
function v3RenderClose(){const date=document.getElementById('closeDate').value||iso(),rows=v3CashRows().filter(r=>r.date===date),incoming=rows.filter(r=>r.type==='Entrée').reduce((a,r)=>a+r.amount,0),out=rows.filter(r=>r.type==='Sortie').reduce((a,r)=>a+r.amount,0),balance=v3Balance(v3CashRows().filter(r=>r.date<=date)),last=db.closures.find(x=>x.date===date);document.getElementById('closeStats').innerHTML=statHtml('Entrées',money(incoming),'Journée sélectionnée')+statHtml('Sorties',money(out),'Journée sélectionnée')+statHtml('Flux net',money(incoming-out),'Entrées moins sorties')+statHtml('Solde cumulé',money(balance),'Selon les opérations déclarées');document.getElementById('closeRows').innerHTML=rows.map(r=>`<tr><td>${esc(r.type)}</td><td>${esc(r.label)}</td><td>${esc(r.method)}</td><td>${money(r.amount)}</td></tr>`).join('')||empty(4);document.getElementById('closeStatus').textContent=last?'Clôture enregistrée : '+new Date(last.createdAt).toLocaleString('fr-FR')+' · écart '+money(last.difference):'Aucune clôture enregistrée pour cette journée.';document.getElementById('closeRecorded').value=last?.counted??''}
async function v3SaveClose(){const date=document.getElementById('closeDate').value||iso();if(db.closures.some(x=>x.date===date))return alert('Une clôture existe déjà pour cette date : elle est conservée dans l’historique.');const counted=Number(document.getElementById('closeRecorded').value),expected=v3Balance(v3CashRows().filter(r=>r.date<=date));if(!Number.isInteger(counted)||counted<0)return alert('Montant compté invalide.');const note=(await dbPrompt('Observation facultative :',''))||'';db.closures.push({id:id(),date,counted,expected,difference:counted-expected,note,createdAt:new Date().toISOString()});v3Log('Clôture caisse',date+' écart '+money(counted-expected));save();try{await queue}catch{return}alert('Clôture enregistrée. Écart : '+money(counted-expected))}
function v3PrintClient(cid){const c=db.clients.find(c=>c.id===cid);if(!c)return;const sales=db.sales.filter(s=>!s.cancelled&&s.clientId===cid),total=sales.reduce((a,s)=>a+s.total,0),received=sales.reduce((a,s)=>a+paid(s),0);document.getElementById('printZone').innerHTML=`<article class="bilan-paper">${v3PrintHeader('RELEVÉ DE COMPTE CLIENT')}<h2>${esc(c.name)}</h2><p>${esc(c.phone||'')} · ${esc(c.address||'')}</p><table class="report-pdf-summary"><thead><tr><th>Facture</th><th>Date</th><th>Total</th><th>Payé</th><th>Reste</th></tr></thead><tbody>${sales.map(s=>`<tr><td>${esc(s.number)}</td><td>${esc(s.date)}</td><td>${money(s.total)}</td><td>${money(paid(s))}</td><td>${money(due(s))}</td></tr>`).join('')||empty(5)}<tr class="totalrow"><td colspan="2">TOTAL</td><td>${money(total)}</td><td>${money(received)}</td><td>${money(total-received)}</td></tr></tbody></table><p class="report-pdf-notes">Relevé de gestion local basé sur les transactions enregistrées.</p></article>`;window.print()}
function v3PrintHeader(title){const co=db.company;return `<div class="report-pdf-head"><div class="report-pdf-logo">${co.logo?`<img src="${esc(co.logo)}" style="max-height:65px;max-width:90px">`:'GGP'}</div><div class="report-pdf-company"><strong>${esc(co.name)}</strong><div>${esc(co.address||'')} · ${esc(co.phone||'')}</div><div>${esc(co.email||'')}</div>${companyIdentityHTML(co)}<h2>${esc(title)}</h2><div>Édité le ${new Date().toLocaleString('fr-FR')}</div></div></div>`}
function v3PeriodCompare(){const d=reportData(),start=d.from==='0000-01-01'?null:d.from,end=d.to==='9999-12-31'?null:d.to;if(!start||!end)return '<p class="hint">Sélectionnez une date de début et de fin pour comparer les périodes.</p>';const width=v3DaysBefore(start,end)+1;if(width<1)return '<p>Dates invalides</p>';const prevEnd=new Date(v3Date(start));prevEnd.setDate(prevEnd.getDate()-1);const prevStart=new Date(prevEnd);prevStart.setDate(prevStart.getDate()-(width-1));const fmt=d=>d.toLocaleDateString('en-CA');const olds=db.sales.filter(s=>s.date>=fmt(prevStart)&&s.date<=fmt(prevEnd)),oe=db.expenses.filter(e=>e.date>=fmt(prevStart)&&e.date<=fmt(prevEnd));const og=olds.reduce((a,s)=>a+s.total,0),oc=olds.reduce((a,s)=>a+(s.lines||[]).reduce((b,l)=>b+effectiveLineCost(s,l),0),0),ox=oe.reduce((a,x)=>a+x.amount,0);const metrics=[['Chiffre d’affaires',d.gross,og],['Marge brute estimée',d.margin,og-oc],['Dépenses',d.ex,ox],['Résultat indicatif',d.result,og-oc-ox]];return `<p class="hint">Comparaison avec la période précédente (${fmt(prevStart)} au ${fmt(prevEnd)})</p><div class="tablewrap"><table><thead><tr><th>Indicateur</th><th>Période sélectionnée</th><th>Période précédente</th><th>Évolution</th></tr></thead><tbody>${metrics.map(([k,v,p])=>`<tr><td>${esc(k)}</td><td>${money(v)}</td><td>${money(p)}</td><td>${p?((v-p)/Math.abs(p)*100).toFixed(1)+' %':'Non comparable'}</td></tr>`).join('')}</tbody></table></div>`}
function v3CashPrint(){const date=document.getElementById('closeDate').value||iso(),rows=v3CashRows().filter(r=>r.date===date),tot=v3Balance(rows);document.getElementById('printZone').innerHTML=`<article class="bilan-paper">${v3PrintHeader('RAPPORT DE CAISSE JOURNALIER')}<h3>${esc(date)}</h3><table class="report-pdf-summary"><thead><tr><th>Type</th><th>Référence</th><th>Mode</th><th>Montant</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.type)}</td><td>${esc(r.source)}</td><td>${esc(r.method)}</td><td>${money(r.amount)}</td></tr>`).join('')||empty(4)}<tr class="totalrow"><td colspan="3">Flux net</td><td>${money(tot)}</td></tr></tbody></table><div class="report-pdf-sign">LE RESPONSABLE<br><br>_______________________</div></article>`;window.print()}
function v3RenderAudit(){document.getElementById('auditRows').innerHTML=db.audit.slice().reverse().slice(0,100).map(a=>`<tr><td>${esc(new Date(a.date).toLocaleString('fr-FR'))}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('')||empty(3)}
function v3Alerts(){const today=iso(),debt=v3Outstanding().filter(s=>s.dueDate&&s.dueDate<today),low=activeProducts().filter(p=>p.type==='Produit'&&p.stock<=p.minStock);let list=[...low.slice(0,5).map(p=>`Stock faible : ${p.name} (${p.stock} restant)`),...debt.slice(0,5).map(s=>`Créance échue : ${s.number} — ${money(due(s))}`)];document.getElementById('v3Alerts').innerHTML=list.length?list.map(t=>`<div class="v3-alert">⚠ ${esc(t)}</div>`).join(''):'<span class="pill">Alertes stocks et créances : aucune critique</span>'}
function v3RenderAll(){v3Init();v3RenderCash();v3RenderDebts();v3RenderObligations();v3RenderStock();v3RenderClose();v3RenderAudit();v3Alerts();document.getElementById('v3Comparison').innerHTML=v3PeriodCompare();document.getElementById('v3FooterName').textContent=db.company.name}
const _v3OriginalRenderAll=renderAll;
renderAll=function(){v3Init();_v3OriginalRenderAll();v3RenderAll()};
// Suppression corrective d’une vente comptoir : validation complète avant mutation.
function restoreDeletedSale(data,sid,makeId,date){
 const sale=data.sales.find(s=>s.id===sid);if(!sale||sale.cancelled||sale.onlineOrder)throw Error('Cette vente ne peut pas être supprimée.');
 const counts=new Map();for(const l of sale.lines||[]){if(l.type!=='Produit')continue;if(!Number.isSafeInteger(l.qty)||l.qty<=0)throw Error('Quantité de vente invalide.');counts.set(l.productId,(counts.get(l.productId)||0)+l.qty)}
 const changes=[];for(const [pid,qty] of counts){const p=data.products.find(p=>p.id===pid);if(!p||p.type!=='Produit'||!Number.isSafeInteger(p.stock)||p.stock<0||!Number.isSafeInteger(p.stock+qty))throw Error('Stock impossible à rétablir : vérifiez les références des produits.');changes.push({p,qty})}
 data.stockMovements??=[];for(const {p,qty} of changes){const previous=p.stock;p.stock+=qty;data.stockMovements.push({id:makeId(),date,productId:p.id,product:p.name,previous,newStock:p.stock,reason:'Suppression '+sale.number})}
 data.sales=data.sales.filter(s=>s.id!==sid);return sale;
}
const selectedSales=new Set();let deletingSales=false;
function restoreDeletedSales(data,ids,makeId,date){const draft=JSON.parse(JSON.stringify(data));const removed=[...new Set(ids)].map(sid=>restoreDeletedSale(draft,sid,makeId,date));return {draft,removed};}
function updateSaleSelection(){const boxes=[...document.querySelectorAll('#salesTable .sale-select')],all=document.getElementById('selectAllSales'),button=document.getElementById('deleteSelectedSales');for(const box of boxes)box.checked=selectedSales.has(box.value);if(all){all.checked=boxes.length>0&&boxes.every(b=>b.checked);all.indeterminate=boxes.some(b=>b.checked)&&!all.checked;all.disabled=!boxes.length||deletingSales}if(button){button.disabled=!selectedSales.size||deletingSales;button.textContent='Supprimer la sélection ('+selectedSales.size+')'}}
async function deleteSales(ids){if(deletingSales||!ids.length)return;deletingSales=true;updateSaleSelection();try{if(!await dbConfirm('Supprimer définitivement '+ids.length+' vente(s) ? Les stocks et comptes seront rétablis. Aucun remboursement réel ne sera effectué. Confirmez uniquement pour une correction de saisie ou après restitution des sommes reçues.'))return;await queue;const {draft,removed}=restoreDeletedSales(db,ids,id,iso());draft.audit??=[];for(const sale of removed)draft.audit.push({id:id(),date:new Date().toISOString(),action:'Vente supprimée',detail:sale.number+' · '+money(sale.total)});draft.audit=draft.audit.slice(-5000);const r=await fetch('/api/boutique-pro/save',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf,'X-Mega-Boutique-Context':'seller'},body:JSON.stringify({version,data:draft})});if(!r.ok)throw Error((await r.json()).error);const saved=await r.json();version=saved.version;for(const change of saved.imageUpdates||[]){const item=draft.products.find(p=>p.id===change.id);if(item)item.publicImage=change.url;}db=draft;selectedSales.clear();renderAll();alert(removed.length+' vente(s) supprimée(s). Stocks et comptes recalculés.')}catch(e){alert(e.message)}finally{deletingSales=false;updateSaleSelection()}}
function deleteSale(sid){return deleteSales([sid])}
const _v3OriginalRenderSales=renderSales;
renderSales=function(){_v3OriginalRenderSales();const table=document.getElementById('salesTable'),head=table.closest('table').tHead.rows[0];if(!document.getElementById('selectAllSales')){const th=document.createElement('th');th.innerHTML='<input type="checkbox" id="selectAllSales" aria-label="Sélectionner toutes les ventes affichées">';head.prepend(th);th.querySelector('input').onchange=e=>{for(const box of table.querySelectorAll('.sale-select')){if(e.target.checked)selectedSales.add(box.value);else selectedSales.delete(box.value)}updateSaleSelection()}}const visible=new Set();for(const row of table.rows){const s=db.sales.find(x=>x.number===row.cells[0]?.textContent);if(!s){if(row.cells.length===1)row.cells[0].colSpan=9;continue}if(s.cancelled){row.style.opacity='.65';row.cells[6].innerHTML='<span class="pill bad">Annulée</span>';row.cells[7].innerHTML=`<button class="btn sm" onclick="showInvoice('${s.id}')">Document</button>`}else if(!s.onlineOrder){row.cells[7].insertAdjacentHTML('beforeend',` <button class="btn sm danger" onclick="deleteSale('${s.id}')">Supprimer</button>`)}const cell=row.insertCell(0);if(!s.cancelled&&!s.onlineOrder){visible.add(s.id);const box=document.createElement('input');box.type='checkbox';box.className='sale-select';box.value=s.id;box.setAttribute('aria-label','Sélectionner '+s.number);box.onchange=()=>{if(box.checked)selectedSales.add(s.id);else selectedSales.delete(s.id);updateSaleSelection()};cell.append(box)}}for(const sid of selectedSales)if(!visible.has(sid))selectedSales.delete(sid);updateSaleSelection()};
const _v3OriginalRenderClients=renderClients;
renderClients=function(){_v3OriginalRenderClients();for(const c of db.clients){const row=[...document.querySelectorAll('#clientsTable tr')].find(x=>x.cells[0]?.textContent===c.code);if(row)row.cells[6].insertAdjacentHTML('beforeend',` <button class="btn sm" onclick="v3PrintClient('${c.id}')">Relevé PDF</button>`)}};
const _v3OriginalReportNarrative=reportNarrative;
reportNarrative=function(d){let msg=_v3OriginalReportNarrative(d);if(d.gross>0){const rate=d.margin/d.gross*100;msg+=' Le taux de marge brute estimée est de '+rate.toFixed(1).replace('.',',')+' %. ';if(d.result<0)msg+='Le résultat indicatif est négatif : examiner les charges et les prix de vente. ';else if(d.ex>d.margin*.8)msg+='Les dépenses absorbent une part importante de la marge : surveiller les charges d’exploitation. ';if(d.allOutstanding>d.gross*.3)msg+='Les créances sont significatives par rapport au chiffre d’affaires de cette période : renforcer le recouvrement. '}return msg};
const _v3OriginalReportIndicators=reportIndicators;
reportIndicators=function(d){const obligations=db.obligations.filter(o=>(!o.start||o.start.slice(0,7)<=d.to.slice(0,7))&&(!o.end||o.end.slice(0,7)>=d.from.slice(0,7)));return [..._v3OriginalReportIndicators(d),['Nombre de produits sous seuil',String(activeProducts().filter(p=>p.type==='Produit'&&p.stock<=p.minStock).length)],['Obligations mensuelles actives (information)',money(obligations.reduce((a,o)=>a+o.amount,0))],['Solde de trésorerie cumulé estimé',money(v3Balance(v3CashRows()))]]};
const _v3OldPrintReport=printReport;
printReport=function(){const originalPrint=window.print;window.print=()=>{};try{_v3OldPrintReport()}finally{window.print=originalPrint}const el=document.querySelector('#printZone .report-pdf-logo');if(el&&db.company.logo)el.innerHTML=`<img src="${esc(db.company.logo)}" style="width:70px;max-height:70px;object-fit:contain">`;const sign=document.querySelector('#printZone .report-pdf-sign div');if(sign&&db.company.manager)sign.textContent=db.company.manager+' — Signature et cachet';window.print()};
const _v3OldPrintInvoice=invoiceHTML;
invoiceHTML=function(s){let html=_v3OldPrintInvoice(s);if(db.company.logo)html=html.replace('<h2>'+esc(db.company.name)+'</h2>',`<img src="${esc(db.company.logo)}" style="max-width:90px;max-height:65px;display:block"><h2>${esc(db.company.name)}</h2>`);if(s.cancelled)html=html.replace('<h2>FACTURE</h2>','<h2>FACTURE ANNULÉE</h2>');return html};
document.getElementById('cashAdjustmentForm').onsubmit=e=>{e.preventDefault();const f=e.target,amount=Number(f.elements.amount.value);if(!Number.isInteger(amount)||amount<1)return alert('Montant invalide.');db.cashAdjustments.push({id:id(),date:f.elements.date.value,type:f.elements.type.value,method:f.elements.method.value,label:f.elements.label.value.trim(),amount});v3Log('Mouvement de caisse',f.elements.type.value+' '+money(amount));save();f.reset();closeDialog('cashAdjustmentDialog')};


document.getElementById('companyLogo').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>250000)return alert('Logo PNG/JPEG/WebP de moins de 250 Ko requis.');const r=new FileReader;r.onload=()=>{db.company.logo=String(r.result);save()};r.readAsDataURL(f)});
document.getElementById('companyLogoRemove').onclick=()=>{db.company.logo='';save()};
document.getElementById('cashFrom').addEventListener('change',v3RenderCash);
document.getElementById('cashTo').addEventListener('change',v3RenderCash);
document.getElementById('debtSearch').addEventListener('input',v3RenderDebts);
document.getElementById('obMonth').value=iso().slice(0,7);document.getElementById('obMonth').addEventListener('change',v3RenderObligations);
document.getElementById('closeDate').value=iso();document.getElementById('closeDate').addEventListener('change',v3RenderClose);
const _v3OriginalImportBackup=importBackup;
importBackup=async function(event){await _v3OriginalImportBackup(event);v3Init();renderAll()};


/* MEGA BOUTIQUE V3.5 — Obligations basées sur les bénéfices */
function v35MonthActive(o,month){return (!o.start||o.start.slice(0,7)<=month)&&(!o.end||o.end.slice(0,7)>=month)}
function v35Paid(o,month){return (o.payments||[]).filter(p=>p.month===month).reduce((a,p)=>a+num(p.amount),0)}
function v35MonthlyData(month){
 const sales=db.sales.filter(s=>!s.cancelled&&s.date&&s.date.slice(0,7)===month);
 const category=new Map(),product=new Map();let gross=0,cost=0;
 for(const sale of sales){const pre=(sale.lines||[]).reduce((a,l)=>a+num(l.qty)*num(l.price),0);gross+=num(sale.total);
  for(const l of sale.lines||[]){const lineGross=num(l.qty)*num(l.price),allocation=pre>0?num(sale.discount)*lineGross/pre:0;
   const margin=lineGross-allocation-effectiveLineCost(sale,l),pid=String(l.productId||'');
   const cat=isDeliveryCharge(sale,l)?'Livraison / expédition':String(l.category||db.products.find(p=>p.id===pid)?.category||'Sans catégorie').trim()||'Sans catégorie';
   category.set(cat,(category.get(cat)||0)+margin);product.set(pid,(product.get(pid)||0)+margin);
   cost+=effectiveLineCost(sale,l);
  }
 }
 const nonObExpenses=db.expenses.filter(e=>e.date&&e.date.slice(0,7)===month&&!e.obligationId).reduce((a,e)=>a+num(e.amount),0);
 return {month,sales,gross,cost,margin:gross-cost,nonObExpenses,category,product,general:gross-cost-nonObExpenses};
}
function v35ObCalc(o,month,md=v35MonthlyData(month)){
 const type=o.basis||'fixed';let ref=0;
 if(type==='general')ref=md.general;
 else if(type==='category')ref=md.category.get(o.targetCategory||'')||0;
 else if(type==='product')ref=md.product.get(o.targetProduct||'')||0;
 const base=Math.max(0,ref);const rate=Math.max(0,Math.min(100,Number(o.rate)||0));
 const calculated=type==='fixed'?Math.max(0,num(o.amount)):Math.max(0,Math.round(base*rate/100));
 const paid=v35Paid(o,month);
 // Les règlements validés ne peuvent devenir une créance négative si les marges évoluent plus tard.
 const amount=Math.max(calculated,paid);
 return {type,ref,base,rate,calculated,amount,paid,rest:Math.max(0,amount-paid),overpaid:paid>calculated};
}
function v35BasisName(o){const type=o.basis||'fixed';if(type==='general')return 'Bénéfices généraux';if(type==='category')return 'Catégorie : '+(o.targetCategory||'Non définie');if(type==='product'){const p=db.products.find(x=>x.id===o.targetProduct);return 'Produit/service : '+(p?.name||o.targetName||'Produit archivé')}return 'Forfait fixe · '+(o.category||'Autres')}
function v35ToggleBasis(){const form=document.getElementById('obligationForm'),type=form.elements.basis.value;
 document.getElementById('obCategoryField').hidden=type!=='category';document.getElementById('obProductField').hidden=type!=='product';
 form.elements.rate.required=true;
 form.elements.targetCategory.required=type==='category';form.elements.targetProduct.required=type==='product';v35Preview()}
function v35FillTargets(){const form=document.getElementById('obligationForm');const cats=[...new Set(db.products.map(p=>String(p.category||'Sans catégorie').trim()||'Sans catégorie'))].sort((a,b)=>a.localeCompare(b,'fr'));
 const oldCat=form.elements.targetCategory.value,oldP=form.elements.targetProduct.value;
 form.elements.targetCategory.innerHTML='<option value="">Sélectionner une catégorie</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
 form.elements.targetProduct.innerHTML='<option value="">Sélectionner un produit/service</option>'+db.products.slice().sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.category||'Sans catégorie')}) — ${esc(p.type)}</option>`).join('');
 if(cats.includes(oldCat))form.elements.targetCategory.value=oldCat;
 if(db.products.some(p=>p.id===oldP))form.elements.targetProduct.value=oldP;
}
function obPeriod(start,months){const [y,m]=start.split('-').map(Number);const end=new Date(Date.UTC(y,m-1+months,0));return {start:start+'-01',end:end.toISOString().slice(0,10)};}
function obDuration(f){const custom=f.elements.duration.value==='custom';document.getElementById('obCustomDuration').hidden=!custom;f.elements.customMonths.required=custom;f.elements.customMonths.disabled=!custom;const n=Number(custom?f.elements.customMonths.value:f.elements.duration.value);const valid=Number.isInteger(n)&&n>=1&&n<=120;const period=valid?obPeriod(obEditing?.start?.slice(0,7)||iso().slice(0,7),n):null;document.getElementById('obPeriod').textContent=period?'Période active : '+period.start+' au '+period.end:'Saisissez une durée de 1 à 120 mois.';return period;}
function v35Preview(){const f=document.getElementById('obligationForm'),type=f.elements.basis.value,month=document.getElementById('obMonth').value||iso().slice(0,7),preview=document.getElementById('obFormulaPreview');
 obDuration(f);
 const o={basis:type,rate:f.elements.rate.value,targetCategory:f.elements.targetCategory.value,targetProduct:f.elements.targetProduct.value},c=v35ObCalc(o,month);
 const basis=type==='general'?'bénéfice général avant obligations':type==='category'?'marge de la catégorie sélectionnée':'marge du produit ou service sélectionné';
 preview.textContent=`Simulation pour ${month} : ${basis} ${money(c.ref)} ; base retenue ${money(c.base)} × ${c.rate.toLocaleString('fr-FR')} % = ${money(c.calculated)}. Les bénéfices négatifs ont une base de 0.`;
}
let obEditing=null;
const _v35OpenObDialog=openDialog;
openDialog=function(name){if(name==='obligationDialog'){obEditing=null;const f=document.getElementById('obligationForm');f.reset();document.querySelector('#obligationDialog h3').textContent='Nouvelle obligation mensuelle';f.querySelector('.dialog-foot .primary').textContent='Créer';v35FillTargets();v35ToggleBasis()}return _v35OpenObDialog(name)};
for(const eventName of ['input','change'])document.getElementById('obligationForm').addEventListener(eventName,()=>v35Preview());
document.getElementById('obligationForm').onsubmit=e=>{
 e.preventDefault();const f=e.target,type=f.elements.basis.value,rate=Number(f.elements.rate.value),period=obDuration(f);
 if(!f.elements.label.value.trim())return alert('Saisissez un libellé pour cette obligation.');
 if(!['general','category','product'].includes(type)||!period)return alert('Base ou durée invalide.');
 if((!Number.isFinite(rate)||rate<=0||rate>100||Math.abs(Math.round(rate*100)-rate*100)>1e-8))return alert('Saisissez un pourcentage strictement supérieur à 0 et inférieur ou égal à 100 (2 décimales maximum).');
 if(type==='category'&&!f.elements.targetCategory.value)return alert('Choisissez la catégorie concernée.');
 if(type==='product'&&!db.products.some(p=>p.id===f.elements.targetProduct.value))return alert('Choisissez un produit ou service existant.');
 const product=db.products.find(p=>p.id===f.elements.targetProduct.value);
 const o={id:obEditing?.id||id(),label:f.elements.label.value.trim(),category:f.elements.category.value,basis:type,amount:0,rate,
  targetCategory:type==='category'?f.elements.targetCategory.value:'',targetProduct:type==='product'?f.elements.targetProduct.value:'',targetName:type==='product'?product.name:'',
  ...period,payments:obEditing?.payments||[]};
 if(obEditing){if(o.payments.some(p=>!v35MonthActive(o,p.month)))return alert('La durée doit couvrir tous les règlements existants.');db.obligations=db.obligations.map(x=>x.id===o.id?o:x);v3Log('Obligation modifiée',o.label);}else{db.obligations.push(o);v3Log('Obligation créée',o.label+' — '+v35BasisName(o));}obEditing=null;save();closeDialog('obligationDialog');f.reset();v35ToggleBasis();
};
v3RenderObligations=function(){const month=document.getElementById('obMonth').value||iso().slice(0,7),md=v35MonthlyData(month);let total=0,paid=0;
 const rows=db.obligations.filter(o=>v35MonthActive(o,month)).map(o=>{const c=v35ObCalc(o,month,md);total+=c.amount;paid+=c.paid;
 return `<tr><td><strong>${esc(o.label)}</strong><div class="hint">${esc(o.category||'')}</div></td><td>${esc(v35BasisName(o))}</td><td>${c.type==='fixed'?'—':money(c.ref)}</td><td>${c.type==='fixed'?money(c.amount):esc(c.rate.toLocaleString('fr-FR'))+' %'}</td><td>${money(c.amount)}${c.overpaid?'<div class="hint">Déjà réglé supérieur au recalcul</div>':''}</td><td>${money(c.paid)}</td><td>${money(c.rest)}</td><td>${esc(o.start?.slice(0,7)||'—')} → ${esc(o.end?.slice(0,7)||'Sans fin définie')}</td><td><button class="btn sm primary" onclick="v3PayObligation('${o.id}')" ${c.rest===0?'disabled':''}>Régler</button> <button class="btn sm danger" onclick="v3RemoveObligation('${o.id}')">Supprimer</button> <button class="btn sm" onclick="v3EditObligation('${o.id}')">Modifier</button></td></tr>`
 });document.getElementById('obRows').innerHTML=rows.join('')||empty(9,'Aucune obligation active pour ce mois');
 document.getElementById('obStats').innerHTML=statHtml('Bénéfice général avant obligations',money(md.general),'Marge brute − dépenses hors obligations')+statHtml('Obligations calculées',money(total),'Calcul selon la base définie')+statHtml('Obligations réglées',money(paid),'Règlements du mois')+statHtml('Reste à régler',money(Math.max(0,total-paid)),'Montant non soldé')+statHtml('Résultat estimé après obligations',money(md.general-total),'Pour le mois sélectionné');
};
v3PayObligation=async function(key){const o=db.obligations.find(x=>x.id===key),month=document.getElementById('obMonth').value||iso().slice(0,7);if(!o||!v35MonthActive(o,month))return;
 const c=v35ObCalc(o,month);if(!c.rest)return alert('Cette obligation est déjà soldée.');
 const str=await dbPrompt('Montant réglé pour '+o.label+' (reste '+money(c.rest)+') :',String(c.rest));if(str===null)return;
 const amount=Number(str);if(!Number.isSafeInteger(amount)||amount<1||amount>c.rest)return alert('Montant invalide ou supérieur à l’obligation restant due.');
 const method=await dbPrompt('Mode de paiement :','Espèces');if(method===null)return;
 const dat=await dbPrompt('Date du règlement (AAAA-MM-JJ) :',iso());if(dat===null)return;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dat)||Number.isNaN(new Date(dat+'T12:00:00').getTime())||new Date(dat+'T12:00:00').toISOString().slice(0,10)!==dat)return alert('Date invalide.');
 o.payments??=[];o.payments.push({id:id(),date:dat,month,amount,method:method.trim()||'Espèces'});
 // L'écriture de dépense est conservée pour la trésorerie, mais exclue de l'assiette de bénéfice et du résultat (évite le double comptage).
 db.expenses.push({id:id(),code:next('expense','DEP-'),date:dat,label:'Règlement obligation '+o.label+' ('+month+')',category:o.category,amount,method:method.trim()||'Espèces',obligationId:o.id,obligationMonth:month});
 v3Log('Obligation réglée',o.label+' '+month+' '+money(amount));save();
};
// Garder les obligations historiques visibles lorsque l'utilisateur les archive au cours d'un mois ; arrêt au mois précédent.
v3RemoveObligation=async function(key){const o=db.obligations.find(x=>x.id===key);if(!o||!await dbConfirm('Supprimer définitivement cette obligation et annuler ses écritures de règlement dans le logiciel ? Cette action ne rembourse pas les paiements réels.'))return;
 db.expenses=db.expenses.filter(e=>e.obligationId!==key);db.obligations=db.obligations.filter(x=>x.id!==key);v3Log('Obligation supprimée',o.label);save();};
function v3EditObligation(key){const o=db.obligations.find(x=>x.id===key);if(!o)return;const f=document.getElementById('obligationForm');f.reset();obEditing=o;v35FillTargets();for(const k of ['label','category','targetCategory','targetProduct'])f.elements[k].value=o[k]||'';f.elements.basis.value=['general','category','product'].includes(o.basis)?o.basis:'general';f.elements.rate.value=o.rate||'';const [y,m]=(o.start||iso()).split('-').map(Number),[ey,em]=(o.end||o.start||iso()).split('-').map(Number);const n=Math.max(1,Math.min(120,(ey-y)*12+em-m+1));f.elements.duration.value=[1,3,6,12].includes(n)?String(n):'custom';f.elements.customMonths.value=n;document.querySelector('#obligationDialog h3').textContent='Modifier l’obligation';f.querySelector('.dialog-foot .primary').textContent='Enregistrer';v35ToggleBasis();_v35OpenObDialog('obligationDialog');}
function v35RangeMonths(from,to){const start=from==='0000-01-01'?(db.sales.map(s=>s.date).concat(db.expenses.map(e=>e.date),db.obligations.map(o=>o.start||iso())).filter(Boolean).sort()[0]||iso()).slice(0,7):from.slice(0,7);
 const end=to==='9999-12-31'?iso().slice(0,7):to.slice(0,7);if(!/^\d{4}-\d{2}$/.test(start)||!/^\d{4}-\d{2}$/.test(end)||start>end)return [];
 const arr=[];let [y,m]=start.split('-').map(Number),[ye,me]=end.split('-').map(Number);for(let i=0;i<240&&y*12+m<=ye*12+me;i++){arr.push(y+'-'+String(m).padStart(2,'0'));m++;if(m===13){y++;m=1}}return arr;
}
function v35RangeObligations(from,to){const result=[];for(const month of v35RangeMonths(from,to)){const md=v35MonthlyData(month);for(const o of db.obligations){if(!v35MonthActive(o,month))continue;result.push({o,month,...v35ObCalc(o,month,md)})}}return result}
const _v35OldReportData=reportData;
reportData=function(){const d=_v35OldReportData(),list=v35RangeObligations(d.from,d.to);
 const trackedPayments=d.expenses.filter(e=>e.obligationId).reduce((a,e)=>a+num(e.amount),0);
 const operatingExpenses=d.ex-trackedPayments,obligationCharges=list.reduce((a,r)=>a+r.amount,0);
 const out={...d,ex:operatingExpenses,obligations:list,obligationCharges,obligationPaid:list.reduce((a,r)=>a+r.paid,0),operatingExpenses,result:d.margin-operatingExpenses-obligationCharges};
 // Les sorties de caisse ont bien eu lieu : elles restent dans db.expenses et dans le journal de trésorerie.
 const expenseGroups=new Map();for(const e of d.expenses.filter(e=>!e.obligationId)){const g=expenseGroups.get(e.category)||{name:e.category,count:0,total:0};g.count++;g.total+=num(e.amount);expenseGroups.set(e.category,g)}out.expenseGroups=[...expenseGroups.values()].sort((a,b)=>b.total-a.total);return out;
};
const _v35PreviousIndicators=reportIndicators;
reportIndicators=function(d){return _v35PreviousIndicators(d).filter(([k])=>!k.startsWith('Résultat de gestion estimé après dépenses')&&!k.startsWith('Obligations mensuelles actives (information)'))
 .concat([['Dépenses d’exploitation hors obligations',money(d.operatingExpenses)],['Obligations mensuelles calculées',money(d.obligationCharges)],['Obligations déjà réglées (information)',money(d.obligationPaid)],['Obligations restant à régler',money(Math.max(0,d.obligationCharges-d.obligationPaid))],['Résultat estimé après obligations',money(d.result)]]);
};
const _v35RenderReports=renderReports;
renderReports=function(){_v35RenderReports();const d=reportData();
 document.getElementById('reportStats').innerHTML=statHtml('Chiffre d’affaires',money(d.gross),d.sales.length+' vente(s)')+statHtml('Marge brute estimée',money(d.margin),'CA − coûts directs')+statHtml('Dépenses hors obligations',money(d.operatingExpenses),'Dépenses d’exploitation')+statHtml('Obligations calculées',money(d.obligationCharges),'Tous types, mois de la période')+statHtml('Résultat après obligations',money(d.result),'Marge − dépenses − obligations')+statHtml('Reste obligations',money(Math.max(0,d.obligationCharges-d.obligationPaid)),'Non réglé');
 document.getElementById('reportObligationsRows').innerHTML=d.obligations.map(r=>`<tr><td>${esc(r.month)}</td><td>${esc(r.o.label)}<div class="hint">${esc(v35BasisName(r.o))}</div></td><td>${r.type==='fixed'?'—':money(r.ref)}</td><td>${r.type==='fixed'?money(r.amount):esc(r.rate.toLocaleString('fr-FR'))+' %'}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td><td>${money(r.rest)}</td></tr>`).join('')||empty(7,'Aucune obligation sur la période');
};
const _v35Narrative=reportNarrative;
reportNarrative=function(d){return _v35Narrative(d)+' Les obligations calculées pour les mois de la période représentent '+money(d.obligationCharges)+', dont '+money(d.obligationPaid)+' réglés. Le résultat indicatif APRÈS obligations est de '+money(d.result)+'. Les paiements d’obligations sont exclus des dépenses d’exploitation dans ce calcul afin d’éviter de les soustraire deux fois.'};
const _v35PrintReport=printReport;
printReport=function(){const orig=window.print;window.print=()=>{};try{_v35PrintReport()}finally{window.print=orig}
 const d=reportData(),table=d.obligations.map(r=>`<tr><td>${esc(r.month)}</td><td>${esc(r.o.label)} — ${esc(v35BasisName(r.o))}</td><td>${r.type==='fixed'?'—':money(r.ref)}</td><td>${r.type==='fixed'?money(r.amount):esc(r.rate.toLocaleString('fr-FR'))+' %'}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td><td>${money(r.rest)}</td></tr>`).join('');
 const html=`<div class="report-pdf-section"><h3>OBLIGATIONS MENSUELLES ET RÉSULTAT APRÈS OBLIGATIONS</h3><table class="report-pdf-summary"><thead><tr><th>Mois</th><th>Obligation / assiette</th><th>Bénéfice de référence</th><th>Taux / ancien forfait</th><th>Calculé</th><th>Réglé</th><th>Reste</th></tr></thead><tbody>${table||empty(7)}</tbody></table><p><b>Obligations calculées : ${money(d.obligationCharges)} · Réglées : ${money(d.obligationPaid)} · Résultat estimé après obligations : ${money(d.result)}</b></p></div>`;
 const sign=document.querySelector('#printZone .report-pdf-sign');if(sign)sign.insertAdjacentHTML('beforebegin',html);
 window.print();
};
const _v35OldAlerts=v3Alerts;
v3Alerts=function(){_v35OldAlerts();const m=iso().slice(0,7);let list=db.obligations.filter(o=>v35MonthActive(o,m)).map(o=>({o,c:v35ObCalc(o,m)})).filter(x=>x.c.rest>0).slice(0,3);
 const area=document.getElementById('v3Alerts');if(list.length)area.insertAdjacentHTML('beforeend',list.map(x=>`<div class="v3-alert">⚠ Obligation à régler : ${esc(x.o.label)} — ${money(x.c.rest)}</div>`).join(''));
};
// Interdire les dépôts de sauvegardes incohérents sur la nouvelle structure : les anciennes obligations sans champ basis restent des forfaits.

/* QRCode generator © 2009 Kazuhiko Arase, licence MIT; intégré pour fonctionnement hors ligne. */
const ProductLabelQR=(function(){const modules={'QRMode':function(require,module,exports){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},'QRErrorCorrectLevel':function(require,module,exports){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},'QRMaskPattern':function(require,module,exports){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},'QRMath':function(require,module,exports){
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},'QRBitBuffer':function(require,module,exports){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

},'QR8bitByte':function(require,module,exports){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},'QRPolynomial':function(require,module,exports){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},'QRRSBlock':function(require,module,exports){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},'QRUtil':function(require,module,exports){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

},'index':function(require,module,exports){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

}};const cache={};function require(name){const k=name.replace(/^\.\//,'');if(!cache[k]){const module={exports:{}};cache[k]=module;modules[k](require,module,module.exports)}return cache[k].exports}return require('index')})();

// Sélection persistante pendant cette session de page ; les impressions ne modifient aucune vente ni stock.
const selectedProductLabels=new Set(),labelQuantities=new Map();
const labelLayouts={2:[1,2],4:[2,2],6:[2,3],8:[2,4],9:[3,3],10:[2,5],12:[3,4],15:[3,5],16:[4,4],20:[4,5],24:[4,6],30:[5,6]};
function labelPrice(p){return num(p.price)+(p.type==='Service'?num(p.serviceFee):0)}
function labelPayload(p){const link=location.origin+'/'+(p.type==='Service'?'service':'produit')+'/'+encodeURIComponent(cloudShopId+'-'+p.id);return link}
function productLabelSvg(p){try{const payload=new TextEncoder().encode(labelPayload(p));const qr=new ProductLabelQR(0,1);qr.addData(Array.from(payload,b=>String.fromCharCode(b)).join(''));qr.make();const n=qr.getModuleCount(),m=4;let parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(n+2*m)+' '+(n+2*m)+'" shape-rendering="crispEdges" role="img" aria-label="Code QR produit"><rect width="100%" height="100%" fill="white"/>','<path fill="black" d="'];for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))parts.push('M'+(c+m)+' '+(r+m)+'h1v1h-1z');return parts.join('')+'"/></svg>'}catch(e){return '<span class="hint">QR indisponible</span>'}}
function productLabelHTML(p){return '<div class="product-label"><div class="label-name">'+esc(p.name)+'</div><div class="label-qr">'+productLabelSvg(p)+'</div><div class="label-price">'+money(labelPrice(p))+'</div><div class="label-ref">'+esc(p.code||p.id)+'</div></div>'}
function selectedLabelProducts(){return activeProducts().filter(p=>selectedProductLabels.has(p.id))}
function toggleProductLabel(pid,checked){if(checked)selectedProductLabels.add(pid);else selectedProductLabels.delete(pid);renderProductLabels()}
function labelQuantity(pid,value){const n=Math.max(1,Math.min(500,Math.trunc(Number(value)||1)));labelQuantities.set(pid,n);renderLabelPreview();return n}
function toggleAllProductLabels(checked){const q=(document.getElementById('labelsSearch')?.value||'').trim().toLowerCase();activeProducts().filter(p=>[p.name,p.code,p.category,p.type].join(' ').toLowerCase().includes(q)).forEach(p=>checked?selectedProductLabels.add(p.id):selectedProductLabels.delete(p.id));renderProductLabels()}
function labelPlan(){const per=Number(document.getElementById('labelsPerPage').value)||20;const [cols,rows]=labelLayouts[per]||labelLayouts[20];const products=selectedLabelProducts(),total=products.reduce((n,p)=>n+(labelQuantities.get(p.id)||1),0);return {per,cols,rows,products,total,pages:Math.ceil(total/per)}}
function labelSheets(plan,print=false){const {per,cols,rows,products,total,pages}=plan;if(total>500)return '';const cards=products.flatMap(p=>Array(labelQuantities.get(p.id)||1).fill(productLabelHTML(p)));return Array.from({length:pages},(_,i)=>'<section class="'+(print?'label-a4':'label-preview-sheet')+'" style="--label-cols:'+cols+';--label-rows:'+rows+';--label-height:'+(273/rows)+'mm;--qr-size:'+Math.min(36,Math.floor(182/cols)-6,Math.floor(273/rows)-19)+'mm">'+(print?'':'<div class="label-sheet-meta">Page '+(i+1)+' / '+pages+'</div>')+'<div class="label-grid">'+cards.slice(i*per,(i+1)*per).join('')+'</div></section>').join('')}
function renderLabelPreview(){const plan=labelPlan();document.getElementById('labelsPagesNote').textContent=plan.total+' étiquette(s) · '+plan.pages+' page(s) A4 · '+plan.per+' par page';document.getElementById('labelsPreview').innerHTML=plan.total>500?'<p class="hint">Maximum 500 étiquettes par lot. Réduisez les quantités.</p>':plan.total?labelSheets(plan):'<p class="hint">Cochez des articles pour afficher l’aperçu.</p>'}
function renderProductLabels(){const chooser=document.getElementById('labelsChooser');if(!chooser)return;const ids=new Set(activeProducts().map(p=>p.id));for(const pid of selectedProductLabels)if(!ids.has(pid))selectedProductLabels.delete(pid);const q=document.getElementById('labelsSearch').value.trim().toLowerCase();const candidates=activeProducts().filter(p=>[p.name,p.code,p.category,p.type].join(' ').toLowerCase().includes(q));chooser.innerHTML=candidates.map(p=>'<div class="label-choice"><input aria-label="Sélectionner '+esc(p.name)+'" type="checkbox" '+(selectedProductLabels.has(p.id)?'checked':'')+' data-label-id="'+esc(p.id)+'"><span style="min-width:0;flex:1"><strong>'+esc(p.name)+'</strong><span class="hint">'+esc(p.code||p.id)+' · '+money(labelPrice(p))+(p.published?'':' · Non publié')+'</span></span><label class="label-quantity">Qté<input type="number" min="1" max="500" step="1" value="'+(labelQuantities.get(p.id)||1)+'" data-label-qty="'+esc(p.id)+'"></label></div>').join('')||'<p class="hint">Aucun article correspondant.</p>';chooser.querySelectorAll('[data-label-id]').forEach(el=>el.onchange=()=>toggleProductLabel(el.dataset.labelId,el.checked));chooser.querySelectorAll('[data-label-qty]').forEach(el=>el.onchange=()=>{el.value=labelQuantity(el.dataset.labelQty,el.value)});document.getElementById('labelsCount').textContent=selectedProductLabels.size+' article(s) sélectionné(s)';document.getElementById('labelsSelectAll').checked=candidates.length>0&&candidates.every(p=>selectedProductLabels.has(p.id));document.getElementById('labelsSelectAll').indeterminate=candidates.some(p=>selectedProductLabels.has(p.id))&&!candidates.every(p=>selectedProductLabels.has(p.id));renderLabelPreview()}
function printProductLabels(){const plan=labelPlan();if(!plan.total||plan.total>500)return alert('Sélectionnez entre 1 et 500 étiquettes par lot.');document.getElementById('printZone').innerHTML='<div class="label-print">'+labelSheets(plan,true)+'</div>';window.print()}

async function cloudPost(route,body){const r=await fetch('/api/boutique-pro/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf,'X-Mega-Boutique-Context':'seller'},body:JSON.stringify(body)});const x=await r.json();if(!r.ok)throw Error(x.error);return x;}

const dsForm=document.getElementById('deliverySettingsForm');
const dsSlots=(id,values,label)=>{document.getElementById(id).innerHTML=Array.from({length:15},(_,i)=>`<div class="field"><label>${label} ${i+1}</label><input value="${esc(values[i]||'')}" maxlength="150"></div>`).join('')};
function dsMethod(name='',fee=''){const box=document.getElementById('deliveryMethods');if(box.children.length>=15)return;const row=document.createElement('div');row.className='formgrid';row.style.marginBottom='8px';row.innerHTML=`<div class="field"><label>Moyen</label><input class="dsName" value="${esc(name)}" required></div><div class="field"><label>Tarif (F CFA)</label><input class="dsFee" type="number" min="0" step="1" value="${esc(fee)}" required><button type="button" class="btn sm">Retirer</button></div>`;row.querySelector('button').onclick=()=>row.remove();box.append(row)}
document.getElementById('addDeliveryMethod').onclick=()=>dsMethod();
document.getElementById('deliverySettingsButton').onclick=async()=>{try{const r=await fetch('/api/boutique-pro/shop/delivery'),c=await r.json();if(!r.ok)throw Error(c.error);dsForm.elements.city.value=c.city;dsForm.elements.whatsapp.value=c.whatsapp||'';dsForm.elements.wave.value=c.wave;dsForm.elements.usdt.value=c.usdt;dsSlots('deliveryDistricts',c.districts,'Quartier');dsSlots('deliveryCities',c.cities,'Ville');document.getElementById('deliveryMethods').replaceChildren();c.methods.forEach(m=>dsMethod(m.name,m.fee));document.getElementById('deliverySettingsMsg').textContent='';openDialog('deliverySettingsDialog')}catch(e){alert(e.message)}};
dsForm.onsubmit=async e=>{e.preventDefault();const out=document.getElementById('deliverySettingsMsg'),button=dsForm.querySelector('.dialog-foot button:last-child');button.disabled=true;try{const vals=id=>[...document.querySelectorAll('#'+id+' input')].map(x=>x.value.trim()).filter(Boolean);await cloudPost('shop/delivery',{city:dsForm.elements.city.value,whatsapp:dsForm.elements.whatsapp.value,wave:dsForm.elements.wave.value,usdt:dsForm.elements.usdt.value,districts:vals('deliveryDistricts'),cities:vals('deliveryCities'),methods:[...document.getElementById('deliveryMethods').children].map(r=>({name:r.querySelector('.dsName').value,fee:Number(r.querySelector('.dsFee').value)}))});currentWave=dsForm.elements.wave.value.trim();out.textContent='Paramètres enregistrés.'}catch(e){out.textContent=e.message}finally{button.disabled=false}};
document.getElementById('cloudRenew').onsubmit=e=>{e.preventDefault();location.assign('/espace/abonnements')};
document.getElementById('publicCatalog').onclick=async e=>{e.preventDefault();try{await queue;location.assign('/boutique-pro')}catch(err){alert(err.message)}};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.getElementById('shopLogout').onclick=async e=>{e.preventDefault();try{await cloudPost('logout',{});location.replace('/boutique-pro')}catch(err){alert(err.message)}};
async function renderShopOrders(){const out=document.getElementById('shopOrderRows');out.textContent='Chargement…';try{const r=await fetch('/api/boutique-pro/shop/orders');const orders=await r.json();if(!r.ok)throw Error(orders.error);const labels={pending:'En attente',accepted:'Validée — paiement attendu',rejected:'Refusée',paid:'Payée'};const label=o=>o.status==='paid'&&o.fulfilment?({preparing:'À préparer',ready:'Prête',shipped:'Expédiée',delivered:'Livrée / terminée',service_pending:'Prestation en cours'}[o.fulfilment]||'Payée'):o.central?(o.status==='pending'?'À accepter':o.status==='accepted'?'Acceptée — paiement central attendu':o.status==='paid'?({preparing:'À préparer',warehouse:'À l’entrepôt',shipped:'Expédiée',delivered:'Livrée',service_pending:'Prestation en cours'}[o.fulfilment]||'Payée'):'Refusée'):o.status==='accepted'&&o.declaration?'Paiement déclaré — à vérifier':labels[o.status]||o.status;out.innerHTML=orders.map(o=>`<button type="button" class="shop-order-strip" data-open-order="${esc(o.id)}"><span class="shop-order-client"><strong>${esc(o.delivery?.name||'Client')}</strong><small>${esc(new Date(o.created).toLocaleString('fr-FR'))} · ${o.lines.length} article(s) · ${esc(o.id.slice(0,8).toUpperCase())}</small></span><span class="pill ${o.status==='paid'?'':o.status==='rejected'?'bad':'warn'}">${esc(label(o))}</span><strong class="shop-order-total">${money(o.total)}</strong><span aria-hidden="true">›</span></button>`).join('')||'<div class="panel empty">Aucune commande reçue.</div>';out.querySelectorAll('[data-open-order]').forEach(button=>button.onclick=()=>openShopOrder(orders.find(o=>o.id===button.dataset.openOrder),orders));}catch(e){out.textContent=e.message}}
function openShopOrder(o,orders){if(!o)return;const modal=document.getElementById('shopOrderDetail'),detail=document.getElementById('shopOrderDetailBody');const labels={pending:'En attente',accepted:'Validée — paiement attendu',rejected:'Refusée',paid:'Payée'};detail.innerHTML=[o].map(o=>`<div class="panel"><div class="head"><div><h3>${esc(o.id)}</h3><span class="hint">${esc(new Date(o.created).toLocaleString('fr-FR'))}</span></div><span class="pill ${o.status==='paid'?'':o.status==='rejected'?'bad':'warn'}">${esc(o.status==='accepted'&&o.declaration?'Paiement déclaré — à vérifier':labels[o.status])}</span></div><p><b>Client :</b> ${esc(o.delivery.name)} · ${esc(o.delivery.phone)}<br>${esc(o.delivery.location)} — ${esc(o.delivery.address)}</p><div class="tablewrap"><table><thead><tr><th>Article</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>${o.lines.map(l=>`<tr><td>${esc(l.name)}</td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.qty*l.price)}</td></tr>`).join('')}</tbody></table></div><p>${o.delivery.shipping?`Mode : ${esc(o.delivery.shipping.method)} · ${esc(o.delivery.shipping.city)} ${esc(o.delivery.shipping.district)}<br>Frais : ${money(o.delivery.shipping.fee)}<br>`:''}<b>Total : ${money(o.total)}</b></p>${o.delivery.shipping?.review&&o.status==='pending'?'<p class="notice">Destination ou moyen non configuré dans votre boutique. Vérifiez la faisabilité et le tarif indiqué avant de valider la commande. En cas de désaccord, refusez la commande.</p>':''}<div class="actions">${o.status==='pending'?`<button class="btn primary" data-order="${esc(o.id)}" data-action="accepted">Valider la commande</button>`:''}${['pending','accepted'].includes(o.status)&&!o.declaration?`<button class="btn danger" data-order="${esc(o.id)}" data-action="rejected">Refuser</button>`:''}${o.status==='accepted'?`${o.declaration?`<p><b>Paiement déclaré :</b> ${esc(o.declaration.method)} · ${esc(o.declaration.reference)} · ${money(o.declaration.amount)}</p><button class="btn danger" data-order="${esc(o.id)}" data-action="payment-reject">Signaler un paiement non reçu</button><button class="btn primary" data-order="${esc(o.id)}" data-action="pay">Confirmer la réception des fonds et clôturer la vente</button>`:'<p class="hint">En attente de la déclaration de paiement du client. La clôture est impossible avant réception de sa référence.</p>'}`:''}${o.status==='paid'?`<span>Réf. ${esc(o.payment_ref)} · ${esc(o.payment_method)}</span><button class="btn" data-order="${esc(o.id)}" data-action="invoice">Facture</button>`:''}</div></div>`).join('')||'<div class="panel empty">Aucune commande reçue.</div>';detail.querySelectorAll('[data-order]').forEach(b=>b.onclick=async()=>{const o=orders.find(x=>x.id===b.dataset.order),a=b.dataset.action;if(a==='invoice'){if(!db.sales.some(x=>x.id===o.id))return alert('Actualisez pour charger la facture.');modal.close();showInvoice(o.id);return}if(a==='pay'){if(!o.declaration?.id||!o.declaration.reference)return alert('En attente de la référence de paiement du client.');const f=document.getElementById('orderPayForm');f.reset();f.elements.id.value=o.id;f.elements.amount.value=o.total;f.elements.declarationId.value=o.declaration?.id||'';f.elements.method.value=o.declaration?.method||'Espèces';f.elements.reference.value=o.declaration?.reference||'';f.elements.reference.readOnly=true;f.elements.amount.readOnly=true;f.elements.method.disabled=true;document.getElementById('orderPayError').textContent='';document.getElementById('orderPayInfo').textContent='Montant attendu : '+money(o.total);modal.close();openDialog('orderPayDialog');return}if(a==='payment-reject'){const reason=await dbPrompt('Motif du paiement non confirmé :');if(!reason?.trim())return;b.disabled=true;try{await cloudPost('shop/orders/payment-reject',{id:o.id,reason});modal.close();await renderShopOrders()}catch(err){alert(err.message);b.disabled=false}return}if(!await dbConfirm(a==='accepted'?'Valider cette commande sans encaisser ?':'Refuser cette commande ?'))return;b.disabled=true;try{await queue;await cloudPost('shop/orders/status',{id:o.id,status:a});modal.close();await renderShopOrders()}catch(err){alert(err.message);b.disabled=false}});const follow=document.createElement('div');follow.className='panel';const stages={preparing:[['ready','Marquer prête']],ready:[['shipped','Expédier'],['delivered','Remise / livraison effectuée']],shipped:[['delivered','Confirmer la livraison']],service_pending:[['delivered','Prestation terminée']]};const statusText={pending:'en attente',accepted:o.declaration?'règlement déclaré':'validée',rejected:'refusée',paid:({preparing:'en préparation',ready:'prête',shipped:'expédiée',delivered:'livrée / terminée',service_pending:'prestation en cours'}[o.fulfilment]||'payée')};const stage=o.status==='accepted'&&o.declaration?'declared:'+o.declaration.id:o.status==='paid'?'paid:'+o.fulfilment:o.status;
 const phone=String(o.delivery.phone||'').replace(/[^0-9+]/g,''),intl=phone.startsWith('+')?phone:(phone.length===10?'+225'+phone:'+'+phone),msg='Bonjour '+o.delivery.name+', votre commande '+o.id+' est '+statusText[o.status]+'. Montant : '+money(o.total)+'.';
 follow.innerHTML='<h3>Suivi et notifications de la boutique</h3><p>État : '+esc(statusText[o.status])+'</p><div class="actions">'+(o.status==='paid'?(stages[o.fulfilment||'preparing']||[]).map(([v,label])=>'<button class="btn primary" data-stage="'+v+'">'+esc(label)+'</button>').join(''):'')+'</div><div class="actions">'+['whatsapp','sms'].map(c=>o.notifications?.some(x=>x.stage===stage&&x.channel===c)?'<button disabled>'+ (c==='whatsapp'?'WhatsApp':'SMS')+' envoyé</button>':'<button data-send-channel="'+c+'">'+(c==='whatsapp'?'Message WhatsApp':'Message SMS')+'</button>').join('')+'</div>';
 if(o.status==='paid'&&o.lines.some(l=>l.type==='Produit')){const print=document.createElement('button');print.className='btn';print.textContent='Bordereau de livraison / retrait';print.onclick=()=>{document.getElementById('printZone').innerHTML='<article class="bilan-paper">'+'<h2>BORDEREAU DE LIVRAISON</h2>'+'<h3>'+esc(db.company.name)+'</h3><p>Commande '+esc(o.id)+'<br>Destinataire : '+esc(o.delivery.name)+' · '+esc(o.delivery.phone)+'<br>Destination : '+esc(o.delivery.location||'')+' · '+esc(o.delivery.address||'')+'</p><table><thead><tr><th>Article</th><th>Qté</th></tr></thead><tbody>'+o.lines.filter(l=>l.type==='Produit').map(l=>'<tr><td>'+esc(l.name)+'</td><td>'+esc(l.qty)+'</td></tr>').join('')+'</tbody></table><p>Transport : '+esc(o.delivery.shipping?.method||'Retrait')+' · Frais : '+money(o.delivery.shipping?.fee||0)+'</p><p>Signature de la boutique : __________________</p><p>Signature du destinataire : __________________</p></article>';window.print()};follow.append(print)}detail.append(follow);follow.querySelectorAll('[data-stage]').forEach(b=>b.onclick=async()=>{if(!await dbConfirm('Confirmer cette étape ?'))return;b.disabled=true;try{await cloudPost('shop/orders/fulfil',{id:o.id,stage:b.dataset.stage});modal.close();await renderShopOrders()}catch(e){alert(e.message);b.disabled=false}});follow.querySelectorAll('[data-send-channel]').forEach(b=>b.onclick=async()=>{const channel=b.dataset.sendChannel;if(!/^\+\d{8,15}$/.test(intl)){alert('Contact client invalide.');return}const link=channel==='whatsapp'?'https://wa.me/'+intl.slice(1)+'?text='+encodeURIComponent(msg):'sms:'+intl+'?body='+encodeURIComponent(msg);window.open(link,'_blank','noopener');if(!await dbConfirm('Le message a-t-il réellement été envoyé ?'))return;try{await cloudPost('shop/orders/notice',{id:o.id,stage,channel});modal.close();await renderShopOrders()}catch(e){alert(e.message)}});modal.showModal()}

document.getElementById('orderPayForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=Object.fromEntries(new FormData(f));if(!await dbConfirm('Confirmez-vous avoir réellement reçu la totalité du paiement ? Cette opération crée une vente et déduit le stock.'))return;const button=f.querySelector('button[type=submit]');button.disabled=true;try{await queue;await cloudPost('shop/orders/pay',{...b,method:f.elements.method.value,amount:Number(b.amount)});location.reload()}catch(err){document.getElementById('orderPayError').textContent=err.message;button.disabled=false}};

function boutiqueStartupError(message){
 const box=document.createElement('section');box.style.cssText='max-width:760px;margin:48px auto;padding:28px;background:white;border:1px solid #dce3eb;border-radius:12px;color:#15233c';
 const h=document.createElement('h1');h.textContent='MEGA BOUTIQUE — Accès au logiciel';box.append(h);
 const text=document.createElement('p');text.textContent=message;box.append(text);
 const links=document.createElement('p');for(const [label,url] of [['Réessayer',location.pathname+'?v=1.7.7'],['Se connecter','/connexion?retour=%2Fapps%2Fboutique%2Ftableau-de-bord'],['Mes logiciels','/espace/mes-logiciels']]){const link=document.createElement('a');link.href=url;link.textContent=label;link.style.cssText='display:inline-block;margin:5px 12px 5px 0;padding:10px 14px;background:#1557d6;color:white;border-radius:6px';links.append(link)}box.append(links);
 document.body.replaceChildren(box);
}
async function boutiqueStartupResponse(r){let data;try{data=await r.json()}catch{throw Error('Réponse serveur invalide. Vérifiez que le dossier public et le Worker MEGA sont correctement déployés.')}if(!r.ok)throw Error(data.error||('Erreur serveur '+r.status));return data}
(async()=>{const account=await boutiqueStartupResponse(await fetch('/api/boutique-pro/me',{cache:'no-store',headers:{'X-Mega-Boutique-Context':'seller'}}));if(account.role!=='ADMIN')throw Error('Connectez-vous avec le compte administrateur de votre boutique.');const shop=account.shop;cloudShopId=shop?.id||'';document.getElementById('cloudPlan').textContent=shop?'Formule MEGA '+shop.plan+' · '+shop.status+' · '+(shop.expiry?new Date(shop.expiry).toLocaleDateString('fr-FR'):'Illimité'):'Boutique introuvable';const x=await boutiqueStartupResponse(await fetch('/api/boutique-pro/load',{cache:'no-store',headers:{'X-Mega-Boutique-Context':'seller'}}));csrf=x.csrf;version=x.version;currentWave=x.wave||'';db=x.data==null?MegaBoutiqueData.fresh(x.shop||shop?.name):normalizeDB(x.data,x.shop||shop?.name);if(!validDB(db))throw Error('Les données de la boutique ne sont pas compatibles. Aucun registre existant n’a été remplacé.');renderAll();const initial=Object.keys(routes).find(k=>routes[k]===location.pathname)||'dashboard';if(location.pathname!==routes[initial])history.replaceState({},'',routes[initial]+'?v=1.7.7');navigate(initial);window.onpopstate=()=>navigate(Object.keys(routes).find(k=>routes[k]===location.pathname)||'dashboard');})().catch(e=>boutiqueStartupError(e.message));

;

(()=>{const nav=document.getElementById('nav'),mobile=document.getElementById('mobileNav'),items=nav.querySelector('.navitems'),groups=[...nav.querySelectorAll('details')];function close(){groups.forEach(g=>g.open=false);items.classList.remove('mobile-open');mobile.setAttribute('aria-expanded','false')}mobile.addEventListener('click',()=>{const open=items.classList.toggle('mobile-open');mobile.setAttribute('aria-expanded',String(open));if(!open)groups.forEach(g=>g.open=false)});groups.forEach(g=>g.addEventListener('toggle',()=>{if(g.open)groups.filter(x=>x!==g).forEach(x=>x.open=false)}));nav.addEventListener('click',e=>{if(e.target.closest('[data-page]'))close()});document.addEventListener('click',e=>{if(!nav.contains(e.target))close()});document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});})();

;
document.querySelectorAll("[data-settings]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-settings]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));document.querySelectorAll(".settings-pane").forEach(x=>x.hidden=x.id!=="settings-"+b.dataset.settings)}));

// Reuse the shared professional menu controller, ensuring seller writes complete first.
const sellerErpDrawer=globalThis.MegaErpDrawer.bind(document,async href=>{
 try{await queue;location.assign(href)}catch(err){alert(err.message)}
});
function setErpDrawer(open,restoreFocus=false){sellerErpDrawer.set(open,restoreFocus)}
