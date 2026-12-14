(function(L){
  'use strict';
  const bases={claude:'https://api.anthropic.com/v1',openai:'https://api.openai.com/v1',gemini:'https://generativelanguage.googleapis.com/v1beta'};
  const message=status=>status===401||status===403?'키가 맞지 않습니다':status===429?'사용량 한도에 걸렸습니다':'연결에 실패했습니다';
  const headers=d=>d.provider==='claude'?{'x-api-key':d.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}:d.provider==='gemini'?{'x-goog-api-key':d.key}:{Authorization:'Bearer '+d.key};
  const request=async(url,options)=>{try{const r=await fetch(url,options);if(!r.ok)throw new Error(message(r.status));return r;}catch(e){if(e instanceof TypeError)throw new Error('연결에 실패했습니다. file:// 보안(CORS) 또는 네트워크 제한일 수 있습니다. 이 회사로 재요청을 멈추고 연결 환경을 확인해 주세요.');throw e;}};
  const chat=id=>/^(gpt-|chatgpt-|o[134](?:-|$))/.test(id)&&!/(audio|realtime|transcri|tts|image|search|codex|instruct|embedding)/i.test(id);
  const preferred={claude:['claude-fable-5-2','claude-opus-5-5','claude-sonnet-5-5'],openai:['gpt-6.2-astra'],gemini:['gemini-4-carbon']};
  const limit=(d,n)=>{const model=d.models?.find(m=>m.id===d.model);return Math.min(n,model?.outputLimit||4096);};
  L.ai={message,chat,preferred,
    listModels:async()=>{const d=L.store.aiSettings();if(!d.key)throw new Error('키를 먼저 넣어 주세요.');let result=[],page='';do{
      const q=d.provider==='gemini'?(page?'?pageToken='+encodeURIComponent(page):''):d.provider==='claude'?(page?'?after_id='+encodeURIComponent(page):''):'';
      const data=await (await request(bases[d.provider]+'/models'+q,{headers:headers(d)})).json();
      const rows=d.provider==='gemini'?data.models||[]:data.data||[];
      result.push(...rows.filter(m=>d.provider==='gemini'?m.supportedGenerationMethods?.includes('generateContent'):d.provider==='openai'?chat(m.id):true).map(m=>({id:(m.id||m.name).replace(/^models\//,''),name:m.display_name||m.displayName||m.id,outputLimit:m.outputTokenLimit||m.max_output_tokens||((preferred[d.provider]||[]).includes(m.id)?128000:4096)})));
      page=d.provider==='gemini'?data.nextPageToken:d.provider==='claude'&&data.has_more?data.last_id:'';
    }while(page);if(!result.length)throw new Error('사용 가능한 대화 모델이 없습니다.');return result;},
    choose:(provider,models)=>preferred[provider].find(id=>models.some(m=>m.id===id))||models[0]?.id||'',
    generate:async({system,user,maxTokens=8192,onText=()=>{}})=>{
      const d=L.store.aiSettings();if(!d.key||!d.model)throw new Error('이 기기에는 AI 키가 없습니다');let url,body;
      const n=limit(d,maxTokens);
      if(d.provider==='claude'){url=bases.claude+'/messages';body={model:d.model,system,messages:[{role:'user',content:user}],max_tokens:n,stream:true};}
      else if(d.provider==='openai'){url=bases.openai+'/chat/completions';body={model:d.model,messages:[{role:'system',content:system},{role:'user',content:user}],max_completion_tokens:n,stream:true};}
      else{url=bases.gemini+'/models/'+encodeURIComponent(d.model)+':streamGenerateContent?alt=sse';body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:user}]}],generationConfig:{maxOutputTokens:n}};}
      const response=await request(url,{method:'POST',headers:{...headers(d),'Content-Type':'application/json'},body:JSON.stringify(body)});
      return L.ai.consume(response.body,d.provider,onText);
    },
    consume:async(body,provider,onText)=>{
      if(!body)throw new Error('연결에 실패했습니다');const reader=body.getReader(),decoder=new TextDecoder();let pending='',all='',completed=false,truncated=false;
      const event=block=>{const data=block.split('\n').filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');if(!data)return;if(data==='[DONE]'){completed=true;return;}const o=JSON.parse(data);if(o.error||o.type==='error')throw new Error(message(o.error?.status||o.error?.code));let text='';
        if(provider==='claude'){if(o.type==='content_block_delta'&&o.delta?.type==='text_delta')text=o.delta.text||'';if(o.type==='message_stop')completed=true;if(o.delta?.stop_reason==='max_tokens')truncated=true;}
        else if(provider==='openai'){text=o.choices?.[0]?.delta?.content||'';if(o.choices?.[0]?.finish_reason==='length')truncated=true;}
        else{const c=o.candidates?.[0];text=(c?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');if(c?.finishReason){completed=true;if(c.finishReason==='MAX_TOKENS')truncated=true;}}
        if(text){all+=text;onText(all);}
      };
      try{while(true){const {value,done}=await reader.read();pending+=done?decoder.decode():decoder.decode(value,{stream:true});pending=pending.replace(/\r\n/g,'\n');let i;while((i=pending.indexOf('\n\n'))>=0){event(pending.slice(0,i));pending=pending.slice(i+2);}if(done)break;}if(pending.trim())event(pending);if(!completed||!all.trim())throw new Error('결과 수신이 끝나지 않았습니다. 답안은 남아 있으니 다시 요청해 주세요.');if(truncated)throw new Error('출력 길이 한도에서 끊겼습니다. 더 짧게 다시 요청해 주세요.');return all;}finally{reader.releaseLock();}
    }
  };
})(LP);
