/* MEGA BOUTIQUE: retrocompatible data initialization. Shared by the Worker and merchant UI. */
(function(root){
 const lists=Object.freeze(["clients","products","sales","expenses","obligations","stockMovements","cashAdjustments","closures","audit","serviceCategories","serviceBillingModes"]);
 const counts={client:"clients",product:"products",sale:"sales",expense:"expenses"};
 const profile={name:"MEGA BOUTIQUE",phone:"",address:"",email:"",rccm:"",taxId:"",manager:"",capital:"",currency:"XOF",footer:"Merci pour votre confiance !",logo:""};
 const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 function invalid(message){throw Object.assign(new Error("Données Boutique : "+message+". Aucune donnée n’a été supprimée."),{status:409});}
 function normalize(data,shopName){
  if(!object(data))invalid("format de sauvegarde invalide");
  if(data.company!=null&&!object(data.company))invalid("profil entreprise invalide");
  if(data.counter!=null&&!object(data.counter))invalid("compteurs invalides");
  // Validate before making changes. Never replace a non-empty, malformed ledger with an empty one.
  for(const key of lists)if(data[key]!=null&&!Array.isArray(data[key]))invalid("registre "+key+" invalide");
  for(const item of data.obligations||[]){if(!object(item))invalid("obligation invalide");if(item.payments!=null&&!Array.isArray(item.payments))invalid("règlements d’une obligation invalides")}
  for(const key of lists)if(data[key]==null)data[key]=[];
  if(data.company==null)data.company={};
  for(const [key,value] of Object.entries(profile))if(data.company[key]==null)data.company[key]=key==="name"&&shopName?shopName:value;
  if(data.counter==null)data.counter={};
  for(const [key,list] of Object.entries(counts))if(data.counter[key]==null){const max=data[list].reduce((m,row)=>{const val=String(row?.code||row?.number||"").match(/(\d+)$/);return val?Math.max(m,Number(val[1])||0):m},data[list].length);data.counter[key]=max}
  for(const item of data.obligations)if(item.payments==null)item.payments=[];
  for(const item of data.products)if(object(item)&&item.minStock==null&&Number.isFinite(Number(item.alert)))item.minStock=Number(item.alert);
  return data;
 }
 const fresh=shopName=>normalize({},shopName);
 root.MegaBoutiqueData=Object.freeze({normalize,fresh,lists});
})(globalThis);
