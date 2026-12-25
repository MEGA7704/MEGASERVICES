/* Shared buyer navigation, with distinct historical routes. */
(function(root){
 const entries=[['home','Accueil','Accueil','⌂'],['panier','Mon panier','Panier','🛒'],['commandes','Mes commandes','Commandes','▤'],['favoris','Mes favoris','Favoris','♡'],['historique','Mon historique d’achats','Historique','◷'],['livraison','Mes coordonnées de livraison','Livraison','⌖'],['parametres','Paramètres','Paramètres','⚙'],['logout','Déconnexion','Quitter','⏻']];
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function erpHref(role){return role==='superadmin'?'/superadmin/tableau-de-bord':['admin','agent','viewer'].includes(role)?'/espace/mes-logiciels':'';}
 function markup({path='',count=0,legacy=false,professionalRole=''}={}){
  const erp=erpHref(professionalRole);
  const total=Math.max(0,Number(count)||0);
  return entries.map(([id,label,short,icon])=>{
   const erpLink=id==='logout'&&erp?(()=>{const body='<span class="buyer-nav-icon" aria-hidden="true">▦</span><span class="buyer-nav-full">Espace ERP</span><span class="buyer-nav-short" aria-hidden="true">ERP</span>';return '<a class="buyer-nav-item buyer-nav-erp" href="'+escape(erp)+'" '+(legacy?'data-route':'')+' aria-label="Espace ERP" title="Espace ERP">'+body+'</a>';})() : '';
   const name=id==='panier'?label+' ('+total+')':label;
   const badge=id==='panier'?'<span class="buyer-nav-count" data-buyer-cart-count>'+total+'</span>':'';
   const body='<span class="buyer-nav-icon" aria-hidden="true">'+icon+'</span><span class="buyer-nav-full">'+escape(label)+'</span><span class="buyer-nav-short" aria-hidden="true">'+escape(short)+'</span>'+badge;
   if(id==='logout')return erpLink+'<button class="buyer-nav-item buyer-nav-logout" type="button" '+(legacy?'data-market-action="logout"':'id="clientLogout"')+' aria-label="Déconnexion du compte acheteur" title="Déconnexion du compte acheteur uniquement">'+body+'</button>';
   const href=id==='home'?'/boutique-pro':(legacy?'/commerce/'+(id==='livraison'?'coordonnees-livraison':id):'/client/'+id);
   const active=path===href||(id==='home'&&(/^\/(produit|service|boutique)\//.test(path)||/^\/commerce(?:$|\/(produit|boutique)\/)/.test(path)))||(legacy&&id==='commandes'&&path.startsWith('/commerce/commande/'));
   return '<a class="buyer-nav-item'+(active?' active':'')+'" href="'+escape(href)+'" '+(legacy?'data-route':'')+' '+(active?'aria-current="page"':'')+' aria-label="'+escape(name)+'" title="'+escape(name)+'">'+body+'</a>';
  }).join('');
 }
 root.MegaBuyerNav={markup,entries,erpHref};if(typeof module!=='undefined')module.exports=root.MegaBuyerNav;
})(globalThis);
