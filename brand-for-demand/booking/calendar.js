// All boundaries are UTC instants. Recurring rules are always evaluated in host time.
(function(root, factory){
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Schedule = factory();
})(globalThis, function(){
  'use strict';
  const minute=60000, day=86400000, tick=15*minute, zone='America/New_York';
  const formatters=new Map();
  function stamp(t,tz=zone){
    if(!formatters.has(tz))formatters.set(tz,new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
    return formatters.get(tz).format(t).replace(' ','T');
  }
  const dateKey=(t,tz)=>stamp(t,tz).slice(0,10);
  const minutesOf=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  const addDays=(key,n)=>new Date(Date.parse(key+'T00:00Z')+n*day).toISOString().slice(0,10);
  const defaults=()=>({
    length:60,buffer:0,notice:24,window:42,
    week:Array.from({length:7},(_,d)=>d>0&&d<6?[[540,1020]]:[]),
    dates:{}
  });
  function valid(settings){
    function intervals(list){
      return Array.isArray(list)&&list.length<=8&&list.every((p,i)=>{
        if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isInteger(n)&&n%15===0))return false;
        return p[0]>=0&&p[1]<=1440&&p[0]<p[1]&&(!i||list[i-1][1]<=p[0]);
      });
    }
    return !!(settings&&[30,45,60,75,90,120].includes(settings.length)&&[0,15,30,45,60].includes(settings.buffer)&&[0,1,2,4,8,12,24,48,72].includes(settings.notice)&&[7,14,21,30,42].includes(settings.window)&&
      Array.isArray(settings.week)&&settings.week.length===7&&settings.week.every(intervals)&&
      settings.dates&&typeof settings.dates==='object'&&!Array.isArray(settings.dates)&&Object.keys(settings.dates).length<400&&
      Object.entries(settings.dates).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(Date.parse(k))&&addDays(k,0)===k&&intervals(v)));
  }
  function freeGrid(start,end,busy){
    if(!Array.isArray(busy)||!Number.isFinite(start)||!Number.isFinite(end)||start%tick||end<=start||end-start>50*day)throw Error('Calendar data unavailable');
    const free=new Array(Math.floor((end-start)/tick)).fill('1');
    for(const r of busy){
      const a=Date.parse(r.start),b=Date.parse(r.end);
      if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)throw Error('Invalid event interval');
      if(a>=end||b<=start)continue;
      free.fill('0',Math.max(0,Math.floor((a-start)/tick)),Math.ceil((b-start)/tick));
    }
    return {start,free:free.join('')};
  }
  function available(cfg,grid,now,bookings=[]){
    if(!valid(cfg))throw Error('Invalid availability settings');
    const today=dateKey(now),last=addDays(today,cfg.window),result=[];
    const {length,buffer,notice}=cfg,total=length+buffer;
    if(!grid?.free||!Number.isFinite(grid.start))return result;
    let previousEnd=0;
    // Enumerating actual instants avoids fictitious times in a daylight-saving gap.
    for(let i=Math.max(0,Math.ceil((now+notice*60*minute-grid.start)/tick));i+total/15<=grid.free.length;i++){
      const t=grid.start+i*tick;
      if(t<=now||t<previousEnd||grid.free[i]!=='1')continue;
      const local=stamp(t),key=local.slice(0,10);
      if(key>last)break;
      const wall=minutesOf(local.slice(11)),weekday=new Date(key+'T00:00Z').getUTCDay();
      const hours=cfg.dates[key]??cfg.week[weekday];
      if(!hours.some(([a,b])=>wall>=a&&wall+length<=b))continue;
      const end=t+length*minute;
      if(stamp(end-1).slice(0,10)!==key||minutesOf(stamp(end-1).slice(11))!==wall+length-1)continue;
      if(grid.free.slice(i,i+total/15).includes('0'))continue;
      if(bookings.some(r=>t<r.end+(r.buffer??buffer)*minute&&end+buffer*minute>r.start))continue;
      result.push(t);
      previousEnd=t+total*minute;
    }
    return result;
  }
  return {minute,day,tick,zone,stamp,dateKey,addDays,defaults,valid,freeGrid,available};
});

