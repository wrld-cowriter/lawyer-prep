(function(L){'use strict';
  const subjects={'공법':'pub','형사법':'cri','민사법':'civ'},counts={'공법':40,'형사법':40,'민사법':70},staticSets=new Map(),circles='①②③④⑤';
  const json=text=>JSON.parse(text.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,''));
  const classify=stem=>{
    if(/개수|몇\s*개/.test(stem))return 'count';
    if(/순서|나열/.test(stem))return 'order';
    if(/빈칸|빈\s*칸/.test(stem))return 'blank';
    if(/계산|금액은|합계는/.test(stem))return 'calculation';
    if(/(?:○\s*[×Xx]|[OX]\s*[OX]).*(?:조합|표시)|(?:조합).*(?:○|×)/.test(stem))return 'combination';
    if(/모두\s*고른/.test(stem))return 'group';
    if(/옳지\s*않은\s*것|틀린\s*것|잘못된\s*것/.test(stem))return 'negative';
    if(/옳은\s*것/.test(stem))return 'positive';return 'other';
  };
  const statementRows=q=>{const text=[q.passage,q.stem].filter(Boolean).join('\n'),matches=[...text.matchAll(/(?:^|\n)\s*([ㄱㄴㄷㄹㅁㅂ])\s*[.．)]\s*([^]*?)(?=\n\s*[ㄱㄴㄷㄹㅁㅂ]\s*[.．)]|$)/g)];return matches.map(m=>({key:m[1],text:m[2].replace(/\n[^\n]*(?:모두 고른|올바르게 조합)[^]*$/,'').trim()}));};
  const splitOX=q=>{
    if(q.type==='ox'||q.answer.length!==1||!Number.isInteger(q.answer[0])||q.answer[0]<1||q.answer[0]>5)return [];
    const stem=q.stem,type=classify(stem),choice=q.choices[q.answer[0]-1],rows=statementRows(q);
    if(['count','order','blank','calculation','other'].includes(type)||/가장/.test(stem))return [];
    const negative=/옳지\s*않|틀린|잘못된/.test(stem);let ox=[];
    if(type==='combination'){
      const marks=choice.match(/[○×OXox]/g)||[];if(!rows.length||marks.length!==rows.length)return [];ox=rows.map((r,i)=>({...r,answer:/[○Oo]/.test(marks[i])?'O':'X'}));
    }else if(type==='group'){
      if(!rows.length||!/[ㄱㄴㄷㄹㅁㅂ]/.test(choice)||!/옳|틀린|잘못된/.test(stem))return [];
      ox=rows.map(r=>({...r,answer:choice.includes(r.key)!==negative?'O':'X'}));
    }else if(type==='positive'||type==='negative'){
      ox=q.choices.map((text,i)=>({key:String(i+1),text,answer:(i+1===q.answer[0])!==negative?'O':'X'}));
    }
    return ox.map(r=>({...r,id:q.id+'#'+r.key}));
  };
  const validate=q=>{const issues=[];if(!q.stem?.trim())issues.push('발문이 없습니다');if(!Array.isArray(q.choices)||q.choices.length!==5||q.choices.some(x=>typeof x!=='string'||!x.trim()))issues.push('선택지는 5개여야 합니다');if(!Array.isArray(q.answer)||!q.answer.length||q.answer.some(x=>!Number.isInteger(x)||x<1||x>5)||new Set(q.answer).size!==q.answer.length)issues.push('정답은 1~5로 넣어 주세요');return issues;};
  const answerTable=text=>{
    const table=new Map(),errors=[];
    for(const line of String(text).replace(/\r/g,'').split('\n').filter(x=>x.trim())){
      const pattern=/(?:^|[ \t|]+)(\d{1,3})\s*(?:번\s*)?(?:[:：=.)．]\s*|[ \t]+)(전원\s*정답|[①-⑤1-5](?:\s*[,/·]\s*[①-⑤1-5])*)(?=$|[ \t|])/g;
      const found=[...line.matchAll(pattern)];let cursor=0,remainder='';found.forEach(m=>{remainder+=line.slice(cursor,m.index);cursor=m.index+m[0].length;});remainder+=line.slice(cursor);
      if(!found.length||remainder.replace(/[\s|]/g,'')){errors.push('정답표에서 읽지 못한 줄: '+line);continue;}
      for(const m of found){const n=Number(m[1]),ans=/전원/.test(m[2])?[1,2,3,4,5]:m[2].split(/\s*[,/·]\s*/).map(v=>circles.includes(v)?circles.indexOf(v)+1:Number(v));if(table.has(n)){errors.push(n+'번 정답이 겹칩니다');table.set(n,[]);}else table.set(n,ans);}
    }
    return {table,errors};
  };
  const parse=(text,answers,{round,subject})=>{
    const {table,errors}=answerTable(answers),items=[],failed=[],warnings=errors.slice();text=String(text).replace(/\r/g,'');const heads=[...text.matchAll(/(?:^|\n)\s*(?:문\s*)?(\d{1,3})\s*[.．)]\s*/g)],seen=new Set();
    if(!heads.length)return {items,failed:[{no:'?',raw:text,issues:['문항 번호를 읽지 못했습니다. 1. 형식으로 시작해 주세요.']}],warnings};
    heads.forEach((h,i)=>{const no=Number(h[1]),raw=text.slice(h.index,heads[i+1]?.index||text.length).trim(),body=raw.replace(/^\s*(?:문\s*)?\d{1,3}\s*[.．)]\s*/,''),marks=[...body.matchAll(/[①②③④⑤]/g)];let stem=body.slice(0,marks[0]?.index??body.length).trim(),passage='';const part=stem.indexOf('[사례]');if(part>=0){passage=stem.slice(part+4).trim();stem=stem.slice(0,part).trim();}const choices=marks.map((m,j)=>body.slice(m.index+1,marks[j+1]?.index??body.length).trim());const q={id:'sel-'+round+'-'+subjects[subject]+'-'+String(no).padStart(3,'0'),no,subject,round:Number(round),stem,passage,choices,answer:table.get(no)||[],type:classify(stem),source:'past'};const issues=validate(q);if(marks.map(x=>x[0]).join('')!==circles)issues.push('①부터 ⑤까지 순서대로 확인해 주세요');if(seen.has(no))issues.push('문항 번호가 겹칩니다');seen.add(no);if(issues.length)failed.push({no,raw,issues});else{q.ox=splitOX(q);items.push(q);}});
    if(items.length+failed.length!==counts[subject])warnings.push(subject+'은 보통 '+counts[subject]+'문항입니다. 현재 '+(items.length+failed.length)+'문항입니다.');return {items,failed,warnings};
  };
  const all=async()=>{const rows=await L.store.all('bank');const sets=new Map(staticSets);rows.forEach(s=>sets.set(s.id,s));return [...sets.values()];};
  const items=async()=>{const sets=await all();const unique=new Map();sets.forEach(s=>s.items.forEach(q=>{q={...q,round:q.round??s.round??0,source:q.source||s.source||'past'};if(q.type==='ox'){unique.set(q.id,{...q,kind:'ox',text:q.stem,oxAnswer:q.answer[0],setId:s.id});return;}unique.set(q.id,{...q,kind:'mcq',setId:s.id});(q.ox||splitOX(q)).forEach(x=>unique.set(x.id,{...q,...x,kind:'ox',oxAnswer:x.answer,parent:q.id,setId:s.id}));}));return [...unique.values()];};
  const build=async(subject,topic)=>{
    const sources=L.library.cap((await L.store.all('library')).filter(r=>r.subject===subject));
    const system=L.prompts.rules+'\n객관식 1문항과 별도 OX 1문항을 만든다. 가상 연습 문제다. 최신 판례는 제공 자료에 있는 것만 반영한다. 확실하지 않은 판례 번호는 만들지 말고 [확인 필요]를 붙인다. JSON만 출력한다: {"questions":[{"stem":"발문","passage":"사례 또는 빈 문자열","choices":["지문1","지문2","지문3","지문4","지문5"],"answer":[1],"basis":"판례 번호 또는 법령과 조항. 불확실하면 [확인 필요]","explanation":"해설"}],"ox":[{"stem":"OX 지문","answer":"O","basis":"근거","explanation":"해설"}]}';
    const draft=json(await L.ai.generate({system,user:JSON.stringify({subject,topic,sources})}));if(!Array.isArray(draft.questions)||!draft.questions.length||!Array.isArray(draft.ox)||!draft.ox.length)throw new Error('객관식과 OX가 함께 있어야 합니다. 다시 만들어 주세요.');
    const id='ai-'+L.id(),qs=draft.questions.map((q,i)=>({...q,id:id+'-'+(i+1),no:i+1,subject,round:0,type:classify(q.stem),source:'ai',ox:[]}));qs.forEach(q=>{const e=validate(q);if(e.length||q.answer.length!==1||!q.basis?.trim()||!q.explanation?.trim())throw new Error('AI 문항의 선택지·정답·근거·해설을 확인하지 못했습니다. 다시 만들어 주세요.');});
    const ox=draft.ox.map((q,i)=>{if(!q.stem?.trim()||!['O','X'].includes(q.answer)||!q.basis?.trim()||!q.explanation?.trim())throw new Error('AI OX의 정답·근거·해설 형식이 맞지 않습니다.');return {...q,id:id+'#ai-'+(i+1),no:i+1,subject,round:0,type:'ox',source:'ai',answer:[q.answer],choices:[],ox:[]};});
    const validation=L.problems.validation(await L.ai.generate({system:L.prompts.rules+'\n검증자다. 정답 유일성, 지문 간 모순, 근거와 정답의 일치를 검사한다. OX 정답도 검사한다. JSON {"ok":boolean,"issues":["문제"]}만 쓴다.',user:JSON.stringify({draft,sources}),maxTokens:4096}));if(!validation.ok)throw new Error('검증에서 문제가 발견되어 저장하지 않았습니다: '+validation.issues.join(' / '));
    return {id,title:subject+' · '+(topic||'AI 대비 문항'),subject,round:0,source:'ai',items:[...qs,...ox].map(q=>({...q,unverified:L.prompts.unverified(q.basis+'\n'+q.explanation,sources.map(s=>s.text).join('\n'))})),createdAt:new Date().toISOString()};
  };
  L.bank={subjects,counts,classify,parse,answerTable,validate,splitOX,all,items,build,addStatic:set=>{if(!set.id||!Array.isArray(set.items))throw new Error('문항 세트 형식이 맞지 않습니다.');staticSets.set(set.id,set);},
    repair:async(failed,options,answer)=>{const q=json(await L.ai.generate({system:L.prompts.rules+'\n제공한 한 문항을 나누기만 한다. 내용이나 정답을 고치거나 만들지 않는다. JSON {"stem":"발문","passage":"사례","choices":["지문1","지문2","지문3","지문4","지문5"]}만 쓴다.',user:failed.raw}));const item={...q,id:'sel-'+options.round+'-'+subjects[options.subject]+'-'+String(failed.no).padStart(3,'0'),no:Number(failed.no),...options,answer,source:'past'};const issues=validate(item);if(issues.length)throw new Error(issues.join(' / '));const clean=s=>s.replace(/\s/g,'');if([item.stem,item.passage||'',...item.choices].some(s=>!clean(failed.raw).includes(clean(s))))throw new Error('AI가 원문을 바꾸었습니다. 원문을 확인하고 직접 고쳐 주세요.');item.type=classify(item.stem);item.ox=splitOX(item);return item;}
  };
  L.routes.bank=async(root,args,version)=>{
    root.append(L.el('h1',{},'문항 은행'),L.el('a',{href:'#quiz'},'객관식·OX 풀기'));
    const subject=L.el('select',{id:'bankSubject'},...Object.keys(subjects).map(s=>L.el('option',{value:s},s))),round=L.el('input',{id:'bankRound',type:'number',min:1,step:1,value:15}),text=L.el('textarea',{id:'bankText',placeholder:'1. 발문\n① 지문\n② 지문\n③ 지문\n④ 지문\n⑤ 지문'}),answers=L.el('textarea',{id:'bankAnswers',placeholder:'1: 3\n2: 1,2\n3: 전원 정답'}),file=L.el('input',{id:'bankFile',type:'file',accept:'.pdf,application/pdf'}),status=L.el('p',{role:'status'}),preview=L.el('div');let parsed=null,options=null,busy=false,revision=0,parsedRevision=-1,answerSnapshot='';
    const invalidate=()=>{revision++;parsed=null;preview.replaceChildren();status.textContent='입력이 바뀌었습니다. 다시 미리보기를 눌러 주세요.';};[subject,round,text,answers].forEach(e=>{e.oninput=invalidate;e.onchange=invalidate;});
    file.onchange=async()=>{if(!file.files?.[0]||busy)return;busy=true;previewButton.disabled=true;try{const f=file.files[0];if(f.size>30*1024*1024)throw new Error('30MB 이하 PDF를 넣어 주세요.');text.value=await L.library.pdf(f);invalidate();status.textContent='글자를 읽었습니다. 정답표를 넣고 미리보기를 눌러 주세요.';}catch(e){status.textContent=e.message;}finally{busy=false;previewButton.disabled=false;}};
    const draw=()=>{preview.replaceChildren();parsed.warnings.forEach(w=>preview.append(L.el('p',{class:'notice'},w)));const tbody=L.el('tbody');parsed.items.forEach(q=>tbody.append(L.el('tr',{},L.el('td',{},q.no),L.el('td',{},q.stem.slice(0,70)),L.el('td',{},q.answer.join(', ')),L.el('td',{},'확인됨 · OX '+q.ox.length+'개'))));preview.append(L.el('div',{class:'table-wrap'},L.el('table',{},L.el('thead',{},L.el('tr',{},...['번호','발문','정답','상태'].map(s=>L.el('th',{},s)))),tbody)));
      parsed.failed.forEach(f=>{const box=L.el('section',{class:'card'},L.el('h3',{},f.no+'번 · 나누지 못함'),L.el('p',{class:'error'},f.issues.join(' / ')),L.el('pre',{class:'pre'},f.raw));if(L.store.ready()&&Number.isInteger(Number(f.no)))box.append(L.el('button',{type:'button',onclick:async e=>{if(busy)return;busy=true;e.target.disabled=true;try{const q=await L.bank.repair(f,options,L.bank.answerTable(answerSnapshot).table.get(Number(f.no))||[]);if(parsedRevision!==revision)return;if(parsed.items.some(x=>x.id===q.id))throw new Error('문항 번호가 겹칩니다. 원문의 번호를 고쳐 주세요.');parsed.items.push(q);parsed.items.sort((a,b)=>a.no-b.no);parsed.failed=parsed.failed.filter(x=>x!==f);draw();}catch(err){status.textContent=err.message;}finally{busy=false;e.target.disabled=false;}}},'AI로 나누기'));preview.append(box);});
      preview.append(L.el('p',{},'저장할 문항 '+parsed.items.length+'개 · 제외할 문항 '+parsed.failed.length+'개'),L.el('button',{type:'button',onclick:async e=>{if(busy||!parsed?.items.length||parsedRevision!==revision)return;busy=true;e.target.disabled=true;try{const id='past-'+options.round+'-'+subjects[options.subject];const existing=await L.store.get('bank',id);if(existing){status.textContent='같은 회차·과목 세트가 있습니다. 기존 세트를 확인하고 지운 뒤 저장해 주세요.';return;}await L.store.put('bank',{id,...options,title:options.round+'회 '+options.subject,source:'past',items:parsed.items,createdAt:new Date().toISOString()});L.go('bank');}catch(err){status.textContent='저장하지 못했습니다. 저장 공간을 확인해 주세요.';}finally{busy=false;e.target.disabled=false;}}},'미리본 문항 저장'));
    };
    const previewButton=L.el('button',{type:'button',onclick:()=>{if(busy)return;if(!Number.isInteger(Number(round.value))||Number(round.value)<1){status.textContent='회차를 1 이상의 정수로 넣어 주세요.';return;}options={round:Number(round.value),subject:subject.value};answerSnapshot=answers.value;parsed=L.bank.parse(text.value,answerSnapshot,options);parsedRevision=revision;status.textContent='원문과 정답을 확인한 뒤 저장하세요.';draw();}},'미리보기');
    const form=L.el('section',{class:'card'});[[round,'회차'],[subject,'과목'],[file,'문제 PDF (선택)'],[text,'문제 텍스트 / 붙여넣기'],[answers,'정답표 / 붙여넣기']].forEach(([e,t])=>form.append(L.el('label',{for:e.id},t),e));form.append(previewButton,status,preview);root.append(form);
    const aiSubject=L.el('select',{id:'aiBankSubject'},...Object.keys(subjects).map(s=>L.el('option',{value:s},s))),topic=L.el('input',{id:'aiBankTopic'}),aiStatus=L.el('p',{role:'status'}),aiPreview=L.el('div');const generate=L.el('button',{onclick:async()=>{if(!L.store.ready()){aiStatus.textContent='이 기기에는 AI 키가 없습니다';return;}generate.disabled=true;aiStatus.textContent='문항을 만들고 검증하고 있습니다…';try{const set=await build(aiSubject.value,topic.value);await L.store.put('bank',set);if(version!==L.routeVersion)return;aiStatus.textContent='검증한 문항을 저장했습니다.';aiPreview.replaceChildren();showSet(set,aiPreview);}catch(e){aiStatus.textContent=e.message;}finally{generate.disabled=false;}}},'AI 대비 문항 만들기');root.append(L.el('details',{},L.el('summary',{},'AI 대비 문항'),L.el('p',{class:'notice'},'모델이 모르는 최신 판례는 자료실에 넣은 것만 반영됩니다'),L.el('label',{for:aiSubject.id},'과목'),aiSubject,L.el('label',{for:topic.id},'주제 (선택)'),topic,generate,aiStatus,aiPreview));
    const showSet=(s,target)=>{target.append(L.el('h3',{},s.title));s.items.forEach(q=>{target.append(L.el('p',{},q.stem));if(q.source==='ai'){target.append(L.el('span',{class:'badge'},'AI 생성'),L.el('p',{class:'pre'},'근거: '+q.basis),L.el('p',{class:'pre'},'해설: '+q.explanation));(q.unverified||[]).forEach(n=>target.append(L.el('span',{class:'badge'},'원문 확인 필요 · '+n)));}});};
    const sets=await all();if(version!==L.routeVersion)return;root.append(L.el('h2',{},'저장한 세트'));sets.forEach(s=>{const box=L.el('details',{},L.el('summary',{},s.title+' · '+s.items.length+'문항')),actions=L.el('div',{class:'row'});showSet(s,box);if(!staticSets.has(s.id))actions.append(L.el('button',{class:'secondary',onclick:()=>{actions.replaceChildren(L.el('p',{},'이 세트를 지울까요? 풀이 기록은 남습니다.'),L.el('button',{onclick:async()=>{try{await L.store.remove('bank',s.id);L.go('bank');}catch(e){L.toast('세트를 지우지 못했습니다.');}}},'세트 삭제'),L.el('button',{class:'secondary',onclick:()=>L.go('bank')},'취소'));}},'세트 지우기'));box.append(actions);root.append(box);});
  };
})(LP);
