'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {recordScopeMode,scopeGroups,planZones,axisNames as g8Axes,zoneName as g8Name} from './scopeGeometry';
import { PLAN_PRINT_CSS, planCaption, planOverlayHtml, planPages } from './floorPlans';
import { emptyScope, scopeZones, scopeSvg, planSource, exportScopePdf, isOpenScopeZone, scopeZoneId, LIGHT_PRESETS } from './scopeGeometry';


const btn = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40';
const field = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';

const canUseScope = (record, mode) => recordScopeMode(record) === mode;

export default function ScopeWorkspace({ currentId, records, block, info, onSave, onClose, eligibleForScope = canUseScope }) {
  const zoneName = id => id.startsWith('outside-') ? axisNames[Number(id.slice(8))] : g8Name(id);
  const {tang:floor,cong:work,ngay:date,scope:initialScope}=info;
  const [mode,setMode] = useState(info.loai);
  const [drafts,setDrafts] = useState({});
  const fallbackScope = useMemo(() => initialScope || {...emptyScope(block),...(info.outside?{groups:['outside']}:{})},[initialScope,block,info.outside]);
  const startingScope = info.scopesByMode?.[mode] || fallbackScope;
  const scope = drafts[mode] || startingScope;
  const setScope = update => setDrafts(prev => ({...prev,[mode]:update(prev[mode] || startingScope)}));
  const zones = planZones(block,mode);
  const axisNames = block==='G8'?g8Axes:block==='G9'?g8Axes.map(x=>x.replace(/\bC/g,'D')):zones.outside.map((_,i)=>'Mặt ngoài '+(i+1));
  const [pg,setPg] = useState(null);
  const [error,setError] = useState('');
  const [mono,setMono] = useState(false);
  const [zoom,setZoom] = useState(100);
  const [editing,setEditing] = useState(false);
  const [showAdvanced,setShowAdvanced] = useState(false);
  const [points,setPoints] = useState([]);
  const [replaceId,setReplaceId] = useState('');
  const [chosen,setChosen] = useState('');
  const [paper,setPaper] = useState('A3');
  const [busy,setBusy] = useState(false);

  // Mỗi loại Light giữ một bản nháp riêng khi chuyển qua lại.
  const active = useMemo(() => ({...scope,mode,groups:scopeGroups({...scope,mode})}),[scope,mode]);
  const presets = block ? (LIGHT_PRESETS[mode] || []).filter(p => p.groups.every(g => zones[g]?.length)) : [];
  const list = useMemo(() => scopeZones(block,active),[block,active]);
  useEffect(() => {
    let cancelled = false;
    setPg(null); setError('');
    const url = planSource(block);
    planPages({url,name:block+'.pdf',type:'application/pdf'}).then(p => { if (!cancelled) setPg(p[0]); }).catch(e => {if (!cancelled) setError(e.message);});
    return () => { cancelled = true; };
  },[block]);

  const toggle = id => {
    if (editing || !id || id.startsWith('custom-')) return;
    setScope(s => ({...s,skip:(s.skip || []).includes(id) ? s.skip.filter(x => x !== id) : [...(s.skip || []),id]}));
  };
  const selectPreset = preset => {
    setScope(prev=>({...prev,groups:[...preset.groups]}));
    setChosen('');
  };
  const group = g => {
    setScope(prev=>{
      const groups = scopeGroups({...prev,mode});
      return {...prev,groups:groups.includes(g) ? groups.filter(x=>x!==g) : [...groups,g]};
    });
    setChosen('');
  };
  const [targets,setTargets] = useState(null);
  const eligible = records.filter(r => eligibleForScope(r,mode,active));
  const groupLabel = mode === 'tran' ? 'Dầm, trần' : 'Tường';
  const save = () => setTargets(eligible.some(r=>r.id===currentId) ? [currentId] : []);
  const minPoints = replaceId && isOpenScopeZone(replaceId.split('-')[0],mode) ? 2 : 3;
  const finish = () => {
    if (points.length < minPoints) return;
    setScope(s => {
      const custom = {...s.custom};
      const skip = [...(s.skip || [])];
      if (replaceId.startsWith('custom-')) {
        // Vùng tùy chỉnh của Light trần có thể bắt nguồn từ phạm vi tường.
        const index = Number(replaceId.slice(7));
        const walls = custom.tuong || [];
        const target = index < walls.length ? 'tuong' : 'tran';
        const at = target === 'tuong' ? index : index-walls.length;
        custom[target] = (custom[target] || []).map((p,i)=>i===at?points:p);
      } else {
        if (replaceId) return {...s,edits:{...s.edits,[replaceId]:points}};
        custom[mode] = [...(custom[mode] || []),points];
      }
      return {...s,custom,skip};
    });
    setPoints([]); setEditing(false); setReplaceId(''); setChosen('');
  };
  const addPoint = e => {
    if (!editing) return;
    const r=e.currentTarget.getBoundingClientRect();
    setPoints(p => [...p,[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]]);
  };
  const exportPdf = async (print = false) => {
    const viewer = print ? window.open('','_blank') : null;
    setBusy(true); setError('');
    try {
      const bytes=await exportScopePdf(block,active,{
        floor,work,date,tvgs:info.tvgs,bce:info.bce,
        caption:planCaption(info), titleLayout:pg?.fields,
      },paper);
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      if (viewer) viewer.location.href=url;
      else { const a=document.createElement('a'); a.href=url; a.download=block+'-T'+floor+'-'+mode+'-'+paper+'.pdf'; a.click(); }
      setTimeout(() => URL.revokeObjectURL(url),30000);
    } catch(e) { setError(e.message || 'Không xuất được PDF'); }
    finally {setBusy(false);}
  };

  return <section className="flex min-h-0 flex-col gap-3 bg-slate-50 p-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-indigo-600">QSS · Hồ sơ nghiệm thu</div>
          <h1 className="text-2xl font-bold">Phạm vi mặt bằng</h1>
        </div>
        <div role="group" aria-label="Loại phạm vi" className="flex shrink-0 gap-1">{[['tuong','Tường'],['tran','Light trần']].map(([m,t])=><button key={m} type="button" aria-pressed={mode===m} className={mode===m ? 'rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white' : btn} onClick={()=>{setMode(m);setChosen('');setReplaceId('');setPoints([]);setEditing(false);}}>{t}</button>)}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{onClose && <button className={btn} onClick={onClose}>Đóng</button>}
      <div role="group" aria-label="Khổ giấy ngang" className="flex items-center gap-1">
        {['A3','A4'].map(size=><button type="button" key={size} disabled={busy} aria-pressed={paper===size}
          className={paper===size?'rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white':btn}
          onClick={()=>setPaper(size)}>{size}</button>)}
      </div>
      <button type="button" className={btn} disabled={editing} aria-expanded={showAdvanced} aria-controls="qc-scope-advanced"
        onClick={()=>setShowAdvanced(open=>!open)}>{showAdvanced?'Ẩn tùy chỉnh':'Tùy chỉnh'}</button>
      <button className={btn} disabled={busy || !pg || !list.length} onClick={()=>exportPdf(true)}>In {paper}</button>
      <button className={btn} disabled={!pg || editing} onClick={save}>Lưu phạm vi</button>
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={busy || !pg || !list.length} onClick={()=>exportPdf(false)}>{busy ? 'Đang xuất…' : 'Xuất PDF '+paper+' ngang'}</button></div>
    </header>
    {presets.length > 0 && <div role="group" aria-label={mode==='tran' ? 'Bộ Light trần' : 'Bộ Light tường'} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Bộ Light:</span>
      {presets.map(preset=>{
        const selected = active.groups.length===preset.groups.length && preset.groups.every(g=>active.groups.includes(g));
        return <button key={preset.id} type="button" disabled={editing} aria-pressed={selected} onClick={()=>selectPreset(preset)}
          className={selected ? 'rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-40' : btn}>{preset.label}</button>;
      })}
    </div>}
    {showAdvanced && <div id="qc-scope-advanced" className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
      {block && <>{[['rooms','Căn hộ'],['hall','Hành lang'],['pkt','PKT'],['ctb','CTB'],['wc','Trần WC'],['loggia','Lô gia / ban công'],['outside','Ngoài nhà']].filter(([g])=>scopeGroups({mode,groups:[g]}).length>0 && (g!=='loggia' || zones.loggia.length)).map(([g,t])=><label key={g} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={active.groups.includes(g)} disabled={editing} onChange={()=>group(g)}/>{t}</label>)}
      <span className="text-xs text-slate-500">{mode==='tuong' && 'PKT gồm P. Nước và P. Điện. '}CTB gồm thang A và B. Bấm từng vùng để chọn hoặc bỏ.</span></>}
      {block && active.groups.includes('outside') && <details className="rounded-lg bg-slate-50 p-2 text-xs" style={{maxWidth:'100%'}}>
        <summary className="cursor-pointer font-semibold text-indigo-700">
          Chọn trục ngoài nhà ({list.filter(z=>z.id.startsWith('outside-')).length}/{axisNames.length} đoạn)
        </summary>
        <div className="mt-2 flex items-center gap-3">
        {[true,false].map(all=><button key={String(all)} className={btn} onClick={()=>setScope(s=>({...s,skip:[...s.skip.filter(id=>!id.startsWith('outside-')),...(all?[]:axisNames.map((_,i)=>'outside-'+i))]}))}>{all?'Chọn hết trục':'Bỏ hết trục'}</button>)}</div>
        <div style={{display:'grid',width:'min(1100px, 75vw)',maxWidth:'100%',gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))',gap:6,marginTop:8,maxHeight:180,overflowY:'auto'}}>
        {axisNames.map((name,i)=><label key={name}><input type="checkbox" disabled={editing} checked={!scope.skip.includes('outside-'+i)} onChange={()=>toggle('outside-'+i)}/> {name}</label>)}</div>
      </details>}
      {!editing && list.length > 0 && <><select className={field} value={chosen} onChange={e=>setChosen(e.target.value)}>
        <option value="">Chọn vùng cần sửa</option>{list.map(z=><option key={z.id} value={z.id}>{zoneName(z.id)}</option>)}
      </select><button className={btn} disabled={!chosen} onClick={()=>{setReplaceId(chosen);setPoints([]);setEditing(true);}}>Vẽ lại đường bao</button></>}
      <button className={btn} onClick={()=>{setEditing(!editing);setPoints([]);setReplaceId('');}}>{editing ? 'Hủy vẽ' : 'Vẽ vùng thủ công'}</button>
      {editing && <><button className={btn} disabled={points.length<minPoints} onClick={finish}>Hoàn tất vùng</button><button className={btn} onClick={()=>setPoints(p=>p.slice(0,-1))}>Bỏ điểm</button></>}
      {(scope.custom?.[mode] || []).length>0 && <button className={btn} onClick={()=>setScope(s=>({...s,custom:{...s.custom,[mode]:(s.custom?.[mode] || []).slice(0,-1)}}))}>Xóa vùng vẽ cuối</button>}
      <label className="ml-auto flex items-center gap-1 text-sm"><input type="checkbox" checked={mono} onChange={e=>setMono(e.target.checked)}/>Xem nét in</label>
      <button className={btn} onClick={()=>setZoom(z=>Math.max(50,z-25))}>−</button><span className="text-xs">{zoom}%</span><button className={btn} onClick={()=>setZoom(z=>Math.min(250,z+25))}>+</button>
    </div>}
    <p className="text-xs text-amber-800">{block} · Tọa độ thử nghiệm, cần rà soát trước khi in.</p>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="min-h-64 overflow-auto rounded-xl border border-slate-300 bg-slate-200 p-3">
      {!pg ? <p className="p-4 text-sm">Đang tải mặt bằng…</p> :
      <div className="relative mx-auto bg-white shadow" style={{width: 'max(600px, '+zoom+'%)',aspectRatio:pg.W+'/'+pg.H,cursor:editing?'crosshair':'default'}} onClick={addPoint}>
        <img src={pg.src} alt={'Mặt bằng '+block} className="absolute inset-0 h-full w-full" style={mono ? {filter:"grayscale(1)"} : undefined} draggable={false}/>
        <style>{PLAN_PRINT_CSS}</style>
        <div className="pointer-events-none absolute inset-0" style={{containerType:'inline-size'}} dangerouslySetInnerHTML={{__html:planOverlayHtml(pg,{...info,scope:null})}}/>
        <div dangerouslySetInnerHTML={{__html:scopeSvg(block,active,mono)}}/>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 2000 1414.286" preserveAspectRatio="none" style={{pointerEvents:editing?'none':'auto'}}>
          {block && !editing && Object.keys(zones).flatMap(g=>(zones[g] || []).map((a,i)=>{
            if (!(active.groups || []).includes(g)) return null;
            const id=scopeZoneId(g,i,mode), p=[];
            for(let j=0;j<a.length;j+=2) p.push((a[j]+380)+','+(a[j+1]+490));
            const Shape=isOpenScopeZone(g,mode)?'polyline':'polygon';
            return <Shape key={id} style={{cursor:'pointer',pointerEvents:Shape==='polyline'?'stroke':'all'}} points={scope.edits?.[id]?.map(([x,y])=>x*2000+','+y*1414.286).join(' ') || p.join(' ')} fill={Shape==="polyline"?"none":(scope.skip || []).includes(id)?'rgba(255,150,0,.12)':'transparent'} stroke={scope.skip.includes(id)?"#f59e0b55":"transparent"} strokeWidth="9" onClick={e=>{e.stopPropagation();toggle(id);}}><title>{zoneName(id)}</title></Shape>;
          }))}
          {points.length>0 && <polyline points={points.map(([x,y])=>x*2000+','+y*1414.286).join(' ')} fill="rgba(0,100,255,.1)" stroke="#2563eb" strokeWidth="3"/>}
        </svg>
      </div>}
    </div>
    {targets && <dialog ref={el=>{if(el && !el.open) el.showModal();}}
      onCancel={()=>setTargets(null)} aria-labelledby="apply-scope-title"
      className="rounded-xl bg-white p-4 shadow-xl" style={{margin:'auto',width:'min(640px,94vw)'}}>
      <h2 id="apply-scope-title" className="text-lg font-bold">Áp dụng phạm vi cho bộ hồ sơ nào?</h2>
      <p className="my-2 text-sm text-slate-600">Khối {block} · {groupLabel} · Chỉ các bộ được tích sẽ thay đổi.</p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} disabled={!eligible.length}
          onClick={()=>setTargets(eligible.map(r=>r.id))}>Áp dụng cho toàn bộ {groupLabel} ({eligible.length} bộ)</button>
        <button type="button" className={btn} disabled={!targets.length} onClick={()=>setTargets([])}>Bỏ chọn hết</button>
      </div>
      {!eligible.length && <p className="text-sm">Khối {block} chưa có bộ hồ sơ {groupLabel} phù hợp.</p>}
      <div className="overflow-auto rounded-lg border border-slate-200" style={{maxHeight:'52vh'}}>
        {[...eligible].sort((a,b)=>Number(b.id===currentId)-Number(a.id===currentId)).map(r=>{
          const checked=targets.includes(r.id);
          return <label key={r.id} className={'flex cursor-pointer items-start gap-3 border-b p-3 text-sm '+(checked?'bg-indigo-50':'bg-white')}>
            <input type="checkbox" checked={checked} className="mt-1" onChange={()=>setTargets(prev=>prev.includes(r.id)?prev.filter(id=>id!==r.id):[...prev,r.id])}/>
            <span><b>{r.stt} · Tầng {r.tang} · {r.ipc || 'Chưa có IPC'} {r.id===currentId && '· Đang mở'}</b>
              <span className="block">{r.tenCongViec} · {r.cauKien}</span>
              <span className="block text-xs text-slate-500">{r.soPhieu} · NT {r.ngayNghiemThu?.split('-').reverse().join('/') || '—'}</span>
            </span>
          </label>;
        })}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={btn} onClick={()=>setTargets(null)}>Hủy</button>
        <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          disabled={!targets.length} onClick={()=>onSave({...active,block},targets)}>Xác nhận áp dụng cho {targets.length} bộ</button>
      </div>
    </dialog>}
  </section>;
}
