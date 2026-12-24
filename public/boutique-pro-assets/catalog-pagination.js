export const CATALOG_PAGE_SIZE=24;
export function paginateCatalog(items,index=0){
 const total=items.length,pages=Math.max(1,Math.ceil(total/CATALOG_PAGE_SIZE));
 const page=Math.max(0,Math.min(pages-1,Number.isSafeInteger(index)?index:0));
 const offset=page*CATALOG_PAGE_SIZE;
 return {page,pages,total,start:total?offset+1:0,end:Math.min(offset+CATALOG_PAGE_SIZE,total),items:items.slice(offset,offset+CATALOG_PAGE_SIZE)};
}
export function pageLinks(page,pages){
 const indexes=[...new Set([0,page-2,page-1,page,page+1,page+2,pages-1].filter(i=>i>=0&&i<pages))].sort((a,b)=>a-b);
 return indexes.flatMap((n,i)=>i&&n-indexes[i-1]>1?[null,n]:[n]);
}
