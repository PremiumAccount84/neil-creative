'use strict';
window.officeNav=function(active,pending){
 const links=[
  ['home','Home','/admin#home','M3 10 12 3l9 7v11h-6v-7H9v7H3z'],
  ['requests','Pipeline','/admin/pipeline','M4 4h16v16H4zM4 13h5l1 3h4l1-3h5M8 8h8'],
  ['calendar','Calendar','/admin/calendar','M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 14h2m4 0h2'],
  ['clients','Contacts','/admin#clients','M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a8 5 0 0 1 16 0v2M18 5q6 3 0 6M20 15q3 1 2 6'],
  ['payments','Billing','/admin#payments','M2 5h20v14H2zM2 10h20M6 15h4']
 ]
 return links.map(([key,label,url,path])=>'<a href="'+url+'" '+(key===active?'aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+label+(key==='requests'&&pending?'<b aria-label="Pending decisions">'+Math.min(99,Number(pending))+'</b>':'')+'</a>').join('')
}
