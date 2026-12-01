export const SECTORS = ['food','materials','goods','services'];
export const LABELS = {food:'Agriculture', materials:'Materials', goods:'Manufacturing', services:'Services'};
export const BASE = {food:300, materials:160, goods:600, services:480};
export const RATE = {food:4.7, materials:5.2, goods:2.4, services:2.0};
export const basket = () => ({food:0,materials:0,goods:0,services:0});
export const REGIONS = [
  {id:0,name:'Alder Bay',x:.23,y:.36,resource:1.04,terrain:'Estuary',code:'AB'},
  {id:1,name:'Northbank',x:.66,y:.25,resource:1.18,terrain:'Highlands',code:'NB'},
  {id:2,name:'Cedar Vale',x:.49,y:.68,resource:1.12,terrain:'Lowlands',code:'CV'},
  {id:3,name:'Eastmere',x:.83,y:.66,resource:.85,terrain:'Coast',code:'EM'}
];
export const RULES = {
  incomeTax:['Income tax',12,0,50,1,'%'], corporateTax:['Corporate tax',12,0,50,1,'%'],
  salesTax:['Consumption tax',3,0,40,1,'%'], minWage:['Minimum wage',3,0,30,.5,'¤'],
  benefit:['Unemployment benefit',1.5,0,20,.5,'¤'], transfer:['Universal transfer',0,0,20,.5,'¤'],
  publicBuild:['Housing construction budget',0,0,200,5,'¤'], training:['Training budget',0,0,100,5,'¤'],
  subsidy:['Producer subsidy per firm',0,0,20,.5,'¤'], propertyTax:['Firm capital levy',0,0,4,.1,'%'],
  technology:['Labor productivity',1,.25,3,.05,'×'], housingRelease:['Accessible rental stock',100,25,100,1,'%'],
  resourceYield:['Resource yield',1,.2,2,.05,'×'], supplyAccess:['Supply-chain access',1,.1,1,.05,'×'],
  entryRate:['Firm entry probability',.3,0,1,.05,''], mobility:['Household mobility',.35,0,1,.05,''],
  regionalJobs:['Northbank productivity',1,.5,3,.05,'×'], visibility:['Offers sampled',3,1,16,1,''],
  freight:['Distance cost',1,0,5,.25,'×']
};
export const defaults = () => Object.fromEntries(Object.entries(RULES).map(([k,v])=>[k,v[1]]));
export const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
export function random(w) {
  w.rng = (Math.imul(w.rng,1664525) + 1013904223) >>> 0;
  return w.rng / 4294967296;
}
export const integer = (w,n) => Math.floor(random(w)*n);
export function shuffled(w,list) {
  const arr = [...list];
  for(let i=arr.length-1;i>0;i--) {
    const j=integer(w,i+1); [arr[i],arr[j]]=[arr[j],arr[i]];
  }
  return arr;
}
export function event(w,type,message) {
  w.events.push({day:w.day,type,message});
  if(w.events.length>600) w.events.shift();
}
export function decision(w,c,message) {
  c.history.push({day:w.day,message});
  if(c.history.length>8) c.history.shift();
}
export const distance = (w,a,b) => Math.hypot(w.regions[a].x-w.regions[b].x,w.regions[a].y-w.regions[b].y);
export function id(prefix,n) {return prefix+String(n+1).padStart(4,'0');}

