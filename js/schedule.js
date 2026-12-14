(function(L){'use strict';
  const grades=['unknown','guess','shaky','sure'],labels={unknown:'모름',guess:'찍어서 맞음',shaky:'긴가민가함',sure:'확실히 앎'};
  const defaults=()=>({unknown:{ladder:[1,2,2,2],final:1},guess:{ladder:[1,2,4],final:2},shaky:{ladder:[3,4],final:3},sure:{ladder:[7],final:null}});
  const add=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const normalize=x=>{const d=defaults();if(!x||grades.some(g=>!Array.isArray(x[g]?.ladder)||!x[g].ladder.length||x[g].ladder.some(n=>!Number.isInteger(n)||n<1)||g!=='sure'&&(!Number.isInteger(x[g].final)||x[g].final<1)))return d;return Object.fromEntries(grades.map(g=>[g,{ladder:x[g].ladder.slice(),final:g==='sure'?null:x[g].final}]));};
  const state=attempts=>{let result=null;attempts.slice().sort((a,b)=>a.at.localeCompare(b.at)||String(a.id||'').localeCompare(String(b.id||''))).forEach(a=>{if(grades.includes(a.grade))result={g:a.grade,n:result?.g===a.grade?result.n+1:1,d:a.day};});return result;};
  const due=(attempts,settings,today)=>{const st=state(attempts),end=add(settings.examDate,-8),start=add(settings.examDate,-7),last=add(settings.examDate,-1);const result={...st,due:null,phase:today>=start?'final':'regular'};if(!st||today>last)return result;const v=normalize(settings.intervals)[st.g];if(today>=start){if(st.g!=='sure'){const d=add(st.d,v.final);result.due=d<start?start:d;if(result.due>last)result.due=null;}return result;}let r=v.ladder.slice(st.n-1);if(!r.length){if(st.g==='sure')return result;r=[v.ladder[v.ladder.length-1]];}const w=L.days(end,st.d);if(w<1)return result;const sum=r.reduce((a,b)=>a+b,0),gap=sum<=w?r[0]:Math.max(1,Math.floor(r[0]*w/sum));result.due=add(st.d,Math.min(gap,w));return result;};
  const group=attempts=>{const m=new Map();attempts.forEach(a=>{const key=a.kind+':'+a.item;if(!m.has(key))m.set(key,[]);m.get(key).push(a);});return m;};
  const plan=(items,attempts,settings,today)=>{const m=group(attempts);return items.map(item=>({...item,schedule:due(m.get(item.kind+':'+item.id)||[],settings,today)}));};
  const order=(a,b)=>grades.indexOf(a.schedule.g)-grades.indexOf(b.schedule.g)||(a.schedule.due||'').localeCompare(b.schedule.due||'')||a.id.localeCompare(b.id);
  L.schedule={grades,labels,defaults,normalize,add,state,due,group,plan,order,
    parseDays:text=>{const values=String(text).split(/[,，]/).map(x=>x.trim());const days=values.map(Number);if(values.some(x=>!x)||days.some((n,i)=>!Number.isInteger(n)||n<1||i>0&&n<=days[i-1]))throw new Error('복습 날은 1 이상의 정수를 작은 날부터 쉼표로 나누어 넣어 주세요.');return days.map((n,i)=>n-(days[i-1]||0));},
    days:ladder=>{let sum=0;return ladder.map(n=>sum+=n).join(', ');}
  };
})(LP);
