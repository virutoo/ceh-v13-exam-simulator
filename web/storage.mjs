const key = 'ceh.progress'
const levels = ['Easy','Medium','Hard']

export function fresh(bank) {
  return {schema:1,version:bank.version,settings:{theme:'dark',count:10,difficulty:[...levels],
    minutes:0,target:75,feedback:'immediate',random:true,shuffle:true,keys:true},
    active:null,history:[],bookmarks:[]}
}

function check(ok, message='Malformed progress. Choose a valid simulator backup.') {
  if (!ok) throw Error(message)
}
function shape(obj, names) {
  check(obj && typeof obj==='object' && !Array.isArray(obj))
  check(Object.keys(obj).sort().join(' ')===names.split(' ').sort().join(' ') &&
    names.split(' ').every(k => Object.hasOwn(obj,k)))
}
function list(values, allowed) {
  check(Array.isArray(values) && new Set(values).size===values.length && values.every(x=>allowed.has(x)))
}
function number(n,min=0,max=8640000000000000) {
  check(Number.isSafeInteger(n) && n>=min && n<=max)
}

export function parse(text, bank) {
  const data = JSON.parse(text)
  check(data?.schema===1,'Incompatible progress schema. Keep the original backup.')
  check(data.version===bank.version,'Question bank version differs. Restore the matching bank first.')
  shape(data,'schema version settings active history bookmarks')
  const ids = new Set(bank.questions.map(q=>q.id))
  list(data.bookmarks,ids)
  const s = data.settings
  shape(s,'theme count difficulty minutes target feedback random shuffle keys')
  check(['dark','light'].includes(s.theme) && ['immediate','end'].includes(s.feedback))
  number(s.count,1,1000)
  number(s.minutes,0,10080)
  number(s.target,0,100)
  list(s.difficulty,new Set(levels))
  check([s.random,s.shuffle,s.keys].every(v=>typeof v==='boolean'))
  check(Array.isArray(data.history))
  const seen = new Set()
  function validate(session,completed) {
    shape(session,'id mode ids orders answers flags index feedback target start deadline end')
    const {id,mode,start,deadline,end,feedback,orders,answers} = session
    check(typeof id==='string' && /^[a-z0-9-]{1,64}$/i.test(id) && !seen.has(id))
    seen.add(id)
    check(typeof mode==='string' && /^[a-z0-9 -]{1,64}$/i.test(mode))
    check(['immediate','end'].includes(feedback) && (mode!=='Full mock'||feedback==='end'))
    number(session.target,0,100)
    number(start,1)
    number(deadline)
    number(end)
    check(!deadline || deadline>start)
    check(completed ? end>=start && (!deadline || end<=deadline) : end===0)
    list(session.ids,ids)
    const selected = new Set(session.ids)
    number(session.index,0,selected.size-1)
    list(session.flags,selected)
    shape(orders,session.ids.join(' '))
    check(answers && typeof answers==='object' && !Array.isArray(answers))
    list(Object.keys(answers),selected)
    const choices = new Set('ABCD')
    for (const order of Object.values(orders)) {
      list(order,choices)
      check(order.length===4)
    }
    check(Object.values(answers).every(answer=>choices.has(answer)))
  }
  for (const session of data.history) validate(session,true)
  if (data.active!==null) validate(data.active,false)
  return data
}

export function load(bank) {
  const text = localStorage.getItem(key)
  return text===null ? fresh(bank) : parse(text,bank)
}
export function save(state) {
  // setItem replaces atomically. Propagate quota and permission failures to UI.
  localStorage.setItem(key,JSON.stringify(state))
}
