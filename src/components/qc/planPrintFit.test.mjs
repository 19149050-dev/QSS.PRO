import { test } from 'node:test';
import assert from 'node:assert/strict';
import { A4_PLAN_MM, planInkBounds, planPrintGeometry, coverPrintBounds } from './planPrintFit.js';

function drawing(width, height) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const put = (x,y) => data.fill(0,4*(y*width+x),4*(y*width+x)+3);
  const rectangle = (l,t,r,b) => {
    for (let x=l; x<=r; x++) { put(x,t); put(x,b); }
    for (let y=t; y<=b; y++) { put(l,y); put(r,y); }
  };
  return {data,put,rectangle};
}

test('fit the big frame on the three bundled A3-to-A4 kinds, without stretching', () => {
  const {data,rectangle}=drawing(1000,707);
  rectangle(0,0,999,706);
  rectangle(64,18,981,688);
  const bounds=planInkBounds(data,1000,707,true);
  assert(bounds[0]>.05&&bounds[0]<.065);
  assert(bounds[2]>.981&&bounds[2]<.99);
  const crop=planPrintGeometry(1191,842,bounds);
  assert(crop.turn);
  assert.equal(crop.height,A4_PLAN_MM.width - A4_PLAN_MM.edge*2);
  assert(crop.width < A4_PLAN_MM.height && crop.width > 270);
  assert(Math.abs(crop.sourceWidth / crop.sourceHeight - 1191/842) < 1e-12);
});

test('crop only white margins and retain meaningful artwork outside a frame', () => {
  const {data,rectangle,put}=drawing(1000,707);
  rectangle(0,0,999,706);
  rectangle(64,18,981,688);
  put(27,10); // Stamp outside the content rectangle; do not drop it.
  const bounds=planInkBounds(data,1000,707,true);
  assert(bounds[0]<=.027&&bounds[1]<=10/707);
  const safe=planInkBounds(data,1000,707,false);
  assert.deepEqual(safe,[0,0,1,1]);
});

test('portrait pages remain upright; text and scope can expand proposed crop', () => {
  const bounds = coverPrintBounds([.06,.04,.96,.96],[.03,.02,.92,.98]);
  assert.deepEqual(bounds,[.03,.02,.96,.98]);
  const fit=planPrintGeometry(595,842,bounds);
  assert(!fit.turn);
  assert(fit.width <= A4_PLAN_MM.width - 2*A4_PLAN_MM.edge);
  assert(fit.height <= A4_PLAN_MM.height - 2*A4_PLAN_MM.edge);
  assert(Math.abs(fit.sourceWidth/fit.sourceHeight - 595/842) < 1e-12);
});

test('blank or malformed canvas does not zoom to a dot', () => {
  const {data,put}=drawing(100,100);
  assert.deepEqual(planInkBounds(data,100,100),[0,0,1,1]);
  put(40,32);
  assert.deepEqual(planInkBounds(data,100,100),[0,0,1,1]);
  assert.deepEqual(planInkBounds(new Uint8Array(0),100,100),[0,0,1,1]);
});
