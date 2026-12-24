/* Shared buyer navigation, with distinct historical routes. */
(function(root){
 const entries=[['home','Accueil','Accueil','⌂'],['panier','Mon panier','Panier','🛒'],['commandes','Mes commandes','Commandes','▤'],['favoris','Mes favoris','Favoris','♡'],['historique','Mon historique d’achats','Historique','◷'],['livraison','Mes coordonnées de livraison','Livraison','⌖'],['parametres','Paramètres','Paramètres','⚙'],['logout','Déconnexion','Quitter','⏻']];
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function markup({path='',count=0,legacy=false}={}){
  const total=Math.max(0,Number(count)||0);
  return entries.map(([id,label,short,icon])=>{
   const name=id==='panier'?label+' ('+total+')':label;
   const badge=id==='panier'?'<span class="buyer-nav-count" data-buyer-cart-count>'+total+'</span>':'';
   const body='<span class="buyer-nav-icon" aria-hidden="true">'+icon+'</span><span class="buyer-nav-full">'+escape(label)+'</span><span class="buyer-nav-short" aria-hidden="true">'+escape(short)+'</span>'+badge;
   if(id==='logout')return '<button class="buyer-nav-item buyer-nav-logout" type="button" '+(legacy?'data-market-action="logout"':'id="clientLogout"')+' aria-label="Déconnexion" title="Déconnexion">'+body+'</button>';
   const href=id==='home'?'/boutique-pro':(legacy?'/commerce/'+(id==='livraison'?'coordonnees-livraison':id):'/client/'+id);
   const active=path===href||(id==='home'&&(/^\/(produit|service|boutique)\//.test(path)||/^\/commerce(?:$|\/(produit|boutique)\/)/.test(path)))||(legacy&&id==='commandes'&&path.startsWith('/commerce/commande/'));
   return '<a class="buyer-nav-item'+(active?' active':'')+'" href="'+escape(href)+'" '+(legacy?'data-route':'')+' '+(active?'aria-current="page"':'')+' aria-label="'+escape(name)+'" title="'+escape(name)+'">'+body+'</a>';
  }).join('');
 }
 root.MegaBuyerNav={markup,entries};if(typeof module!=='undefined')module.exports=root.MegaBuyerNav;
})(globalThis);
