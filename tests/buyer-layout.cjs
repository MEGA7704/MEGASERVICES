// Browser layout regression: run with node tests/buyer-layout.cjs when Chromium is installed.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const dir=path.join(__dirname,'../public'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),shared=require('../public/buyer-nav.js');
const html=read('boutique-pro-assets/index.html');
const sourceHeader=html.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
const styles=html.match(/<style>([\s\S]*?)<\/style>/)[1]+read('boutique-pro-assets/assets/admin-ui.css')+read('boutique-pro-assets/assets/catalog-ui.css');
const context=vm.createContext({location:{pathname:'/commerce/panier'},Math,document:{addEventListener(){},querySelectorAll(){return[]}},localStorage:{getItem:()=>JSON.stringify([{id:'p',quantity:2}])},esc:String,brand:()=>'<a href="/">MEGA SERVICES</a>',MegaBuyerNav:shared});
vm.runInContext(read('market-ui.js'),context);vm.runInContext('marketBuyer={name:"Client"}',context);
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();
  await page.route('**/*',r=>r.abort());
  for(const legacy of [false,true])for(const professionalRole of ['', 'admin']){
   context.user={role:professionalRole};
   const header=legacy?vm.runInContext('mHeader()',context):sourceHeader.replace('class="site-header"','class="site-header buyer-connected"').replace('<nav id="mainNav"','<nav class="buyer-connected-nav'+(professionalRole?' buyer-has-erp':'')+'" id="mainNav"').replace(/(<nav[^>]*>)[\s\S]*?(<\/nav>)/,(_,a,b)=>a+shared.markup({path:'/client/panier',count:2,professionalRole})+b);
   for(const width of [320,375,480,768,1024,1280,1366,1440,1920]){
    await page.setViewportSize({width,height:800});
    await page.setContent('<!doctype html><meta charset="utf-8"><style>'+(legacy?read('style.css'):styles)+read('buyer-nav.css')+'</style>'+header);
    const result=await page.evaluate(()=>{
     const h=document.querySelector('.buyer-connected'),logo=h.querySelector('.brand-logo'),nav=h.querySelector('.buyer-connected-nav'),items=[...nav.querySelectorAll('.buyer-nav-item')],lr=logo.getBoundingClientRect(),nr=nav.getBoundingClientRect(),hr=h.getBoundingClientRect(),rects=items.map(x=>x.getBoundingClientRect());
     return {count:items.length,logoWidth:lr.width,logoLeft:lr.left,logoRight:lr.right,navLeft:nr.left,navRight:nr.right,outerRight:hr.right,centers:[lr,...rects].map(r=>(r.top+r.bottom)/2),buttonsFit:rects.every(r=>r.left>=nr.left-.5&&r.right<=nr.right+.5&&r.width>0),scroll:document.documentElement.scrollWidth,viewport:innerWidth};
    });
    const label=JSON.stringify({legacy,professionalRole,width,result});
    assert.equal(result.count,professionalRole?8:7,label);assert.ok(result.logoWidth>=30&&result.logoRight<=result.navLeft+.5,label);assert.ok(result.navRight<=result.outerRight+.5&&result.buttonsFit,label);assert.ok(Math.max(...result.centers)-Math.min(...result.centers)<=1,label);assert.ok(result.scroll<=result.viewport,label);
   }
  }
  console.log('OK : logo et 7/8 boutons alignés sans débordement, 320–1920 px, deux parcours.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
