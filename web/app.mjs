import {icon,art} from './art.mjs'
import {select,createSession,remaining,finish,score,stats,option} from './engine.mjs'
import {fresh,load,save,parse} from './storage.mjs'
import {reports} from './reports.mjs'
const $=s=>document.querySelector(s), root=$('main')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const btn=(label,action,cls='',extra='')=>`<button class="${cls}" data-act="${esc(action)}" ${extra}>${label}</button>`
const levels=['Easy','Medium','Hard']
const pages=['Dashboard','Modules','Practice','Full mock','Analytics','Revision','Bookmarks','Search','Settings']
let bank,state,lookup,blocked=false,page,actions={},context
function warn(e){$('#notice').textContent=e}
function persist(){
 if(blocked)return
 try{save(state);warn('')}catch{warn('Unable to save locally. Export progress in Settings before leaving.')}
}
function theme(){document.documentElement.dataset.theme=state.settings.theme}
function shell(){
 theme()
 $('aside').innerHTML=`<div class="brand"><b>${icon('shield')}</b><div>CEH v13<small>Exam Simulator</small></div></div>
 <nav>${pages.map((p,i)=> (['Workspace','','','','Insights','','','','Preferences'][i]?`<small>${i===0?'Workspace':i===4?'Insights':'Preferences'}</small>`:'')+btn(icon(p==='Full mock'?'Exam':p)+(p==='Full mock'?'Mock exam':p),p,p===page?'active':'')).join('')}</nav>
 <div class="foot">${icon('shield')} Offline simulator<br>Unofficial practice</div>`
 $('header').innerHTML=`${btn(icon('menu'),'menu','mobile','aria-label="Menu"')}<strong>${esc(page)}</strong><span class="spacer"></span><small class="online">Local only</small>${btn(icon('sun'),'theme','','aria-label="Toggle theme" title="Toggle theme"')}`
}
function go(p,arg){
 if(p==='Results' && state.active?.feedback==='end'){
   go('Dashboard')
   warn('Submit the active exam before opening answer reviews.')
   return
 }
 page=p;context=arg;actions={};root.innerHTML='';document.body.classList.remove('open');shell()
 if(p==='Dashboard')dashboard()
 else if(p==='Modules')modules()
 else if(p==='Practice')practice()
 else if(p==='Full mock')return setup(p)
 else if(p==='Search'||p==='Bookmarks')search()
 else if(p==='Settings')settings()
 else if(p==='Session')exam()
 else reports({bank,state,session:arg,page,go,setup,bookmark,feedback,esc,root})
 root.focus({preventScroll:true});scrollTo(0,0)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 const a=b.dataset.act
 if(a==='menu')document.body.classList.toggle('open')
 else if(a==='theme'){
   state.settings.theme=state.settings.theme==='dark'?'light':'dark'
   if(page==='Settings')$('select[name=theme]').value=state.settings.theme
   theme();persist()
 }
 else if(pages.includes(a))go(a)
 else if(a.startsWith('setup:'))setup(a.slice(6))
 else if(a.startsWith('module:'))setup('Module practice',null,a.slice(7))
 else if(a.startsWith('history:'))go('Results',state.history[+a.slice(8)])
 else if(a==='resume')go('Session')
 else if(Object.hasOwn(actions,a))actions[a]()
})
function toggle(list,x){list.includes(x)?list.splice(list.indexOf(x),1):list.push(x)}
function bookmark(id){toggle(state.bookmarks,id);persist()}
const rate=(n,d)=>d?Math.round(n/d*100)+'%':'&mdash;'
const sum=(arr,f)=>arr.reduce((n,r)=>n+f(r),0)
function moduleList(byId,compact=false){
 return Object.keys(bank.modules).sort().slice(0,compact?4:undefined).map(m=>{
 const items=bank.questions.filter(q=>q.module===m),records=items.map(q=>byId[q.id]).filter(Boolean)
 const a=sum(records,r=>r.attempts),c=sum(records,r=>r.correct),n=records.length
 return `<div class="${compact?'module':'card stack'}"><div class="row"><span class="badge">${m}</span><strong>${esc(bank.modules[m])}</strong></div>
 <progress max="${items.length}" value="${n}" aria-label="Module ${m} coverage"></progress>
 <small>${n} / ${items.length} attempted &middot; ${rate(c,a)} accuracy &middot; ${rate(n*(c/(a||1)),items.length)} mastery</small>
 ${compact?'':btn('Practice module '+icon('arrow'),'module:'+m)}</div>`
 }).join('')
}
function dashboard(){
 const {byId,weak}=stats(bank,state),records=Object.values(byId),n=records.length,a=sum(records,r=>r.attempts),c=sum(records,r=>r.correct)
 const due=records.filter(r=>r.due<=Date.now()).length
 const completed=Object.keys(bank.modules).filter(m=>bank.moduleIndex[m].every(id=>byId[id])).length
 const hist=state.history,days=new Set(hist.map(s=>new Date(s.end).toDateString())),date=new Date()
 let streak=0
 if(!days.has(date.toDateString()))date.setDate(date.getDate()-1)
 while(days.has(date.toDateString())){streak++;date.setDate(date.getDate()-1)}
 const minutes=Math.floor(sum(hist,s=>s.end-s.start)/60000)
 root.innerHTML=`<div class="stack">
 <section class="hero">${art()}<div class="copy"><div class="eyebrow">CEH V13 &nbsp; / &nbsp; PRACTICE LAB</div>
 <h1>${state.active?'Continue your session':n?'Welcome back':'Ready to practice?'}</h1>
 <p>${state.active?esc(state.active.mode)+' &middot; Question '+(state.active.index+1)+' of '+state.active.ids.length:bank.questions.length.toLocaleString('en-US')+' question'+(bank.questions.length===1?'':'s')+' across '+Object.keys(bank.modules).length+' module'+(Object.keys(bank.modules).length===1?'':'s')+'. Study at your own pace.'}</p>
 <div class="row">${state.active?btn('Resume session '+icon('arrow'),'resume','primary'):btn(icon('Practice')+'Quick practice','setup:Quick practice','primary')+btn(icon('Exam')+'Mock exam','Full mock')}</div></div></section>
 <div class="stats">${[['Modules completed',completed+'<small> / '+Object.keys(bank.modules).length+'</small>',n+(n===1?' unique question attempted':' unique questions attempted'),'Modules'],['Overall accuracy',rate(c,a),c+' correct / '+(a-c)+' incorrect','target'],['Study streak',streak+'<small> '+(streak===1?'day':'days')+'</small>',a+(a===1?' answer attempt':' answer attempts'),'fire'],['Study time',Math.floor(minutes/60)+'<small> h </small>'+minutes%60+'<small> min</small>',hist.length+(hist.length===1?' session completed':' sessions completed'),'clock']].map(([title,value,note,i])=>`<div class="card metric"><div class="row">${icon(i)}${title}</div><b>${value}</b><small>${note}</small></div>`).join('')}</div>
 <div class="columns"><section class="card"><div class="row"><h2>Module progress</h2><span class="spacer"></span>${btn('View all '+icon('arrow'),'Modules','link')}</div>${moduleList(byId,true)}</section>
 <div class="stack"><section class="card"><h2>Study queue</h2>${[['Revision','Due for revision',due,'Revision'],['Bookmarks','Bookmarked',state.bookmarks.length,'Bookmarks'],['target','Weak topics',weak.length,'setup:Weak areas']].map(([i,t,v,act])=>btn(icon(i)+t+'<span class="spacer"></span>'+v+icon('arrow'),act,'queue')).join('')}</section>
 <section class="card"><h2>Recent results</h2>${hist.length?hist.slice(-3).reverse().map(s=>btn(esc(s.mode)+'<span class="spacer"></span>'+Math.round(score(bank,s).percent)+'%','history:'+hist.indexOf(s),'queue')).join(''):'<p>Complete a session to see your scores here.</p>'}</section></div></div>
 <section class="card"><h2>Difficulty performance</h2><div class="grid">${levels.map(l=>{const rs=bank.questions.filter(q=>q.difficulty===l&&byId[q.id]).map(q=>byId[q.id]);return `<p>${l} &middot; ${rate(sum(rs,r=>r.correct),sum(rs,r=>r.attempts))}</p>`}).join('')}</div>
 <p>Weak topics &middot; ${weak.map(esc).join(', ')||'No topics below threshold yet.'}</p></section></div>`
}
function modules(){root.innerHTML=`<h1>Practice by module</h1><p>Choose a module to start. Mastery estimates combine coverage and accuracy.</p><div class="grid">${moduleList(stats(bank,state).byId)}</div>`}
function practice(){
 root.innerHTML=`<h1>Choose a session</h1><div class="grid">${Object.entries({'Quick practice':'Start a short session','Study':'Immediate explanations and sources','Module practice':'Focus on one curriculum module','Full mock':'Timed practice with deferred feedback','Custom exam':'Combine modules, topics and filters','Weak areas':'Topics below 70% over 3+ attempts','Incorrect answers':'Revisit mistakes by date','Bookmarked':'Practice saved questions','Revision':'Questions due now'}).map(([m,t])=>btn(`<strong>${m}</strong><small>${t}</small>`,'setup:'+m,'card tile')).join('')}</div>`
}
const check=(name,label,on=false,v='yes')=>`<label class="check"><input type="checkbox" name="${name}" value="${esc(v)}" ${on?'checked':''}>${esc(label)}</label>`
const num=(name,label,v,min,max)=>`<label>${label}<input type="number" name="${name}" min="${min}" max="${max}" value="${v}" required></label>`
function defaults(s,m=''){
 return `<div class="grid">${num('count','Questions',s.count,1,1000)}${num('minutes','Minutes'+(m==='Full mock'?'':' (0 for untimed)'),s.minutes,m==='Full mock'?1:0,10080)}${num('target','Practice target (%)',s.target,0,100)}
 <label>Feedback<select name="feedback" ${['Full mock','Study'].includes(m)?'disabled':''}><option value="immediate">After each answer</option><option value="end" ${s.feedback==='end'?'selected':''}>After submission</option></select></label></div>
 <div class="row"><strong>Difficulty</strong>${levels.map(l=>check('difficulty',l,s.difficulty.includes(l),l)).join('')}</div>
 <div class="row">${m==='Full mock'?'Randomized across modules':check('random','Random question order',s.random)}${check('shuffle','Shuffle options',s.shuffle)}</div>`
}
function read(form){
 const d=new FormData(form)
 return {count:+d.get('count'),minutes:+d.get('minutes'),target:+d.get('target'),feedback:form.elements.feedback.value,difficulty:d.getAll('difficulty'),random:d.has('random'),shuffle:d.has('shuffle')}
}
function setup(mode,ids,module){
 if(state.active){go('Dashboard');warn('Resume and submit your current session before starting another.');return}
 page=mode;shell();actions={};document.body.classList.remove('open')
 const mock=mode==='Full mock',single=mode==='Module practice',s={...state.settings}
 if(mock)Object.assign(s,{count:Math.min(125,bank.questions.length),minutes:240,feedback:'end',difficulty:levels})
 if(mode==='Study')s.feedback='immediate'
 if(mode==='Custom exam')s.feedback='end'
 if(ids||['Revision','Bookmarked','Weak areas','Incorrect answers'].includes(mode))s.difficulty=levels
 if(mode==='Bookmarked')s.count=Math.min(s.count,state.bookmarks.length||1)
 if(ids)s.count=ids.length||1
 root.innerHTML=`<h1>${esc(mode)}</h1><p>${mock?'Unofficial practice simulation. Answers are revealed after submission.':mode==='Weak areas'?'Includes topics below 70% accuracy with at least three attempts.':'Immediate feedback locks each answer. Deferred feedback allows changes.'} Timers continue while away.</p>
 <form class="card stack">${mode==='Quick practice'?`<div class="row">Presets ${[...new Set([10,20,25,50].map(n=>Math.min(n,bank.questions.length)))].map(n=>`<button type="button" data-n="${n}">${n}</button>`).join('')}</div>`:''}
 ${defaults(s,mode)}
 ${mock?`<details><summary>Exact difficulty mix (optional)</summary>${check('mix','Require these counts')}<div class="grid">${levels.map((l,i)=>num(l,l,[37,63,25][i],0,1000)).join('')}</div></details>`:ids?'':`
 ${single?`<label>Module<select name="modules">${Object.keys(bank.modules).sort().map(k=>`<option value="${k}" ${k===module?'selected':''}>${k} &middot; ${esc(bank.modules[k])}</option>`).join('')}</select></label>`:`<details><summary>Modules (all by default)</summary><div class="scroll">${Object.keys(bank.modules).sort().map(k=>check('modules',k+' '+bank.modules[k],false,k)).join('')}</div></details>`}
 <details><summary>Topics (all by default)</summary><div class="scroll" id="topics"></div></details>
 <div class="row">${check('unseen','Unseen only')}${check('incorrect','Previously incorrect',mode==='Incorrect answers')}${check('bookmarked','Bookmarked only',mode==='Bookmarked')}
 <label>Mistakes within<select name="days"><option value="0">Any time</option><option value="1">24 hours</option><option value="7">7 days</option><option value="30">30 days</option></select></label></div>`}
 <div class="row"><output aria-live="polite"></output><span class="spacer"></span><button class="primary">Start session ${icon('arrow')}</button></div></form>`
 const form=$('form'),f=form.elements
 function update(start=false,refresh=false){
 let d=new FormData(form),modules=d.getAll('modules')
 if(refresh&&$('#topics')){
 const topics=new Set(bank.questions.filter(q=>!modules.length||modules.includes(q.module)).map(q=>q.topic))
 $('#topics').innerHTML=[...topics].sort().map(t=>check('topics',t,d.getAll('topics').includes(t),t)).join('')
 d=new FormData(form)
 }
 const cfg={...read(form),mode,modules,topics:d.getAll('topics'),unseen:d.has('unseen'),incorrect:d.has('incorrect')||+d.get('days')>0,days:+d.get('days'),bookmarked:d.has('bookmarked'),weak:mode==='Weak areas',due:mode==='Revision'}
 let pool=select(bank,state,cfg).filter(q=>!ids||ids.includes(q.id))
 if(!cfg.difficulty.length)pool=[]
 let available=pool.length,error=''
 if(d.has('mix')){
 const amounts=levels.map(l=>+d.get(l))
 pool=levels.flatMap((l,i)=>pool.filter(q=>q.difficulty===l).slice(0,amounts[i]))
 if(sum(amounts,x=>x)!==cfg.count||pool.length!==cfg.count)error='Check mix totals and availability.'
 else pool=shuffleMixed(pool)
 }
 if(refresh&&available&&cfg.count>available&&!mock)f.count.value=cfg.count=available
 if(!available||cfg.count>available)error='Adjust count or filters.'
 $('output').textContent=available+' available. '+error
 $('form button.primary').disabled=!!error
 if(start&&!error&&!state.active){state.active=createSession(pool.slice(0,cfg.count),cfg);persist();go('Session')}
 }
 form.oninput=e=>{
   if(e.target.name==='days'&&+e.target.value)f.incorrect.checked=true
   if(e.target.name==='incorrect'&&!e.target.checked)f.days.value='0'
   update(false,e.target.name==='modules')
 }
 form.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{f.count.value=b.dataset.n;update()})
 form.onsubmit=e=>{e.preventDefault();update(true)}
 update(false,true);root.focus({preventScroll:true});scrollTo(0,0)
}
import {shuffle as shuffleMixed} from './engine.mjs'
function search(){
 const saved=page==='Bookmarks'
 root.innerHTML=`<h1>${page}</h1><div class="stack">${saved?btn('Practice bookmarks','setup:Bookmarked','primary'):''}<input aria-label="Search questions" placeholder="Search by ID, question, topic, objective, difficulty or module"><output></output><div id="matches" class="stack"></div></div>`
 let limit=25
 function show(){
 const term=$('main input').value.toLowerCase()
 const list=bank.questions.filter(q=>(!saved||state.bookmarks.includes(q.id))&&[q.id,q.question,q.topic,q.learning_objective,q.difficulty,bank.modules[q.module],'Module '+q.module].join(' ').toLowerCase().includes(term))
 $('output').textContent=list.length+' questions'
 $('#matches').innerHTML=list.slice(0,limit).map(q=>`<section class="card"><small>${esc(q.id+' / '+q.difficulty+' / '+q.topic)}</small><p>${esc(q.question)}</p><div class="row">${btn(state.bookmarks.includes(q.id)?'Remove bookmark':'Bookmark','b'+q.id)}${state.active?'':btn('Study','s'+q.id)}</div></section>`).join('')+(list.length>limit?btn('More questions','more'):'')
 for(const q of list.slice(0,limit)){actions['b'+q.id]=()=>{bookmark(q.id);show()};actions['s'+q.id]=()=>setup('Study',[q.id])}
 }
 actions.more=()=>{limit+=25;show()};$('main input').oninput=()=>{limit=25;show()};show()
}
function feedback(q,s){
 return `<div class="stack">${s.orders[q.id].map((l,i)=>{
 const o=option(q,l)
 return `<div class="reason ${o.correct?'right':s.answers[q.id]===l?'wrong':''}"><strong>${'ABCD'[i]}. ${esc(o.text)} ${s.answers[q.id]===l?'(Your answer)':''}</strong><p>${esc(o.explanation)}</p></div>`
 }).join('')}<strong>${esc(q.explanation)}</strong><small>${[q.source,...q.additional_sources||[]].filter(Boolean).map(x=>`${esc(x.filename)} &middot; PDF page ${esc(x.page)}`).join('<br>')}</small></div>`
}
function submit(){
 const s=finish(state);if(s){persist();go('Results',s)}
}
function tick(){
 const s=state.active
 if(!s?.deadline)return
 const t=Math.ceil(remaining(s)/1000)
 if(!t)return submit()
 const el=$('#timer')
 if(el)el.textContent=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function exam(){
 const s=state.active
 if(!s)return go('Dashboard')
 if(!remaining(s))return submit()
 const {ids,index:i,answers:a,flags}=s,id=ids[i],q=lookup.get(id),show=s.feedback==='immediate',locked=show&&a[id],n=ids.length,left=n-Object.keys(a).length
 function move(j){if(j<0||j>=n)return;s.index=j;persist();exam();root.focus({preventScroll:true});scrollTo(0,0)}
 function choose(l){if(locked)return;if(!remaining(s))return submit();a[id]=l;persist();exam()}
 actions={next:()=>move(i+1),prev:()=>move(i-1),mark:()=>{bookmark(id);exam()},flag:()=>{toggle(flags,id);persist();exam()},submit:()=>{if(confirm(`Submit this session? ${left} unanswered. Unanswered questions score zero.`))submit()},skip:()=>{for(let k=1;k<=n;k++)if(!a[ids[(i+k)%n]])return move((i+k)%n)}}
 root.innerHTML=`<div class="row"><h2>${esc(s.mode)}</h2><span class="spacer"></span><strong id="timer">${s.deadline?'':'Untimed'}</strong>${btn('Submit','submit','primary')}</div>
 <progress value="${n-left}" max="${n}" aria-label="Answered"></progress>
 <div class="columns"><section class="card stack"><div class="row"><strong>Question ${i+1} / ${n}</strong><span class="badge">${esc(q.difficulty)}</span><span class="spacer"></span>
 ${btn(icon('Bookmarks')+(state.bookmarks.includes(id)?'Saved':'Bookmark'),'mark') }${btn(icon('flag')+(flags.includes(id)?'Flagged':'Flag'),'flag')}</div>
 <small>${esc(q.module+' / '+bank.modules[q.module])}</small><h2>${esc(q.question)}</h2>
 ${s.orders[id].map((l,j)=>{
 actions['answer'+j]=()=>choose(l)
 return btn(`<span class="badge">${'ABCD'[j]}</span><span>${esc(option(q,l).text)}</span>`, 'answer'+j,'choice '+(a[id]===l?'chosen':''),`aria-pressed="${a[id]===l}" ${locked?'disabled':''}`)
 }).join('')}
 <div class="row">${btn('Previous','prev','',i?'':'disabled')}<span class="spacer"></span>${btn('Next '+icon('arrow'),'next','primary',i===n-1?'disabled':'')}</div>
 ${locked?`<h2 role="status">${a[id]===q.correct_answer?'Correct':'Incorrect'}</h2>${feedback(q,s)}`:''}</section>
 <section class="card stack"><h2>Question navigator</h2><small>${left} unanswered &middot; ${flags.length} flagged</small>
 <div class="navigator">${ids.map((x,j)=>{
 actions['jump'+j]=()=>move(j)
 const status=!a[x]?'':!show?'answered':a[x]===lookup.get(x).correct_answer?'correct':'incorrect'
 return btn((j+1)+(flags.includes(x)?'&#9873;':'')+({'answered':'&bull;',correct:'&#10003;',incorrect:'&times;'}[status]||''),'jump'+j,status+(i===j?' current':''),`aria-label="Question ${j+1} ${status||'unanswered'} ${flags.includes(x)?'flagged':''}" ${i===j?'aria-current="step"':''}`)
 }).join('')}</div>${btn('Next unanswered','skip','',left?'':'disabled')}<small>Outline = current &middot; &#9873; flagged &middot; ${show?'&#10003; correct / &times; incorrect':'&bull; answered'}</small>
 ${state.settings.keys?'<small>1-4 answer / arrows move / F flag / B bookmark</small>':''}</section></div>`
 const nav=$('.navigator'),current=$('.navigator .current')
 nav.scrollTop=current.getBoundingClientRect().top-nav.getBoundingClientRect().top-nav.clientHeight/2
 tick()
}
document.addEventListener('keydown',e=>{
 if(page!=='Session'||!state.settings.keys||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest('input,textarea,select,button,[contenteditable]'))return
 const a={ArrowLeft:'prev',ArrowRight:'next',f:'flag',b:'mark'}[e.key]||(/^[1-4]$/.test(e.key)?'answer'+(+e.key-1):null)
 if(a){e.preventDefault();actions[a]()}
})
function download(text){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download='CEH-progress-'+Date.now()+'.json'
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function settings(){
 const s=state.settings
 root.innerHTML=`<div class="stack"><h1>Settings</h1><form class="card stack"><h2>Practice defaults</h2>${defaults(s)}
 ${check('keys','Enable keyboard shortcuts',s.keys)}
 <label>Theme<select name="theme"><option value="dark">Dark</option><option value="light" ${s.theme==='light'?'selected':''}>Light</option></select></label>
 <button class="primary">Save settings</button><output></output></form>
 <section class="card stack"><h2>Local progress</h2><small>Saved in this browser on this address. Back up before switching browsers or clearing site data. Import replaces your current sessions and preferences.</small>
 <div class="row">${btn('Export progress','export')}${btn('Reset progress','reset')}</div><label>Import file<input id="import" type="file" accept=".json"></label></section></div>`
 $('form').onsubmit=e=>{
 e.preventDefault()
 const v=read(e.target)
 if(!v.difficulty.length){$('output').textContent='Select at least one difficulty.';return}
 state.settings={...v,theme:e.target.elements.theme.value,keys:e.target.elements.keys.checked}
 theme();persist();$('output').textContent='Settings applied.'
 }
 function replace(next){
 save(next);state=next;blocked=false;warn('');go('Dashboard');tick()
 }
 actions.export=()=>{try{download(blocked?localStorage.getItem('ceh.progress')||JSON.stringify(state):JSON.stringify(state))}catch{download(JSON.stringify(state))}}
 actions.reset=()=>{if(confirm('Erase all local sessions, bookmarks and preferences?'))try{replace(fresh(bank))}catch{warn('Cannot reset local storage.')}}
 $('#import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
 if(file.size>12000000)throw Error('Backup exceeds 12 MB.')
 const next=parse(await file.text(),bank)
 if(confirm(`Import ${next.history.length} completed sessions, ${next.bookmarks.length} bookmarks, ${next.active?1:0} active session and ${next.settings.theme} preferences? Replace all existing progress?`))replace(next)
 }catch(err){warn('Import failed. Current progress preserved. '+err.message)}
 e.target.value=''
 }
}
async function boot(){
 const res=await fetch('./bank.json')
 if(!res.ok)throw Error('Bank unavailable')
 bank=await res.json()
 lookup=new Map(bank.questions.map(q=>[q.id,q]))
 if(!bank.version||!lookup.size||lookup.size!==bank.questions.length||bank.questions.some(q=>!/^M[0-9]{2}-[0-9]{3}$/.test(q.id)||q.options.length!==4||q.option_explanations.length!==4||!['A','B','C','D'].includes(q.correct_answer)))throw Error('Invalid bank')
 try{state=load(bank)}catch(e){
 blocked=true;state=fresh(bank);warn('Saved progress unavailable. Writes disabled. Export the existing data or restore a compatible backup in Settings. '+e.message)
 }
 go('Dashboard');tick();setInterval(tick,500);document.addEventListener('visibilitychange',tick)
 window.addEventListener('storage',e=>{if(e.key==='ceh.progress'||!e.key){blocked=true;warn('Progress changed in another tab. Reload before continuing. Saving disabled.')}})
}
boot().catch(e=>{root.textContent='Unable to load the simulator. Check your JSON file and restart the local server. '+e.message})
