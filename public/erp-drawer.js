/* Shared, role-sensitive professional navigation, used by every software. */
(function(root){
 const personal=[['Mes logiciels','/espace/mes-logiciels'],['Catalogue des logiciels','/espace/catalogue'],['Mes abonnements','/espace/abonnements'],['Mes paiements','/espace/paiements'],['Mon profil','/espace/profil']];
 const company=[['Utilisateurs','/espace/utilisateurs'],['Demandes de mot de passe','/espace/demandes-mot-de-passe'],['Journal d’audit','/espace/journal']];
 const platform=[['Tableau de bord Super Admin','/superadmin/tableau-de-bord'],['Espaces logiciels','/superadmin/espaces-logiciels'],['Entreprises','/superadmin/entreprises'],['Logiciels','/superadmin/logiciels'],['Abonnements','/superadmin/abonnements'],['Demandes d’abonnement','/superadmin/demandes-abonnement'],['Formules et tarifs','/superadmin/formules-tarifs'],['Paiements','/superadmin/paiements'],['Utilisateurs','/superadmin/utilisateurs'],['Demandes de mot de passe','/superadmin/demandes-mot-de-passe'],['Journal d’audit','/superadmin/journal'],['Paramètres du portail','/superadmin/parametres'],['Administration commerciale','/superadmin/espace-commercial']];
 function links(role){
  if(!['superadmin','admin','agent','viewer'].includes(role))return [];
  return [...(role==='superadmin'?platform:[...personal,...(role==='admin'?company:[])]),null,['Espace commercial','/boutique-pro'],['Changer le mot de passe',role==='superadmin'?'/superadmin/tableau-de-bord?action=mot-de-passe':'/espace/profil?action=mot-de-passe'],['Accueil MEGA SERVICES','/']];
 }
 function markup(role){
  const list=links(role);if(!list.length)return '';
  return '<div id="erpDrawerBackdrop" class="erp-drawer-backdrop noprint" hidden></div><div id="erpDrawer" class="erp-drawer noprint"><button type="button" class="erp-drawer-tab" id="erpDrawerToggle" aria-controls="erpDrawerPanel" aria-expanded="false" aria-label="Ouvrir le menu MEGA SERVICES ERP"><span class="erp-drawer-arrow" aria-hidden="true">›</span><span>ESPACE ERP</span></button><nav id="erpDrawerPanel" class="erp-drawer-panel" aria-label="Espace MEGA SERVICES ERP" hidden><div class="erp-drawer-brand"><img src="/icon.svg" alt="" width="38" height="38"><div><strong>MEGA SERVICES</strong><small>'+(role==='superadmin'?'Administration ERP':'Espace client ERP')+'</small></div><button type="button" id="erpDrawerClose" class="erp-drawer-close" aria-label="Fermer le menu">×</button></div><div class="erp-drawer-links">'+list.map(link=>link?'<a href="'+link[1]+'">'+link[0]+'</a>':'<div class="erp-drawer-divider"></div>').join('')+'</div></nav></div>';
 }
 function bind(doc,onNavigate){
  const drawer=doc.querySelector('#erpDrawer'),panel=doc.querySelector('#erpDrawerPanel'),tab=doc.querySelector('#erpDrawerToggle'),backdrop=doc.querySelector('#erpDrawerBackdrop'),close=doc.querySelector('#erpDrawerClose');
  function set(open,restoreFocus=false){
   const wasOpen=tab.getAttribute('aria-expanded')==='true';
   drawer.classList.toggle('is-open',open);panel.hidden=!open;backdrop.hidden=!open;
   tab.setAttribute('aria-expanded',String(open));tab.setAttribute('aria-label',(open?'Fermer':'Ouvrir')+' le menu MEGA SERVICES ERP');
   if(open&&!wasOpen)panel.querySelector('a')?.focus?.();else if(!open&&wasOpen&&restoreFocus)tab.focus?.();
  }
  set(false);tab.onclick=()=>set(panel.hidden,true);close.onclick=()=>set(false,true);backdrop.onclick=()=>set(false,true);
  const escape=e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();set(false,true)}};
  doc.addEventListener('keydown',escape);
  panel.onclick=async e=>{const link=e.target.closest('a[href]');if(!link||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();const href=link.getAttribute('href');set(false,true);await onNavigate(href)};
  return {set,destroy(){set(false);doc.removeEventListener('keydown',escape);tab.onclick=close.onclick=backdrop.onclick=panel.onclick=null}};
 }
 const api={links,markup,bind};root.MegaErpDrawer=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
