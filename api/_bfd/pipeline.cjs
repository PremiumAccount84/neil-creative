'use strict'

// Derive the queue from the workflow records. A contact can have a paid
// service and a separate application to upgrade or request another audit.
function stage(r) {
  if (!r.id || r.sample) return
  if (r.application) {
    if (r.application.childId) return // The service now owns this application.
    if (r.application.state === 'draft') return 'leads'
    if (r.application.state === 'pending') return 'applications'
    return 'reviewed'
  }
  if (r.type === 'audit') {
    if (r.cancelled || r.deniedAt || ['declined','cancelled','withdrawn'].includes(r.status)) return 'pastAudits'
    if (r.auditCompletedAt) return r.payment?.status === 'paid' && r.product?.id === 'audit' ? 'results' : 'pastAudits'
    if (['authorized','approved'].includes(r.status) || (r.status === 'pending' && r.requestedStart)) return 'audits'
  }
  if (r.type === 'advisory') {
    if (r.cancelled || r.deniedAt || r.payment?.status === 'paid' || ['accepted','paid','screenedOut','declined'].includes(r.phase)) return 'pastAdvisory'
    if (r.phase === 'applied') return 'applications'
    if (['invited','scheduled','interviewed','payment'].includes(r.phase)) return 'advisory'
  }
}

function pipeline(db, now=Date.now()) {
  const groups={leads:[],applications:[],audits:[],advisory:[],reviewed:[],results:[],pastAudits:[],pastAdvisory:[]}
  let requests=(db.clientMeetings||[]).filter(m=>m.status==='pending'||m.delivery==='pending').length
  let nextChange=null
  for (const p of db.people) for (const r of p.items) {
    const key=stage(r)
    if (!key) continue
    const end=key==='audits'&&r.product?.id==='audit'&&r.status==='approved'&&r.payment?.status==='paid' ? r.end :
      key==='advisory'&&r.phase==='scheduled' ? r.interview?.end : null
    if (end>now && (!nextChange || end<nextChange)) nextChange=end
    const due=key==='applications'||(key==='audits'&&r.status==='pending')||
      (key==='advisory'&&r.phase==='interviewed')||!!(end&&end<=now)||r.delivery==='pending'
    if (due) requests++
    groups[key].push({id:r.id,due,at:r.application?.at||r.created||0})
  }
  for (const [key,rows] of Object.entries(groups)) {
    groups[key]=rows.sort((a,b)=>Number(b.due)-Number(a.due)||b.at-a.at).map(r=>r.id)
  }
  return {...groups,requests,nextChange}
}
module.exports={pipeline,stage}
