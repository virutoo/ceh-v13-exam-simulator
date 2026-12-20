import { score, stats } from './engine.mjs'

const pct = (n,d) => d ? Math.round(n*1000/d)/10+'%' : '—'
const date = ms => new Date(ms).toLocaleString()
const elapsed = s => Math.max(0, s.end - s.start)
function duration(ms) {
  const sec = Math.round(ms/1000)
  return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60]
    .map(n=>String(n).padStart(2,'0')).join(':')
}

function groups(questions, history, key) {
  const map = new Map()
  for (const q of questions.values()) {
    const label = q[key]
    if (!map.has(label)) map.set(label,{label,total:0,seen:new Set(),n:0,right:0,skip:0})
    map.get(label).total++
  }
  for (const s of history) for (const id of s.ids) {
    const q = questions.get(id), row = map.get(q[key])
    if (!s.answers[id]) { row.skip++; continue }
    row.seen.add(id)
    row.n++
    if (s.answers[id] === q.correct_answer) row.right++
  }
  return [...map.values()]
}

function trend(history, bank) {
  const data = history.slice(-12).map(s=>score(bank,s))
  const bars = data.map(({correct,incorrect},i)=>{
    const height = 100*correct/(correct+incorrect||1)
    return `<rect x="${i*30+3}" y="${100-height}" width="24" height="${height}" rx="2" fill="var(--accent)"/>`
  })
  return `<section class="card"><h2>Recent accuracy</h2>
    <p>Last ${data.length} sessions, oldest first. The chart excludes skipped answers.</p>
    <svg viewBox="0 0 360 104" width="100%" style="max-height:180px" aria-hidden="true">
      <path d="M0 0H360 M0 50H360 M0 100H360" stroke="var(--line)" fill="none"/>${bars.join('')}</svg>
    <p>${data.map(s=>pct(s.correct,s.correct+s.incorrect)).join(' → ')}</p></section>`
}

