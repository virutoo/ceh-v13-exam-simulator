import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,save,load,parse} from '../web/storage.mjs'
import {option,select,score,stats,createSession,finish,remaining,shuffle} from '../web/engine.mjs'

// Generated identifiers and labels exercise the engine without a data file.
const codes = Array.from({length:20}, (_,i)=>String(i+1).padStart(2,'0'))
const bank = {
  version:'test',
  modules:Object.fromEntries(codes.map(code=>[code,code])),
  questions:codes.flatMap(module=>Array.from({length:50}, (_,i)=>({
    id:'M'+module+'-'+String(i+1).padStart(3,'0'), module, topic:module+'-'+i,
    difficulty:['Easy','Medium','Hard'][i%3], options:[...'ABCD'], correct_answer:'ABCD'[i%4],
    option_explanations:[...'ABCD'].map((_,j)=>j===i%4?'Correct':'Incorrect')
  })))
}
const [a,b,c] = bank.questions
const setup = {...fresh(bank).settings,mode:'Study'}
const restore = state => parse(JSON.stringify(state),bank)

test('all 24,000 shuffled orders preserve option, explanation and key',()=>{
  assert.equal(bank.questions.length,1000)
  const orders = []
  for(let i=0;i<4;i++) for(let j=0;j<3;j++) for(let k=0;k<2;k++) {
    const offsets=[i/4,j/3,k/2]
    orders.push(shuffle('ABCD',()=>offsets.shift()))
  }
  assert.equal(new Set(orders.map(o=>o.join(''))).size,24)
  for(const q of bank.questions) for(const order of orders) {
    const mapped=order.map(letter=>option(q,letter))
    assert.equal(mapped.filter(x=>x.correct).length,1)
    mapped.forEach(({text,correct,explanation},index)=>{
      const i=q.options.indexOf(text)
      assert.equal(i,'ABCD'.indexOf(order[index]))
      assert.equal(explanation,q.option_explanations[i])
      assert.equal(correct,/^correct/i.test(explanation))
    })
  }
})

test('selection, filtering, balanced sampling and nonmutation',()=>{
  const state=fresh(bank)
  const snapshot=JSON.stringify(bank)
  const slice=select(bank,state,{mode:'Full mock'}).slice(0,125)
  assert.equal(new Set(slice).size,125)
  for(const code of Object.keys(bank.modules)) assert.ok(slice.filter(q=>q.module===code).length>=6)
  assert.equal(select(bank,state,{modules:['01']}).length,50)
  assert.ok(select(bank,state,{difficulty:['Hard']}).every(q=>q.difficulty==='Hard'))
  assert.ok(select(bank,state,{topics:[b.topic]}).includes(b))
  assert.throws(()=>createSession([a,a],setup))
  assert.equal(JSON.stringify(bank),snapshot)
})

test('navigation, timer restoration, answer changes, scoring and duplicate submission',()=>{
  const state=fresh(bank)
  state.active=createSession([a,b,c],{...setup,mode:'Full mock',minutes:1})
  const s=state.active
  assert.equal(s.feedback,'end')
  s.answers[a.id]='A'
  s.answers[a.id]=a.correct_answer
  s.answers[b.id]=b.correct_answer==='C'?'B':'C'
  s.flags.push(c.id)
  s.index=2
  const copy=restore(state)
  assert.deepEqual(copy,state)
  assert.equal(remaining(copy.active,s.start),60000)
  assert.equal(remaining(copy.active,s.deadline+5),0)
  assert.equal(finish(copy,s.deadline+500).end,s.deadline)
  assert.equal(finish(copy),null)
  assert.equal(copy.history.length,1)
  assert.deepEqual(score(bank,copy.history[0]),{correct:1,incorrect:1,unanswered:1,percent:100/3})
})

test('analytics, unseen, recency, weak evidence and interval progression',()=>{
  const state=fresh(bank)
  function answer(correct) {
    state.active=createSession([a,b],setup)
    state.active.answers[a.id]=correct?a.correct_answer:(a.correct_answer==='B'?'A':'B')
    finish(state)
  }
  answer(false)
  assert.deepEqual(stats(bank,state).weak,[])
  assert.deepEqual(select(bank,state,{due:true}),[a])
  assert.equal(select(bank,state,{unseen:true}).length,999)
  assert.deepEqual(select(bank,state,{incorrect:true,days:1}),[a])
  answer(false)
  answer(true)
  assert.deepEqual(select(bank,state,{due:true}),[])
  assert.deepEqual(stats(bank,state).weak,[a.topic])
  assert.equal(stats(bank,state).byId[a.id].due-state.history.at(-1).end,86400000)
  answer(true)
  const record=stats(bank,state).byId[a.id]
  assert.equal(record.attempts,4)
  assert.equal(record.correct,2)
  assert.equal(record.due-state.history.at(-1).end,3*86400000)
})

test('bookmark roundtrip, corrupt storage, quota failures and rejected imports',()=>{
  let raw=null
  globalThis.localStorage={getItem:()=>raw,setItem:(_,s)=>{raw=s}}
  const state=load(bank)
  state.bookmarks.push(a.id)
  state.active=createSession([a],setup)
  save(state)
  assert.deepEqual(load(bank),state)
  assert.deepEqual(select(bank,load(bank),{bookmarked:true}),[a])
  for(const patch of [{version:'invalid'},{schema:4},{history:[{}]},{bookmarks:['bad']},
    {settings:{}},{active:{...state.active,orders:{[a.id]:['A','B','C','C']}}},
    {active:{...state.active,answers:{[a.id]:'Z'}}}]) assert.throws(()=>restore({...state,...patch}))
  localStorage.setItem=()=>{throw Error('Quota')}
  assert.throws(()=>save(fresh(bank)))
  assert.deepEqual(load(bank),state)
  raw='{'
  assert.throws(()=>load(bank))
  assert.equal(raw,'{')
})
