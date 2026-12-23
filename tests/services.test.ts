import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,rectangle,makeItem,clone} from '../src/plan/model.ts';
import {catalogue} from '../src/plan/items/catalogue.ts';
import { validServicePoint, validClearance } from "../src/plan/service-schema.ts";
import { servicePosition, serviceOffset, clearancePolygon, clearanceConflicts } from "../src/plan/services.ts";
import { renderServicePoints, renderClearances } from "../src/rendering/svg/service-overlays.ts";
import type { ServicePoint } from "../src/plan/service-schema.ts";
import type { ClearanceItem } from "../src/plan/services.ts";

const fixture=()=>{const p=blank();rectangle(p,{x:0,y:0},{x:4000,y:4000},'Kitchen');return p;};
test('wall-attached utility positions follow wall edits and retain a measured offset',()=>{
 const p=fixture(),w=p.walls[0],s:ServicePoint={id:'s',kind:'water',x:1,y:2,note:'cold water',locked:false,visible:true,wallId:w.id,t:.25};
 assert(validServicePoint(s,p));assert.deepEqual(servicePosition(s,p),{x:1000,y:0});assert.equal(serviceOffset(s,p),1000);
 const n=clone(p);n.walls[0].b.x=6000;assert.deepEqual(servicePosition(s,n),{x:1500,y:0});assert.equal(serviceOffset(s,n),1500);
});
test('invalid utility and clearance data is rejected without affecting legacy projects',()=>{
 const p=fixture(),s:ServicePoint={id:'s',kind:'drain',x:500,y:500,note:'',locked:false,visible:true};
 assert(validServicePoint(s,p));for(const patch of [{kind:'gas'},{note:'x'.repeat(201)},{x:Infinity},{visible:'yes'},{wallId:'missing',t:.5},{t:.5},{extra:true}])assert.equal(validServicePoint({...s,...patch},p),false);
 for(const bad of [{enabled:true,depth:0},{enabled:true,depth:6000},{enabled:'yes',depth:500},{enabled:true,depth:500,extra:true}])assert.equal(validClearance(bad),false);
 assert(validClearance(undefined));assert(validClearance({enabled:true,depth:700}));
});
test('utility markers escape notes and hidden markers do not render',()=>{
 const p=fixture(),base:ServicePoint={id:'s',kind:'power',x:500,y:500,note:'<unsafe>',locked:true,visible:true};
 const svg=renderServicePoints({...p,services:[base,{...base,id:'hidden',visible:false}]});assert.match(svg,/&lt;unsafe&gt;/);assert.doesNotMatch(svg,/<unsafe>|hidden/);
});
test('rotated clearance polygons detect fixtures and door-swing conflicts without blocking placement',()=>{
 const p=fixture(),t=catalogue[0],i=makeItem(t,{...t.variants[0],width:600,depth:600},{x:1500,y:1500}) as ClearanceItem;
 i.clearance={enabled:true,depth:800};p.items=[i,makeItem(t,{...t.variants[0],width:400,depth:400},{x:1500,y:2300})];
 assert.equal(clearanceConflicts(p,i).items.length,1);i.rotation=90;assert.equal(clearanceConflicts(p,i).items.length,0);assert.equal(clearancePolygon(i).length,4);
 i.rotation=0;p.items.pop();const w=p.walls[0];p.openings=[{id:'door',wallId:w.id,t:.375,width:800,kind:'door',flip:false}];
 i.x=1500;i.y=300;i.rotation=0;assert.equal(clearanceConflicts(p,i).doors.length,1);assert.match(renderClearances(p),/Clearance conflict/);
 i.clearance.enabled=false;assert.equal(renderClearances(p),'');
});
