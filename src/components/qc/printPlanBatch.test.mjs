import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preparePrintPlans } from './printPlanBatch.js';

test('in theo IPC: mỗi PDF chỉ đọc một lần, xử lý song song tối đa hai nguồn, dùng chung ảnh', async () => {
  const files = ['A','A','B','C','B','A'].map(url => ({url,name:url}));
  const calls=[], progress=[], revoked=[];
  let active=0,max=0;
  const result=await preparePrintPlans(files,async f=>{
    calls.push(f.url); active++;max=Math.max(max,active);
    await new Promise(resolve=>setTimeout(resolve,5));
    active--;
    return [{src:'data:image/jpeg;base64,'+f.url, W:1200, H:800}];
  }, { createUrl: src=>'blob:'+src, revokeUrl: url=>revoked.push(url), toBlob:async src=>src, onProgress:(a,b)=>progress.push([a,b]) });
  assert.deepEqual(calls,['A','B','C']);
  assert.equal(max,2);assert.equal(result.byUrl.get('A')[0].src,'blob:data:image/jpeg;base64,A');
  assert.equal(result.byUrl.get('A')[0].W,1200);
  assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);
  result.dispose(); result.dispose(); assert.equal(revoked.length,3);
});

test('không treo cửa sổ nếu PDF hỏng hoặc chờ mãi; bản tốt vẫn còn', async () => {
  const files=['hang','bad','ok'].map(url=>({url,name:url+'.pdf'}));
  const result=await preparePrintPlans(files, f=>f.url==='hang' ? new Promise(()=>{}) :
     f.url==='bad' ? Promise.reject(Error('HTTP 404')) : [{src:'/ok.png'}], {timeoutMs:25});
  assert.deepEqual(result.failed.sort(),['bad.pdf','hang.pdf']);
  assert.deepEqual(result.byUrl.get('ok'),[{src:'/ok.png'}]);
  assert.deepEqual(result.byUrl.get('hang'),[]);
});
