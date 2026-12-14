import {layer} from "./decor.ts";
import {corners,distance} from './model.ts';
import type {Item,Plan,Point,Wall} from './model.ts';

export type ServiceKind='water'|'drain'|'power'|'ventilation';
export type ServicePoint={id:string;kind:ServiceKind;x:number;y:number;note:string;locked:boolean;visible:boolean;wallId?:string;t?:number};
export type Clearance={enabled:boolean;depth:number};
export type ServicePlan=Plan & {services?:ServicePoint[]};
export type ClearanceItem=Item & {clearance?:Clearance};
export const serviceKinds:{id:ServiceKind;name:string;letter:string}[]=[
 {id:'water',name:'Water supply',letter:'W'}, {id:'drain',name:'Drain',letter:'D'},
 {id:'power',name:'Electrical point',letter:'E'}, {id:'ventilation',name:'Ventilation',letter:'V'},
];
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e6;
export function validServicePoint(s:any,p:Plan){
 if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).some(k=>!['id','kind','x','y','note','locked','visible','wallId','t'].includes(k)))return false;
 if(typeof s.id!=='string'||!s.id.length||s.id.length>200||!serviceKinds.some(k=>k.id===s.kind)||!finite(s.x)||!finite(s.y)||typeof s.note!=='string'||s.note.length>200||typeof s.locked!=='boolean'||typeof s.visible!=='boolean')return false;
 if(s.wallId===undefined)return s.t===undefined;
 return typeof s.wallId==='string'&&p.walls.some(w=>w.id===s.wallId)&&finite(s.t)&&s.t>=0&&s.t<=1;
}
export function validClearance(c:any){return c===undefined||!!c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).every(k=>['enabled','depth'].includes(k))&&typeof c.enabled==='boolean'&&finite(c.depth)&&c.depth>=100&&c.depth<=5000;}
export function servicePosition(s:ServicePoint,p:Plan):Point {
 const w=s.wallId&&p.walls.find(w=>w.id===s.wallId);
 return w?{x:w.a.x+(w.b.x-w.a.x)*s.t!,y:w.a.y+(w.b.y-w.a.y)*s.t!}:{x:s.x,y:s.y};
}
export function serviceOffset(s:ServicePoint,p:Plan){const w=s.wallId&&p.walls.find(w=>w.id===s.wallId);return w?distance(w.a,w.b)*s.t!:undefined;}
export function clearancePolygon(i:ClearanceItem):Point[]{
 const depth=i.clearance?.depth||0,a=i.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),half=i.variant.width/2,front=i.variant.depth/2;
 return [[-half,front],[half,front],[half,front+depth],[-half,front+depth]].map(([x,y])=>({x:i.x+x*c-y*s,y:i.y+x*s+y*c}));
}
function polygonsOverlap(a:Point[],b:Point[]){
 for(const poly of [a,b])for(let k=0;k<poly.length;k++){
  const u=poly[k],v=poly[(k+1)%poly.length],dx=v.x-u.x,dy=v.y-u.y;
  if(dx===0&&dy===0)continue;
  const n={x:-dy,y:dx},project=(p:Point[])=>p.map(q=>q.x*n.x+q.y*n.y),x=project(a),y=project(b);
  if(Math.max(...x)<=Math.min(...y)+1e-6||Math.max(...y)<=Math.min(...x)+1e-6)return false;
 }
 return true;
}
/** Approximate sector swept by the existing door symbol; this is an advisory planning aid. */
export function doorSweep(p:Plan,o:Plan['openings'][number]):Point[]{
 const wall=p.walls.find(w=>w.id===o.wallId);if(!wall||o.kind!=='door')return [];
 const x=wall.a.x+(wall.b.x-wall.a.x)*o.t,y=wall.a.y+(wall.b.y-wall.a.y)*o.t,theta=Math.atan2(wall.b.y-wall.a.y,wall.b.x-wall.a.x),c=Math.cos(theta),s=Math.sin(theta),side=o.hinge==='right'?-1:1,hinge=-o.width/2,flip=o.flip?-1:1;
 const world=(px:number,py:number)=>({x:x+px*side*c-py*s,y:y+px*side*s+py*c});
 const result=[world(hinge,0)];
 for(let k=0;k<=12;k++){const a=(Math.PI/2*k/12)*flip;result.push(world(hinge+o.width*Math.cos(a),o.width*Math.sin(a)));}
 return result;
}
export function clearanceConflicts(p:Plan,i:ClearanceItem){
 if(!i.clearance?.enabled)return {items:[] as Item[],doors:[] as Plan['openings']};
 const zone=clearancePolygon(i);
 return {items:p.items.filter(o=>o.id!==i.id&&layer(o)===0&&polygonsOverlap(zone,corners(o))),doors:p.openings.filter(o=>o.kind==='door'&&polygonsOverlap(zone,doorSweep(p,o)))};
}
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function renderServicePoints(p:ServicePlan){
 return (p.services||[]).filter(s=>s.visible).map(s=>{const q=servicePosition(s,p),meta=serviceKinds.find(k=>k.id===s.kind)!;
  return `<g data-kind="service" data-id="${esc(s.id)}" transform="translate(${q.x} ${q.y})"><title>${esc(meta.name)}${s.note?' · '+esc(s.note):''}</title><circle r="105" fill="#fffaf0" stroke="#25584b" stroke-width="20"/><text text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="bold" font-size="125" fill="#25584b" stroke="none" pointer-events="none">${meta.letter}</text></g>`;
 }).join('');
}
export function renderClearances(p:Plan){
 return p.items.map((raw)=>{const i=raw as ClearanceItem;if(!i.clearance?.enabled)return '';const pts=clearancePolygon(i),issues=clearanceConflicts(p,i),warning=issues.items.length||issues.doors.length;
  return `<polygon data-clearance="${esc(i.id)}" points="${pts.map(q=>`${q.x},${q.y}`).join(' ')}" fill="${warning?'#c5663d':'#598c79'}" fill-opacity=".13" stroke="${warning?'#b45336':'#568a76'}" stroke-width="12" stroke-dasharray="45 35" pointer-events="none"><title>${warning?'Clearance conflict':'Clearance area'}</title></polygon>`;
 }).join('');
}
