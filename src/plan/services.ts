import {layer} from "./items/decor.ts";
import {corners,distance} from './model.ts';
import type {Item,Plan,Point} from './model.ts';

import type { ServicePoint } from "./service-schema.ts";

export type ClearanceItem = Item;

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
