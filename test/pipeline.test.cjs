'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {pipeline}=require('../api/_bfd/pipeline.cjs')
const active=['leads','applications','audits','advisory']
const snapshot=(items,now=1)=>pipeline({people:[{items}]},now)
function check(items,expected,requests,now=1){
 const view=snapshot(items,now)
 assert.deepEqual(active.map(key=>view[key]),active.map(key=>expected[key]||[]))
 assert.equal(view.requests,requests)
 return view
}

test('signup, submission, approval, payment, scheduling and completion',()=>{
 const lead={id:'l',type:'waitlist',application:{state:'draft'}}
 const items=[lead]
 check(items,{leads:['l']},0)
 delete lead.application
 const app={id:'a',application:{state:'pending'}}
 items.push(app)
 check(items,{applications:['a']},1)
 app.application={state:'audit',childId:'b'}
 const audit={id:'b',applicationId:'a',type:'audit',product:{id:'audit'},status:'authorized'}
 items.push(audit)
 check(items,{audits:['b']},0)
 audit.payment={status:'paid'}
 check(items,{audits:['b']},0)
 Object.assign(audit,{status:'approved',end:50})
 assert.equal(check(items,{audits:['b']},0).nextChange,50)
 check(items,{audits:['b']},1,50)
 audit.auditCompletedAt=60
 assert.deepEqual(check(items,{},0,60).results,['b'])
 items.push({id:'u',followupAuditId:'b',application:{state:'pending'}})
 check(items,{applications:['u']},1,61)
})

test('interview through paid advisory, including a delivery retry',()=>{
 const adv={id:'service',type:'advisory',phase:'invited'}
 const items=[{id:'app',application:{state:'advisory',childId:adv.id}},adv]
 const expected={advisory:[adv.id]}
 check(items,expected,0)
 adv.delivery='pending'
 check(items,expected,1)
 Object.assign(adv,{delivery:'sent',phase:'scheduled',interview:{end:100}})
 assert.equal(check(items,expected,0).nextChange,100)
 check(items,expected,1,101)
 adv.phase='interviewed'
 check(items,expected,1)
 adv.phase='payment'
 check(items,expected,0)
 adv.payment={status:'paid'}
 assert.deepEqual(check(items,{},0).pastAdvisory,['service'])
})

test('samples, legacy requests, closed decisions and client sessions stay separate',()=>{
 const items=[{id:'1',type:'advisory',phase:'applied'},{id:'2',type:'audit',status:'pending',requestedStart:200},
 {id:'3',type:'audit',status:'approved',cancelled:true},{id:'4',application:{state:'held'}},
 {id:'5',application:{state:'declined'}},{id:'6',sample:true,application:{state:'pending'}},
 {id:'7',type:'advisory',phase:'declined',deniedAt:100}]
 const view=check(items,{applications:['1'],audits:['2']},2)
 assert.deepEqual(view.reviewed,['4','5'])
 assert.deepEqual(view.pastAudits,['3'])
 assert.deepEqual(view.pastAdvisory,['7'])
 assert.equal(pipeline({people:[],clientMeetings:[{status:'pending'}]}).requests,1)
})
