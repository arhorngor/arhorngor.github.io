/* Optional per-shot technique annotations. No scoring or storage schema changes. */
(function installSwing(root){
 'use strict';
 const C=root.RoundCore,labels=Object.freeze({newGood:'新動作・好',newBad:'新動作・壞',oldGood:'舊動作・好',oldBad:'舊動作・壞'}),short={newGood:'新好',newBad:'新壞',oldGood:'舊好',oldBad:'舊壞'},colors={newGood:'#24805c',newBad:'#b76b22',oldGood:'#426d9b',oldBad:'#be454a'},keys=Object.keys(labels);
 const valid=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(labels,k);
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const eligible=x=>!!x&&typeof x.club==='string'&&!C.penalty(x)&&!(x.club==='PT'&&x.putt==='OK');
 const tag=x=>eligible(x)&&valid(x.swingTransition)?x.swingTransition:null;
 const labelFor=x=>labels[tag(x)]||'';
 function setTag(x,k){
  if(!eligible(x)||(k!==null&&!valid(k)))return false;
  if(tag(x)===k&&!(k===null&&Object.prototype.hasOwnProperty.call(x,'swingTransition')))return false;
  if(k===null)delete x.swingTransition;else x.swingTransition=k;return true;
 }
 function count(){return {eligible:0,marked:0,unmarked:0,newGood:0,newBad:0,oldGood:0,oldBad:0};}
 function add(c,k){c.eligible++;if(k){c.marked++;c[k]++;}else c.unmarked++;}
 function summarize(raw){
  const r=C.normalize(raw),total=count(),clubs=new Map();let excluded=0;
  for(const slot of r.roundSlots)for(const x of slot.shots||[]){
   if(!eligible(x)){excluded++;continue;}
   const k=tag(x),row=clubs.get(x.club)||count();add(total,k);add(row,k);clubs.set(x.club,row);
  }
  return {...total,excluded,clubs:[...clubs].map(([club,c])=>({club,...c})).sort((a,b)=>b.marked-a.marked||b.eligible-a.eligible||a.club.localeCompare(b.club))};
 }
 const pct=(n,d)=>d?`${(100*n/d).toFixed(1)}%`:'—',newN=c=>c.newGood+c.newBad,oldN=c=>c.oldGood+c.oldBad;
 function gap(c){if(!newN(c)||!oldN(c))return '—';const n=(c.newGood/newN(c)-c.oldGood/oldN(c))*100;return (n>0?'+':'')+n.toFixed(1)+' 個百分點';}
 const timestamp=r=>{for(const v of [r.createdAt,r.finishedAt,r.date]){if(v!=null&&v!==''){const t=new Date(v).getTime();if(Number.isFinite(t))return t;}}return null;};
 function recent(entry,entries){
  const at=timestamp(entry.round),current={entry,stats:summarize(entry.round),at,current:true};
  if(at===null)return current.stats.marked?[current]:[];
  const candidates=(entries||[]).filter(e=>e.id!==entry.id&&e.round.status==='finished'&&!e.importConflict&&!(entry.round.id!=null&&e.round.id===entry.round.id)).map(e=>({entry:e,at:timestamp(e.round),current:false})).filter(x=>x.at!==null&&x.at<=at).sort((a,b)=>b.at-a.at);
  const seen=new Set(entry.round.id!=null?[entry.round.id]:[]),previous=[];
  for(const x of candidates){
   const id=x.entry.round.id;if(id!=null&&seen.has(id))continue;
   const stats=summarize(x.entry.round);if(!stats.marked)continue;
   if(id!=null)seen.add(id);
   previous.push({...x,stats});if(previous.length>=(current.stats.marked?5:6))break;
  }
  return [...previous,...(current.stats.marked?[current]:[])].sort((a,b)=>a.at-b.at||Number(a.current)-Number(b.current));
 }
 function buttonHTML(x,i){
  if(!eligible(x))return '';const k=tag(x);
  return `<button type="button" class="swing-tag ${k?'swing-'+k:''}" data-swing="${i}" aria-label="第${i+1}筆擊球動作：${k?labels[k]:'未標記'}">${k?short[k]:'動作＋'}</button>`;
 }
 function choiceHTML(x){
  const selected=tag(x);
  return `<p>依這一桿是否達成原先目的，自行判斷好壞。</p><div class="putts swing-choices">${keys.map(k=>`<button type="button" class="swing-${k}" data-swing-choice="${k}" aria-pressed="${selected===k}">${selected===k?'✓ ':''}${labels[k]}</button>`).join('')}</div>${selected?'<button class="close" id="clearSwing">清除標記</button>':''}<button class="close" id="close">返回／略過</button>`;
 }
 function analysisHTML(entry,entries){
  const s=summarize(entry.round),n=newN(s),o=oldN(s),tr=recent(entry,entries);
  const metrics=[['新動作使用率',pct(n,s.marked),`${n}/${s.marked} 桿`],['新動作成功率',pct(s.newGood,n),`${s.newGood}/${n} 桿`],['舊動作成功率',pct(s.oldGood,o),`${s.oldGood}/${o} 桿`],['舊動作失誤',String(s.oldBad),`占已標記 ${pct(s.oldBad,s.marked)}`]];
  const cell=x=>`<td style="padding:7px 3px;text-align:center;border-top:1px solid #e2e9ed">${x}</td>`,head=x=>`<th scope="col" style="padding:7px 3px;font-size:10px">${x}</th>`;
  const legend=keys.map(k=>`<div style="padding:8px 4px;background:#fff;border-radius:7px;text-align:center;color:${colors[k]}"><b style="font-size:19px;display:block">${s[k]}</b><span style="font-size:11px">${labels[k]}</span></div>`).join('');
  const stack=s.marked?`<div role="img" aria-label="${keys.map(k=>labels[k]+' '+s[k]+'桿').join('；')}" style="display:flex;height:12px;border-radius:6px;overflow:hidden;margin:10px 0">${keys.filter(k=>s[k]).map(k=>`<div style="width:${100*s[k]/s.marked}%;background:${colors[k]}"></div>`).join('')}</div>`:'';
  const clubRows=s.clubs.map(c=>`<tr><th scope="row" style="text-align:left;padding:7px 3px;border-top:1px solid #e2e9ed">${escape(c.club)}</th>${keys.map(k=>cell(c[k])).join('')}${cell(c.unmarked)}${cell(pct(c.newGood,newN(c)))}${cell(pct(c.oldGood,oldN(c)))}</tr>`).join('');
  const trendRows=tr.map(({entry:e,stats:t,at,current})=>`<tr><th scope="row" style="padding:8px 3px;text-align:left;border-top:1px solid #e2e9ed">${at===null?'日期未知':new Date(at).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric',timeZone:'Asia/Taipei'})} ${escape(e.round.course)}${current?'（本局）':''}</th>${cell(pct(newN(t),t.marked))}${cell(pct(t.newGood,newN(t)))}${cell(pct(t.oldBad,t.marked))}${cell(t.marked+'/'+t.eligible)}</tr>`).join('');
  return `<div class="section">動作轉換分析 · Swing Transition</div><section class="box" id="swingTransitionAnalysis"><p class="small" style="line-height:1.6;margin:0 0 8px">已標記 ${s.marked}/${s.eligible} 桿（${pct(s.marked,s.eligible)}）；未標記 ${s.unmarked} 桿。包含本場18個記分位置的所有已記錄擊球（含未完成洞），排除罰桿、OK 球及待確認位置。</p>${s.marked?'':'<p class="small">尚無動作標記；不推定為舊動作或失誤。</p>'}<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">${legend}</div>${stack}<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px">${metrics.map(([l,v,d])=>`<div style="background:#fff;border-radius:8px;padding:8px"><span class="small">${l}</span><b style="display:block;font-size:19px;color:#073665">${v}</b><span class="small">${d}</span></div>`).join('')}</div><p class="small">新舊動作成功率差距：<b>${gap(s)}</b>。使用率與失誤占比以已標記桿為分母；各成功率以該類新／舊動作為分母。舊動作打壞不等於已證明失誤原因。— 表示沒有樣本。</p><h4 style="font-size:12px;margin:14px 0 5px">各球桿動作表現</h4><div style="overflow-x:auto"><table style="width:100%;min-width:342px;border-collapse:collapse;font-size:11px"><thead><tr>${['球桿','新好','新壞','舊好','舊壞','未記','新成功率','舊成功率'].map(head).join('')}</tr></thead><tbody>${clubRows||'<tr><td colspan="8">尚無擊球紀錄</td></tr>'}</tbody></table></div><h4 style="font-size:12px;margin:14px 0 5px">最近六場動作趨勢</h4><p class="small">只列有標記的已結束球局及本局（最多六場）；歷史分析不列本局日期之後的球局。未記錄的舊球局不當作0%。</p><div style="overflow-x:auto"><table style="width:100%;min-width:310px;border-collapse:collapse;font-size:11px"><thead><tr>${['球局','新使用率','新成功率','舊失誤占比','標記/可記'].map(head).join('')}</tr></thead><tbody>${trendRows||'<tr><td colspan="5">尚無趨勢資料</td></tr>'}</tbody></table></div></section>`;
 }
 root.RoundSwing={labels,valid,eligible,tag,labelFor,setTag,summarize,pct,recent,buttonHTML,choiceHTML,analysisHTML};
 if(typeof module!=='undefined')module.exports=root.RoundSwing;
})(typeof window==='undefined'?globalThis:window);
