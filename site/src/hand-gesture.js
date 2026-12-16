/* Shared by Catch, MES and both TCG formats, mouse and touch. */
(function(root){
 function begin(x,y){return {x,y,mode:null};}
 function move(g,x,y){
   if(!g.mode&&Math.hypot(x-g.x,y-g.y)>=8)g.mode='play';
   return g.mode;
 }
 function layout(el){
   if(!el.clientWidth)return;
   const mini=el.classList.contains('miniOwnHandCards');
   const list=mini?el.firstElementChild:el;
   if(!list)return;
   const n=list.querySelectorAll(mini?'[data-mini-hand]':'.handcard,.mesHandCard').length;
   if(!n)return;
   if(mini){const rows=Math.ceil(n/Math.max(1,Math.floor(el.clientWidth/60)));el.style.height=Math.min(Math.max(64,rows*78),Math.max(64,innerHeight*.24))+'px';}
   const w=el.clientWidth-12,h=el.clientHeight-(mini?8:18),gap=3;
   if(h<=0)return;
   let best=0,cols=1;
   for(let c=1;c<=n;c++){
     const rows=Math.ceil(n/c);
     const size=Math.min(100,(w-(c-1)*gap)/c,(h-(rows-1)*gap)/rows*5/7);
     if(size>best){best=size;cols=c;}
   }
   list.style.setProperty('--adaptive-card-width',Math.max(1,Math.floor(best))+'px');
   list.style.setProperty('--adaptive-columns',cols);
 }
 const selector='#hand,.mesHand,.miniOwnHandCards';
 const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>entries.forEach(e=>layout(e.target)));
 function scan(){
   document.querySelectorAll(selector).forEach(el=>{observer?.observe(el);layout(el);});
 }
 let queued=false;
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;scan();});}}
 function init(){new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});schedule();}
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
 root.TCGHandGesture={begin,move,layout};
})(globalThis);
