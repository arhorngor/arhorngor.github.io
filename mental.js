'use strict';
window.Mental=(()=>{
 const labels=['穩定','心流','分心','失控'], tones=['#137559','#995011','#996400','#ac3842'];
 const reasons=['同組球友','等待過久','上一桿失誤','成績壓力','想耍帥','急於追回','想太多','疲勞／飢餓','缺乏鬥志','天氣','桿弟','噪音','其他'];
 const hints=['他不是你的員工。看自己的落點。','輪到你，再進入節奏。','上一球已經結束了。','只打眼前這球。','左邊安全區也很帥。','不用一桿全追回來。','相信身體，看見球路。','吃顆糖，喝口水。','這洞跟我比 Bogey。'];
 function draw(){
  const bar=document.getElementById('mind'),m=round.mental;
  bar.innerHTML=m?.on?labels.map((l,i)=>`<button style="--tone:${tones[i]}" aria-pressed="${m.state===i}">${l}</button>`).join('')+`<button ${m.active?'':'disabled'}>恢復</button><button aria-label="心態設定">•••</button>`:'<button>＋ 啟用心態記錄 · 只在變化時按</button>';
  [...bar.children].forEach((b,i)=>b.onclick=()=>{
   if(unsaved)return;
   const a=round.mental??={state:0,events:[]};
   if(!a.on){a.on=true;a.state=0}
   else if(i===5)return settings(a);
   else if(i>=2&&i<4){
    if(!a.active)a.active=a.events.push({why:[]});
    a.state=i;
   }else{
    if(a.active)a.events[a.active-1].done=true;
    a.active=0;a.state=i===4?0:i;
   }
   save(false,true);draw();
   if(a.active)settings(a);
   else if(i===4)tip('回來了！看見下一球的球路。');
  });
 }
 function tip(t){
  document.getElementById('mindTip')?.remove();
  const el=document.createElement('div');el.id='mindTip';el.textContent='Hana · '+t;
  el.style.cssText='position:fixed;top:12%;left:50%;transform:translateX(-50%);width:max-content;max-width:94%;padding:12px;background:#073665;color:white;border-radius:12px;pointer-events:none;z-index:999;font-size:13px';
  document.body.append(el);setTimeout(()=>el.remove(),2600);
 }
 function settings(m){
  const e=m.events[m.active-1];
  modalBody.innerHTML='<h3>心態 · '+labels[m.state]+'</h3><p>跨洞沿用。回到穩定或心流也算恢復。</p>'+
   (e?'<p>干擾原因（可複選）</p><div class="putts">'+reasons.map((s,i)=>`<button data-why="${i}" style="min-height:44px">${s}</button>`).join('')+'</div>':'')+
   '<button class="close" id="mindDone">繼續記桿</button><button id="pauseMind" style="width:100%;min-height:44px">暫停心態記錄</button>';
  modal.classList.add('show');
  modalBody.querySelectorAll('[data-why]').forEach((b,i)=>{
   function paint(){b.style.background=e.why.includes(i)?'#137559':'#edf3f7';b.style.color=e.why.includes(i)?'white':'#073665'}
   paint();b.onclick=()=>{e.why=e.why.includes(i)?e.why.filter(k=>k!==i):e.why.concat(i);paint();save(false,true)};
  });
  document.getElementById('mindDone').onclick=()=>{modal.classList.remove('show');if(e)tip(hints[e.why.at(-1)]||'深呼吸，選好落點。')};
  document.getElementById('pauseMind').onclick=()=>{modal.classList.remove('show');m.on=false;m.active=0;save(false,true);draw()};
 }
 function report(r){
  if(!r.mental?.events)return '';
  const rows=labels.map(()=>({n:0,p:0,bad:0,marked:0,newGood:0,newBad:0,oldGood:0,oldBad:0}));
  const events=r.mental.events.map(e=>({...e,n:0})),counts=reasons.map(()=>0);
  let timeline='';
  r.roundSlots.forEach((s,i)=>{
   let dots='',prev;
   for(const x of s.shots){
    if(RoundCore.penalty(x)){if(prev)prev.p+=RoundCore.penalty(x);continue}
    prev=null;
    if(!RoundSwing.eligible(x))continue;
    const k=x.focus;
    if(!Number.isInteger(k)||!rows[k]){dots+='· ';continue}
    prev=rows[k];prev.n++;
    if(events[x.episode-1])events[x.episode-1].n++;
    const t=RoundSwing.tag(x);if(t){prev[t]++;prev.marked++;if(t.endsWith('Bad'))prev.bad++}
    dots+=`<span style="color:${tones[k]}">${labels[k][0]} </span>`;
   }
   if(dots)timeline+='<div>第 '+(i+1)+' 洞　'+dots+'</div>';
  });
  const done=events.filter(e=>e.done),n=rows.reduce((v,a)=>v+a.n,0);
  events.forEach(e=>reasons.forEach((_,i)=>{if(e.why.includes(i))counts[i]++}));
  const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
  const ranking=reasons.map((s,i)=>[s,counts[i]]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x.join(' × ')).join('、');
  return `<div class="section">心理素質 · Mental Game</div><div class="box" style="font-size:12px;line-height:1.9">
  <b>穩定率 ${pct(rows[0].n+rows[1].n,n)}　恢復率 ${pct(done.length,events.length)}　平均 ${done.length?(done.reduce((v,e)=>v+e.n,0)/done.length).toFixed(1):'—'} 桿恢復</b>
  <div>已記 ${n} 桿（穩定含心流） · 恢復 ${done.length}/${events.length} 次</div>
  <div>只平均已恢復事件，含 0 桿。排除罰桿、OK 球。</div>
  <table style="width:100%;text-align:center;font-size:11px"><tr><th>心態</th><th>桿數</th><th>新成功</th><th>舊成功</th><th>壞球率</th><th>罰桿</th></tr>
  ${rows.map((a,i)=>`<tr><th style="color:${tones[i]}">${labels[i]}</th><td>${a.n}</td><td>${pct(a.newGood,a.newGood+a.newBad)}</td><td>${pct(a.oldGood,a.oldGood+a.oldBad)}</td><td>${pct(a.bad,a.marked)}</td><td>${a.p}</td></tr>`).join('')}</table>
  成敗只計已標記動作，罰桿歸前一擊。<br>干擾來源　${ranking||'—'}
  <details><summary style="padding:7px 0">逐桿心態（本場洞序，· 未記）</summary>${timeline}</details></div>`;
 }
 return {draw,report};
})();
