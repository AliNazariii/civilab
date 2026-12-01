import {BASE,SECTORS,REGIONS,RULES,defaults,basket,id,random,integer,shuffled,event} from './config.js';
import {newDay,physicalFlows,rollLedger,audit} from './accounting.js';
import {prepareMarkets,planFirms,labor,produce,shop} from './markets.js';
import {makeFirm,buildUnit,housing,closeFirms,fiscal} from './institutions.js';
import {measure} from './statistics.js';

const FIRST=['Ada','Theo','Mira','Jonas','Iris','Ravi','Nora','Anil','Cleo','Sami','Lena','Ezra','Ines','Owen','Yara','Leon','Tara','Eli','Rosa','Amir'];
const LAST=['Vale','Marin','Reed','Sol','Everett','Lin','Stone','Hart','Silva','Khan','Brooks','Costa','Sato','Amari','Ellis','Rivera','Chen','Cole','Osei','Shah'];
export function createWorld({seed=2401,population=1200}={}) {
  if(!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('Seed must be an unsigned 32-bit integer');
  if(!Number.isInteger(population)||population<16||population>5000) throw Error('Population must be between 16 and 5,000');
  const w={version:1,seed,rng:seed,day:0,regions:structuredClone(REGIONS),policy:defaults(),scheduled:[],events:[],
    citizens:[],households:[],firms:[],units:[],accounts:{GOV:population*9000},opening:{},moneySupply:0,
    ledger:[],seq:0,stockFlows:physicalFlows(),initialStock:basket(),initialCapital:0,daily:newDay(),series:[]};
  while(w.citizens.length<population) {
    const h={id:id('H',w.households.length),region:integer(w,4),members:[],unit:null,inventory:basket(),capital:0,income:0,spending:0,rent:0};
    w.households.push(h);
    const size=Math.min(population-w.citizens.length,1+integer(w,3));
    for(let i=0;i<size;i++) {
      const c={id:id('C',w.citizens.length),name:FIRST[integer(w,FIRST.length)]+' '+LAST[integer(w,LAST.length)],region:h.region,household:h.id,
        age:18+integer(w,48),skill:.16+random(w)*.8,risk:random(w),saving:random(w),need:random(w)<.2?2:1,wellbeing:1,
        employer:null,wage:0,income:0,spent:0,consumed:0,searchDays:0,history:[]};
      w.citizens.push(c);h.members.push(c.id);w.accounts[c.id]=4000+integer(w,16000);
    }
  }
  const sets=Math.max(1,Math.round(population/260));
  for(let region=0;region<4;region++) {
    const n=w.citizens.filter(c=>c.region===region).length;
    for(let j=0;j<sets;j++) for(const [k,sector] of SECTORS.entries()) {
      const capacity=Math.max(2,Math.ceil(n*[.34,.16,.28,.33][k]/sets));
      const f=makeFirm(w,sector,region,w.citizens[integer(w,population)].id,capacity);
      w.accounts[f.id]=capacity*(8000+integer(w,3200));f.inventory[sector]=Math.ceil(capacity*1.6);
      if(sector==='goods') f.inventory.materials=capacity*3;
      f.sold=f.demand;w.initialCapital+=f.capital;
      for(const s of SECTORS) w.initialStock[s]+=f.inventory[s];
    }
    const residents=w.households.filter(h=>h.region===region);
    const total=Math.ceil(residents.length*[1.10,.99,1.08,1.02][region]);
    for(let i=0;i<total;i++) {
      const u=buildUnit(w,region), h=residents[i];if(h){u.tenant=h.id;h.unit=u.id;}
    }
  }
  for(const c of shuffled(w,w.citizens)) {
    const firms=w.firms.filter(f=>f.region===c.region && f.employees<f.capacity && f.requirement<=c.skill);
    if(firms.length && random(w)<.77) {
      const f=firms[integer(w,firms.length)];c.employer=f.id;c.wage=f.wage;f.employees++;
    }
  }
  for(const f of w.firms) f.vacancies=Math.max(0,f.capacity-f.employees);
  w.opening={...w.accounts};w.moneySupply=Object.values(w.accounts).reduce((a,b)=>a+b,0);
  event(w,'World','Four settlements founded across the archipelago.');
  w.series.push(measure(w));
  return w;
}
export function checkPolicy(changes) {
  if(!changes || !Object.keys(changes).length) throw Error('Choose a policy change');
  for(const [key,value] of Object.entries(changes)) {
    const rule=RULES[key];
    if(!rule || !Number.isFinite(value)||value<rule[2]||value>rule[3]||(key==='visibility'&&!Number.isInteger(value))) throw Error('Invalid policy value for '+key);
  }
}
export function applyPolicy(w,changes,day=w.day+1) {
  checkPolicy(changes);
  if(!Number.isSafeInteger(day)||day<w.day) throw Error('Choose the current day or a future day');
  if(day===w.day) {
    Object.assign(w.policy,changes);
    event(w,'Policy',Object.entries(changes).map(([k,v])=>RULES[k][0]+' = '+v+RULES[k][5]).join(', '));
  } else {
    w.scheduled.push({day,changes:{...changes}});
    event(w,'Schedule','Day '+day+' · '+Object.keys(changes).map(k=>RULES[k][0]).join(', '));
  }
}
export function step(w) {
  w.day++; w.daily=newDay();
  for(const entry of w.scheduled) if(entry.day===w.day) applyPolicy(w,entry.changes,w.day);
  w.scheduled=w.scheduled.filter(s=>s.day>w.day);
  const m=prepareMarkets(w);
  planFirms(w,m);labor(w,m);produce(w,m);shop(w,m);housing(w,m);fiscal(w,m);closeFirms(w,m);
  const metric=measure(w);w.series.push(metric);rollLedger(w);
  if(w.day===1 || w.day%7===0) event(w,'Census',w.daily.newHires+' hires and '+w.daily.moves+' household moves recorded.');
  return metric;
}
export const cloneWorld=w=>structuredClone(w);
export const serialize=w=>JSON.stringify(w);
export function restore(raw) {
  const w=typeof raw==='string'?JSON.parse(raw):structuredClone(raw);
  if(w?.version!==1||!Number.isSafeInteger(w.day)||w.day<0|| !Array.isArray(w.series)||w.series.length!==w.day+1 ||
    w.series.at(-1)?.day!==w.day || !Array.isArray(w.citizens)||w.citizens.length<16||w.citizens.length>5000) throw Error('Unsupported or incomplete Civilab world');
  if(!Number.isInteger(w.rng)||w.rng<0||w.rng>4294967295||w.regions?.length!==4||!Array.isArray(w.events)||!Array.isArray(w.scheduled)) throw Error('Invalid world metadata');
  if(Object.keys(RULES).some(k=>!Object.hasOwn(w.policy,k))) throw Error('Missing world policy');
  checkPolicy(w.policy);
  for(const s of w.scheduled) {checkPolicy(s.changes);if(!Number.isSafeInteger(s.day)||s.day<=w.day) throw Error('Invalid policy schedule');}
  const index=prepareMarkets(w), members=new Set();
  for(const h of w.households) {
    if(!Array.isArray(h.members)||!h.members.length||!w.regions[h.region]) throw Error('Invalid household');
    for(const id of h.members) {
      const c=index.citizens.get(id);
      if(!c||c.household!==h.id||c.region!==h.region||members.has(id)) throw Error('Invalid household membership');
      members.add(id);
    }
  }
  if(members.size!==w.citizens.length) throw Error('Missing citizen');
  for(const f of w.firms) if(!index.citizens.has(f.owner)||!SECTORS.includes(f.sector)|| !w.regions[f.region]) throw Error('Invalid firm');
  audit(w);return w;
}

