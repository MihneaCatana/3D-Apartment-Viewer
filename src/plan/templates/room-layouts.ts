import {clone,corners,distance,inside,makeItem,project,uid,validatePlan,PlannerError} from '../model.ts';
import type {Item,ItemType,Plan,Point,Room,Wall} from '../model.ts';
import {objectsOverlap,objectTouchesWall} from '../geometry/placement.ts';

export type RoomLayoutKind='straight'|'l-shaped'|'galley'|'compact-bath';
export const roomLayouts: {id:RoomLayoutKind;name:string;description:string;room:'kitchen'|'bathroom'}[]=[
 {id:'straight',name:'Straight kitchen',description:'A single run with sink, hob and appliances',room:'kitchen'},
 {id:'l-shaped',name:'L-shaped kitchen',description:'A corner unit with two connected runs',room:'kitchen'},
 {id:'galley',name:'Galley kitchen',description:'Two opposing runs with space between',room:'kitchen'},
 {id:'compact-bath',name:'Compact bathroom',description:'Shower, toilet and basin vanity',room:'bathroom'},
];
const rectBounds=(r:Room)=>{
 const x=Math.min(...r.points.map(p=>p.x)),y=Math.min(...r.points.map(p=>p.y));
 const width=Math.max(...r.points.map(p=>p.x))-x,height=Math.max(...r.points.map(p=>p.y))-y;
 const area=Math.abs(r.points.reduce((s,a,k)=>{const b=r.points[(k+1)%r.points.length];return s+a.x*b.y-b.x*a.y;},0))/2;
 if(Math.abs(area-width*height)>1)throw new PlannerError('Room layouts currently need a rectangular room.');
 return {x,y,width,height};
};
const edgeWall=(r:Room,w:Wall)=>r.points.some((a,k)=>{
 const b=r.points[(k+1)%r.points.length],edge={a,b} as Wall;
 return distance(project(w.a,edge).p,w.a)<1&&distance(project(w.b,edge).p,w.b)<1;
});
function doorZone(p:Plan,wall:Wall,t:number,width:number):Item {
 const x=wall.a.x+(wall.b.x-wall.a.x)*t,y=wall.a.y+(wall.b.y-wall.a.y)*t;
 return {id:'door-clearance-'+wall.id+'-'+t,typeId:'door-clearance',typeName:'Door opening',shape:'rect',x,y,rotation:Math.atan2(wall.b.y-wall.a.y,wall.b.x-wall.a.x)*180/Math.PI,locked:true,variant:{id:'door-clearance',name:'Door clearance',width:width+100,depth:1600,color:'#ffffff',fixed:false}};
}
/** Returns a new plan; rejects incompatible rooms atomically and never rearranges existing items. */
export function buildRoomLayout(source:Plan,roomId:string,kind:RoomLayoutKind,catalogue:ItemType[]):{plan:Plan;insertedIds:string[]} {
 const room=source.rooms.find(r=>r.id===roomId),definition=roomLayouts.find(x=>x.id===kind);
 if(!room||!definition)throw new PlannerError('Choose a room and an available layout.');
 const bounds=rectBounds(room),roomWalls=source.walls.filter(w=>edgeWall(room,w));
 const margin=Math.max(75,...roomWalls.map(w=>w.thickness/2))+1;
 const clearance=source.openings.filter(o=>o.kind==='door').map(o=>{
  const wall=source.walls.find(w=>w.id===o.wallId)!;return doorZone(source,wall,o.t,o.width);
 });
 const lookup=(id:string)=>{
  const type=catalogue.find(t=>t.id===id);
  if(!type)throw new PlannerError(`The ${id} fixture is missing from the catalogue.`);
  return type;
 };
 const create=(id:string,x:number,y:number,rotation:number,fixture?:'sink'|'hob'|'basin')=>{
  const type=lookup(id),variant={...clone(type.variants[0]),id:uid(),name:'Layout · '+type.name,fixed:false};
  delete variant.sku;delete variant.price;delete variant.currency;
  const item=makeItem(type,variant,{x,y});item.rotation=rotation;
  if(fixture)item.appearance={fixture} as Item['appearance'];
  return item;
 };
 // Generate in a local room frame, then rotate the complete arrangement to try all four walls.
 for(const turn of [0,1,2,3]){
  const W=turn%2?bounds.height:bounds.width,H=turn%2?bounds.width:bounds.height;
  const items:Item[]=[];
  const point=(x:number,y:number):Point=>turn===0?{x:bounds.x+x,y:bounds.y+y}:turn===1?{x:bounds.x+bounds.width-y,y:bounds.y+x}:turn===2?{x:bounds.x+bounds.width-x,y:bounds.y+bounds.height-y}:{x:bounds.x+y,y:bounds.y+bounds.height-x};
  const add=(id:string,x:number,y:number,angle=0,fixture?:'sink'|'hob'|'basin')=>{const q=point(x,y);items.push(create(id,q.x,q.y,(angle+turn*90)%360,fixture));};
  const dims=(id:string)=>lookup(id).variants[0];
  const row=(entries:{id:string;fixture?:'sink'|'hob'|'basin'}[],startX:number,top:boolean)=>{
   let x=startX;
   for(const entry of entries){const v=dims(entry.id);add(entry.id,x+v.width/2,top?margin+v.depth/2:H-margin-v.depth/2,top?0:180,entry.fixture);x+=v.width;}
   return x;
  };
  if(kind==='straight')row([{id:'kitchen-base'},{id:'sink-cabinet',fixture:'sink'},{id:'kitchen-base',fixture:'hob'},{id:'dishwasher'},{id:'home-fridge'}],margin,true);
  if(kind==='galley'){
   row([{id:'sink-cabinet',fixture:'sink'},{id:'dishwasher'},{id:'kitchen-base'}],margin,true);
   row([{id:'kitchen-base',fixture:'hob'},{id:'oven'},{id:'home-fridge'}],margin,false);
   if(H-2*margin-dims('kitchen-base').depth-dims('oven').depth<900)continue;
  }
  if(kind==='l-shaped'){
   const c=dims('kitchen-corner');add('kitchen-corner',margin+c.width/2,margin+c.depth/2);
   row([{id:'sink-cabinet',fixture:'sink'},{id:'kitchen-base',fixture:'hob'},{id:'home-fridge'}],margin+c.width,true);
   const base=dims('kitchen-base');add('kitchen-base',margin+base.depth/2,margin+c.depth+base.width/2,90);
  }
  if(kind==='compact-bath'){
   const shower=dims('shower'),vanity=dims('vanity'),toilet=dims('toilet');
   add('shower',margin+shower.width/2,margin+shower.depth/2);
   add('vanity',W-margin-vanity.width/2,margin+vanity.depth/2,0,'basin');
   add('toilet',W-margin-toilet.width/2,H-margin-toilet.depth/2,180);
  }
  const valid=items.every((i,k)=>corners(i).every(q=>inside(q,room.points))&&
   !source.walls.some(w=>objectTouchesWall(i,w))&&
   !source.items.some(o=>objectsOverlap(i,o))&&
   !items.slice(k+1).some(o=>objectsOverlap(i,o))&&
   !clearance.some(o=>objectsOverlap(i,o)));
  if(valid){const plan=clone(source);plan.items.push(...items);return {plan:validatePlan(plan),insertedIds:items.map(i=>i.id)};}
 }
 throw new PlannerError('This layout does not fit clear of walls, doors and existing objects. Try a larger or empty rectangular room.');
}