export function reports({bank,state,session:s,page,go,setup,bookmark,feedback,esc,root}) {
  const questions = new Map(bank.questions.map(q=>[q.id,q]))
  const {history} = state
  const {byId,weak} = stats(bank,state)
  const due = bank.questions.filter(q=>byId[q.id]?.due && byId[q.id].due<=Date.now())
    .sort((a,b)=>byId[a.id].due-byId[b.id].due)
  const $ = selector=>root.querySelector(selector)
  function breakdown(key,title,sessions) {
    const all = page==='Analytics'
    const rows = groups(questions,sessions,key).filter(r=>r.n+r.skip || (all && key!=='topic'))
    const body = rows.map(r=>`<tr>
      <th scope="row" style="text-align:left;overflow-wrap:anywhere">${esc(key==='module'?r.label+' · '+bank.modules[r.label]:r.label)}</th>
      <td>${r.right} / ${all?r.n:r.n+r.skip}</td>
      <td>${pct(r.right,all?r.n:r.n+r.skip)}</td>
      <td>${all?r.seen.size+' / '+r.total:r.skip}</td></tr>`).join('')
    return `<details class="card" ${key==='difficulty'?'open':''}><summary>${title}</summary>
      <div style="overflow:auto;max-height:420px"><table><thead><tr><th>Group</th>
      <th>Correct / ${all?'attempts':'total'}</th><th>${all?'Accuracy':'Score'}</th>
      <th>${all?'Coverage':'Skipped'}</th></tr></thead><tbody>${body}</tbody></table></div></details>`
  }
  function breakdowns(sessions) {
    return breakdown('module','Module performance',sessions)+breakdown('difficulty','Difficulty performance',sessions)+breakdown('topic','Topic performance',sessions)
  }
  if (page==='Revision') {
    const scheduled = Object.values(byId).filter(row=>row.due)
    const today = new Date().setHours(0,0,0,0)
    const overdue = due.filter(q=>byId[q.id].due<today)
    const upcoming = scheduled.filter(row=>row.due>Date.now()).sort((a,b)=>a.due-b.due)
    root.innerHTML = `<div class="stack"><h1>Revision</h1>
      <section class="card"><h2>${due.length} due now</h2>
      <p>${due.length-overdue.length} due today · ${overdue.length} overdue · ${upcoming.length} scheduled later</p>
      ${upcoming.length?'<p>Next review '+date(upcoming[0].due)+'</p>':''}
      <p>Answer questions and submit a session to schedule reviews. Incorrect answers are due immediately. Consecutive correct answers schedule reviews after 1, 3, 7, 14 and then 30 days.</p>
      <div class="row"><button class="primary" id="revise" ${due.length?'':'disabled'}>Start revision</button>
      <button id="late" ${overdue.length?'':'disabled'}>Overdue only</button></div></section>
      ${due.map(q=>`<article class="card"><div class="muted">${q.id} · ${byId[q.id].due<today?'Overdue':'Due'} · ${date(byId[q.id].due)}</div>
      <h3>${esc(q.topic)}</h3><p>${esc(q.question)}</p>
      <button data-id="${q.id}">Practice question</button></article>`).join('')}</div>`
    $('#revise').onclick=()=>setup('Revision',due.map(q=>q.id))
    $('#late').onclick=()=>setup('Revision',overdue.map(q=>q.id))
    root.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>setup('Revision',[b.dataset.id]))
    return
  }
  if (page==='Analytics') {
    if (!history.length) {
      root.innerHTML='<h1>Analytics</h1><div class="card">Submit a session to see your first score, study time and coverage.</div>'
      return
    }
    const topics=groups(questions,history,'topic').filter(r=>r.n>=3).sort((a,b)=>a.right/a.n-b.right/b.n)
    function list(rows) {
      return rows.map(r=>`<p>${esc(r.label)} · ${r.right}/${r.n} (${pct(r.right,r.n)})</p>`).join('')||'<p>More attempts needed</p>'
    }
    const recent = history.slice().reverse().map((item,i)=>{
      const x = score(bank,item)
      return `<div class="row"><button data-session="${history.length-1-i}">${esc(item.mode)} · ${Number(x.percent.toFixed(2))}%</button>
        <span>${date(item.end)} · ${duration(elapsed(item))} · ${x.correct}/${item.ids.length} correct</span></div>`
    }).join('')
    const attempted = Object.values(byId).filter(row=>row.attempts)
    root.innerHTML=`<div class="stack"><h1>Analytics</h1>
      <div class="grid"><section class="card"><h2>Study summary</h2>
      <p>${duration(history.reduce((t,x)=>t+elapsed(x),0))} elapsed · ${history.length} sessions</p>
      <p>${attempted.length} / ${questions.size} unique questions answered</p>
      <p>${due.length} due · ${attempted.length-due.length} up to date</p>
      <button id="schedule">Revision schedule</button></section>${trend(history,bank)}</div>
      <div class="grid"><section class="card"><h2>Weakest topics</h2>${list(topics.filter(r=>weak.includes(r.label)).slice(0,5))}</section>
      <section class="card"><h2>Strongest topics</h2>${list(topics.filter(r=>!weak.includes(r.label)).reverse().slice(0,5))}</section></div>
      <p class="muted">Rankings require three attempts. Below 70% counts as weak. Coverage counts distinct questions answered. Scores include skips, accuracy excludes them.</p>
      ${breakdowns(history)}
      <section class="card"><h2>Score history</h2><div class="stack">${recent}</div></section></div>`
    $('#schedule').onclick=()=>go('Revision')
    root.querySelectorAll('[data-session]').forEach(b=>b.onclick=()=>go('Results',history[b.dataset.session]))
    return
  }
  if (!s) { go('Analytics'); return }
  const x = score(bank,s)
  const filters = {
    All:()=>true,
    Correct:id=>s.answers[id]===questions.get(id).correct_answer,
    Incorrect:id=>!!s.answers[id] && s.answers[id]!==questions.get(id).correct_answer,
    Unanswered:id=>!s.answers[id],
    Flagged:id=>s.flags.includes(id),
    Bookmarked:id=>state.bookmarks.includes(id)
  }
  root.innerHTML=`<div class="stack"><h1>Results</h1>
    <div class="grid"><section class="card"><div class="muted">${esc(s.mode)} · ${date(s.end)}</div>
    <h2>${Number(x.percent.toFixed(2))}% · Target ${x.correct*100>=s.target*s.ids.length?'met':'missed'} (${s.target}%)</h2>
    <p>${s.ids.length} questions · ${x.correct} correct · ${x.incorrect} incorrect · ${x.unanswered} unanswered · ${s.flags.length} flagged</p>
    <p>Skipped questions count toward your total.</p></section>
    <section class="card"><h2>${duration(elapsed(s))} elapsed</h2>
    <p>${(elapsed(s)/s.ids.length/1000).toFixed(1)} seconds per question</p>
    <button id="retry" ${x.incorrect?'':'disabled'}>Retry incorrect</button></section></div>
    ${breakdowns([s])}
    <div class="row"><h2>Answer review</h2><select id="reviewFilter" aria-label="Review filter">
    ${Object.keys(filters).map(label=>'<option>'+label+'</option>').join('')}</select></div>
    <div id="reviews" class="stack"></div></div>`
  $('#retry').onclick=()=>setup('Retry',s.ids.filter(filters.Incorrect))
  function review(){
    const ids = s.ids.filter(filters[$('#reviewFilter').value])
    $('#reviews').innerHTML= `<span role="status">${ids.length} questions</span>`+ids.map(id=>{
      const q = questions.get(id)
      const result = filters.Correct(id)?'Correct':filters.Incorrect(id)?'Incorrect':'Unanswered'
      return `<section class="card"><div class="row"><strong>#${s.ids.indexOf(id)+1} · ${id} · ${result}${filters.Flagged(id)?' · Flagged':''}</strong>
      <button data-mark="${id}" aria-pressed="${filters.Bookmarked(id)}">${filters.Bookmarked(id)?'Remove bookmark':'Bookmark'}</button></div>
      <h3>${esc(q.question)}</h3>${feedback(q,s)}</section>`
    }).join('')
    root.querySelectorAll('[data-mark]').forEach(b=>b.onclick=()=>{
      bookmark(b.dataset.mark)
      const marked = filters.Bookmarked(b.dataset.mark)
      if ($('#reviewFilter').value==='Bookmarked') review()
      else {
        b.textContent=marked?'Remove bookmark':'Bookmark'
        b.setAttribute('aria-pressed',String(marked))
      }
    })
  }
  $('#reviewFilter').onchange=review
  review()
}
