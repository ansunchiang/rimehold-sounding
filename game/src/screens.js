import { SORTIES, sortieById } from './sorties.js';

const controlCard=`
  <div class="controls-card">
    <span><kbd>W S</kbd> / <kbd>↑ ↓</kbd> Pitch trim · <kbd>T</kbd> level</span>
    <span><kbd>A D</kbd> / <kbd>← →</kbd> Bank · <kbd>Q E</kbd> rudder</span>
    <span><kbd>Shift Ctrl</kbd> / <kbd>+ −</kbd> Power</span>
    <span><kbd>F</kbd> flaps · <kbd>G</kbd> skis · <kbd>B</kbd> brakes</span>
    <span><kbd>H</kbd> anti-ice · <kbd>Space</kbd> release</span>
    <span><kbd>C</kbd> view · drag look · scroll power</span>
    <span><kbd>Esc</kbd> pause · <kbd>R</kbd> restart</span>
    <span><kbd>M</kbd> sound</span>
  </div>`;

function button(action,text,secondary=false) {
  return '<button class="button'+(secondary?' secondary':'')+'" data-action="'+action+'">'+text+'</button>';
}

export function createScreens(actions,records) {
  const root=document.getElementById('screen');
  root.addEventListener('click',event=>{
    const target=event.target.closest('[data-action]');
    if(target){actions(target.dataset.action);target.blur();}
  });
  function render(cls,html){root.className='open '+cls;root.innerHTML=html;}
  function close(){root.className='';root.innerHTML='';}
  function title() {
    const completed=Object.keys(records).filter(id=>id!=='free').length;
    const cards=SORTIES.slice(0,4).map(sortie=>{
      const record=records[sortie.id];
      return '<button data-action="brief-'+sortie.id+'" class="sortie'+(record?' completed':'')+'">'+
        '<span class="index">'+(record?'✓ ':'')+'SORTIE '+sortie.number+(record?' · '+record.score+' PTS':'')+'</span>'+
        '<strong>'+sortie.name+'</strong><small>'+sortie.short+'</small></button>';
    }).join('');
    render('title-screen',`<div class="title-content">
      <div class="eyebrow">✳ Rimehold Station / Air Operations</div>
      <h1>RIMEHOLD<span>SOUNDING</span></h1>
      <p class="lead">Fly the Fulmar FS-4 above a glacial plateau at polar twilight. Read the wind, sample the air and bring the survey skis home.</p>
      <div class="board-label">SORTIE BOARD <span style="color:#89d8d5">${completed}/4 LOGGED</span></div>
      <div class="sortie-board">${cards}</div>
      <div class="title-actions">${button('brief-free','Free flight · strip 36',true)}${completed===4?button('campaign','Campaign log'):''}</div>
      ${controlCard}
    </div>`);
  }
  function briefing(id) {
    const sortie=sortieById(id);
    render('modal-screen',`<div class="modal">
      <div class="eyebrow">FLIGHT BRIEFING · SORTIE ${sortie.number}</div>
      <h2>${sortie.name}</h2><p>${sortie.briefing}</p>
      <ul class="brief-list">${sortie.instructions.map(line=>'<li>'+line+'</li>').join('')}</ul>
      <div class="actions">${button('launch-'+id,'Fly sortie')}${button('board','Sortie board',true)}</div>
    </div>`);
  }
  function pause() {
    render('modal-screen',`<div class="modal">
      <div class="eyebrow">FLIGHT SUSPENDED</div>
      <h2>Paused</h2><p>Flight time, ice buildup and fuel drain are held.</p>
      <div style="margin-top:18px">${controlCard}</div>
      <div class="actions">${button('resume','Resume')}${button('restart','Restart',true)}${button('board','Sortie board',true)}</div>
    </div>`);
  }
  function result(tracker) {
    const report=tracker.report;
    if(!report)return;
    const next=SORTIES.findIndex(s=>s.id===tracker.id)+1;
    const all=SORTIES.slice(0,4).every(s=>records[s.id]);
    const canNext=report.success&&next>0&&next<4;
    const reportTitle=report.success?(tracker.id==='landing'?'Return complete':'Sortie complete'):'Flight failed';
    const metric=report.precision!==null?'<div><span>Drop error</span><b>'+report.precision+' m</b></div>':
      '<div><span>'+ (report.landing?'Touchdown':'Result') +'</span><b style="font-size:17px">'+report.quality+'</b></div>';
    render('result-screen',`<div class="result-card ${report.success?'':'failure'}">
      <div class="eyebrow">${report.success?'✓ FLIGHT LOGGED':'✕ FLIGHT REPORT'}</div>
      <h2>${reportTitle}</h2>
      <p>${report.success?tracker.definition.name+' · '+report.quality:report.cause}</p>
      <div class="result-data">
        ${metric}<div><span>Fuel left</span><b>${report.fuel}%</b></div>
        <div><span>Icing</span><b>${report.ice}%</b></div>
        <div><span>Damage</span><b>${report.damage}%</b></div>
      </div>
      <div class="result-score"><span>SORTIE SCORE</span><strong>${report.score.toLocaleString('en-US')}</strong></div>
      <div class="actions">${all&&report.success?button('campaign','Campaign log'):
        canNext?button('brief-'+SORTIES[next].id,'Next sortie'):
        button('restart','Fly again')}${button('board','Board',true)}</div>
    </div>`);
  }
  function campaign() {
    const flights=SORTIES.slice(0,4);
    const sum=flights.reduce((total,s)=>total+(records[s.id]?.score||0),0);
    render('modal-screen',`<div class="modal">
      <div class="eyebrow">RIMEHOLD FLIGHT OPERATIONS</div>
      <h2>Campaign log</h2><p>${flights.every(s=>records[s.id])?'All four survey objectives logged. The plateau is mapped, the radiosonde has arrived and your aircraft is home.':'Continue the remaining objectives from the sortie board.'}</p>
      <div class="result-data">${flights.map(s=>'<div><span>'+s.name+'</span><b>'+(records[s.id]?records[s.id].score+' pts':'Awaiting')+'</b></div>').join('')}</div>
      <div class="result-score"><span>TOTAL FLIGHT SCORE</span><strong>${sum.toLocaleString('en-US')}</strong></div>
      <div class="actions">${button('board','Sortie board')}${button('brief-free','Free flight',true)}</div>
    </div>`);
  }
  return {title,briefing,pause,result,campaign,close};
}
