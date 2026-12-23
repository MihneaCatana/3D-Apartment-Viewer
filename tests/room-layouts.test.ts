import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,rectangle,clone,corners,inside,makeItem} from '../src/plan/model.ts';
import {catalogue} from '../src/plan/items/catalogue.ts';
import {objectsOverlap,objectTouchesWall} from '../src/plan/geometry/placement.ts';
import {buildRoomLayout,roomLayouts} from '../src/plan/templates/room-layouts.ts';

for(const layout of roomLayouts)test(`${layout.name} creates a complete editable, collision-free layout`,()=>{
 const p=blank('Home');rectangle(p,{x:0,y:0},{x:5000,y:5000},'Room');const before=JSON.stringify(p),result=buildRoomLayout(p,p.rooms[0].id,layout.id,catalogue);
 assert.equal(JSON.stringify(p),before);assert(result.insertedIds.length>=3);assert.equal(result.plan.items.length,result.insertedIds.length);
 for(let k=0;k<result.plan.items.length;k++){
  const i=result.plan.items[k];assert(corners(i).every(q=>inside(q,p.rooms[0].points)));assert(!p.walls.some(w=>objectTouchesWall(i,w)));assert(!result.plan.items.slice(k+1).some(o=>objectsOverlap(i,o)));assert.equal(i.variant.fixed,false);assert.equal(i.variant.price,undefined);
 }
 assert.deepEqual(JSON.parse(JSON.stringify(result.plan)),result.plan);
});
test('layout selection fails atomically when a room is too small or occupied',()=>{
 const small=blank('Home');rectangle(small,{x:0,y:0},{x:1000,y:1000},'Small');const before=JSON.stringify(small);assert.throws(()=>buildRoomLayout(small,small.rooms[0].id,'galley',catalogue),/does not fit/);assert.equal(JSON.stringify(small),before);
 const p=blank('Home');rectangle(p,{x:0,y:0},{x:5000,y:5000},'Full');const t=catalogue.find(t=>t.id==='table')!;p.items=[makeItem(t,{...t.variants[0],width:4800,depth:4800},{x:2500,y:2500})];const original=JSON.stringify(p);assert.throws(()=>buildRoomLayout(p,p.rooms[0].id,'straight',catalogue),/does not fit/);assert.equal(JSON.stringify(p),original);
});
test('the generator tries another wall when a door would be blocked',()=>{
 const p=blank('Home');rectangle(p,{x:0,y:0},{x:5000,y:5000},'Room');p.openings=[{id:'door',wallId:p.walls[0].id,t:.5,width:900,kind:'door',flip:false}];const n=buildRoomLayout(p,p.rooms[0].id,'straight',catalogue).plan;
 assert(n.items.every(i=>!objectsOverlap(i,{...clone(i),id:'door-zone',x:2500,y:0,rotation:0,variant:{...i.variant,width:1000,depth:1600}})));
 assert.deepEqual(n.openings,p.openings);
});
