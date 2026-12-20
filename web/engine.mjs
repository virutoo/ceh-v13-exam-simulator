// Never mutate bank objects. Each order maps positions to canonical option IDs.
export function shuffle(values, random = Math.random) {
  const list = [...values]
  for (let i = list.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

const letters = [...'ABCD']
const day = 86400000

export function option(q, letter) {
  const i = letters.indexOf(letter)
  if (i < 0) throw Error('Unknown choice')
  return {text:q.options[i], explanation:q.option_explanations[i], correct:letter===q.correct_answer}
}

export function select(bank, state, config) {
  const {modules, topics, difficulty, days, unseen, incorrect, bookmarked, weak, due} = config
  const data = stats(bank, state)
  const now = Date.now()
  const includes = (list, value) => !list?.length || list.includes(value)
  const pool = bank.questions.filter(q => {
    const record = data.byId[q.id]
    return includes(modules,q.module) && includes(topics,q.topic) && includes(difficulty,q.difficulty)
      && (!unseen || !record)
      && (!incorrect || (record?.lastWrong && (!days || now-record.lastWrong <= days*day)))
      && (!bookmarked || state.bookmarks.includes(q.id))
      && (!weak || data.weak.includes(q.topic))
      && (!due || record?.due <= now)
  })
  if (config.mode !== 'Full mock') return config.random ? shuffle(pool) : pool
  // Round-robin across randomized module queues, with no replacement.
  const groups = new Map()
  for (const q of shuffle(pool)) {
    if (!groups.has(q.module)) groups.set(q.module, [])
    groups.get(q.module).push(q)
  }
  const list = []
  while (groups.size) {
    for (const [key, group] of shuffle(groups)) {
      list.push(group.pop())
      if (!group.length) groups.delete(key)
    }
  }
  return list
}

export function createSession(questions, config) {
  const start = Date.now()
  const ids = questions.map(q => q.id)
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('Choose distinct questions')
  const orders = Object.fromEntries(ids.map(id => [id,config.shuffle ? shuffle(letters) : letters.slice()]))
  return {id:crypto.randomUUID(), mode:config.mode, ids, orders, answers:{}, flags:[], index:0,
    feedback:config.mode==='Full mock'?'end':config.feedback, target:config.target, start,
    deadline:config.minutes ? start + config.minutes*60000 : 0, end:0}
}

export function remaining(session, now=Date.now()) {
  return session.deadline ? Math.max(0,session.deadline-now) : Infinity
}

export function finish(state, now=Date.now()) {
  const session = state.active
  if (!session) return null
  state.active = null
  if (state.history.some(item => item.id === session.id)) return null
  session.end = Math.max(session.start,Math.min(session.deadline || now,now))
  state.history.push(session)
  return session
}

export function score(bank, session) {
  let correct = 0, incorrect = 0
  for (const q of bank.questions) {
    const answer = session.answers[q.id]
    if (answer) answer === q.correct_answer ? correct++ : incorrect++
  }
  return {correct, incorrect, unanswered:session.ids.length-correct-incorrect,
    percent:100*correct/session.ids.length}
}

// Recompute from the immutable history so imports cannot forge derived metrics.
export function stats(bank, state) {
  const byId = {}, topics = new Map()
  const questions = new Map(bank.questions.map(q => [q.id,q]))
  const intervals = [0,1,3,7,14,30]
  for (const session of state.history) {
    for (const [id,letter] of Object.entries(session.answers)) {
      const q = questions.get(id)
      const record = byId[id] ??= {attempts:0,correct:0,lastWrong:0,streak:0}
      const topic = topics.get(q.topic) || {attempts:0,correct:0}
      topics.set(q.topic,topic)
      topic.attempts++
      record.attempts++
      if (letter === q.correct_answer) {
        record.correct++
        record.streak++
        topic.correct++
      } else {
        record.lastWrong = session.end
        record.streak = 0
      }
      record.due = session.end + day*intervals[Math.min(record.streak,5)]
    }
  }
  const weak = [...topics.keys()].filter(name => {
    const t = topics.get(name)
    return t.attempts >= 3 && t.correct/t.attempts < .7
  })
  return {byId,weak}
}
