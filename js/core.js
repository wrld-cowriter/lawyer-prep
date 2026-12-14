/* All application APIs live under LP; ordinary scripts work from file://. */
window.LP = window.LP || {};
(function(L){
  'use strict';
  L.routes={}; L.cleanup=null; L.routeVersion=0;
  L.$=(s,root=document)=>root.querySelector(s);
  L.el=(tag,attrs={},...children)=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>{if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='class')e.className=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v);});children.flat().forEach(c=>{if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));});return e;};
  L.escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  L.markdown=s=>{
    const lines=L.escape(s).split(/\r?\n/);let out='',list=false;
    const inline=t=>t.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
    const cells=t=>t.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      if(line.includes('|')&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1])){
        if(list){out+='</ul>';list=false;}out+='<div class="table-wrap"><table><thead><tr>'+cells(line).map(x=>'<th>'+inline(x)+'</th>').join('')+'</tr></thead><tbody>';i+=2;
        for(;i<lines.length&&lines[i].includes('|');i++)out+='<tr>'+cells(lines[i]).map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>';
        i--;out+='</tbody></table></div>';continue;
      }
      const item=/^\s*(?:[-*]|\d+\.)\s+(.+)/.exec(line);
      if(item){if(!list){out+='<ul>';list=true;}out+='<li>'+inline(item[1])+'</li>';continue;}
      if(list){out+='</ul>';list=false;}
      const h=/^(#{1,6})\s+(.+)/.exec(line);out+=h?'<h'+Math.min(3,h[1].length)+'>'+inline(h[2])+'</h'+Math.min(3,h[1].length)+'>':line?'<p>'+inline(line)+'</p>':'';
    }return out+(list?'</ul>':'');
  };
  L.id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  L.date=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  L.days=(date,today=L.date())=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  L.toast=m=>{const e=L.$('#toast');e.textContent=m;e.hidden=false;clearTimeout(L.toastId);L.toastId=setTimeout(()=>{e.hidden=true;},4000);};
  L.go=hash=>{if(location.hash==='#'+hash)L.route();else location.hash=hash;};
  L.route=async()=>{const n=++L.routeVersion;if(L.cleanup){L.cleanup();L.cleanup=null;}const route=(location.hash.slice(1)||'home').split('/');const root=L.$('#view');root.replaceChildren();root.className='';document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+route[0])a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});try{await (L.routes[route[0]]||L.routes.home)(root,route.slice(1),n);}catch(e){if(n===L.routeVersion)root.append(L.el('p',{class:'error',role:'alert'},e.message||'화면을 열지 못했습니다.'));}};
  L.start=async()=>{try{await L.store.open();L.store.shared();window.addEventListener('hashchange',L.route);L.route();L.sync?.start().catch(()=>{});}catch(e){L.$('#view').append(L.el('p',{class:'error'},'기기 저장소를 열지 못했습니다. 브라우저의 저장 허용 설정을 확인해 주세요.'));}};
  L.routes.quiz=root=>root.append(L.el('p',{},'준비 중'));
})(LP);
