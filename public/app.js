const $=id=>document.getElementById(id);let current=null,revision=0;const kind=document.body.dataset.app;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function invalidate(){revision++;current=null;$('json').disabled=true;$('csv').disabled=true;$('results').replaceChildren(el('p','Input changed. Run to refresh the result.','muted'));$('metrics').replaceChildren();$('status').textContent='Edited input — results are stale.'}
function download(name,text,type='application/json'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function request(url,input){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});if(!r.ok)throw Error((await r.json()).error);return r}
function details(label,data){const d=el('details');d.append(el('summary',label),el('pre',JSON.stringify(data,null,2)));return d}
function show(result){$('metrics').replaceChildren();for(const[k,v]of Object.entries(result.metrics)){const card=el('div',undefined,'metric');card.append(el('strong',String(v)),el('span',k));$('metrics').append(card)}$('results').replaceChildren();render(result);$('results').append(details('Complete result and model evidence',result));$('json').disabled=false;$('csv').disabled=false}
$('run').onclick=async()=>{const ticket=++revision;$('status').className='';$('status').textContent='Running…';current=null;$('json').disabled=true;$('csv').disabled=true;$('results').replaceChildren();$('metrics').replaceChildren();try{const input=JSON.parse($('input').value);const result=await(await request('/api/run',input)).json();if(ticket!==revision)return;current={input,result};show(result);$('status').textContent='Run complete. Input and result saved locally.'}catch(e){if(ticket!==revision)return;$('status').textContent=e.message;$('status').className='error'}};
$('input').addEventListener('input',invalidate);
$('import').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 invalidate();const ticket=revision;$('status').className='';$('status').textContent='Reading imported input…';
 try{
  if(file.size>1000000)throw Error('Input exceeds 1 MB');
  const text=await file.text();if(ticket!==revision)return;
  const data=JSON.parse(text);if(data===null||typeof data!=='object')throw Error('Imported input must be a JSON object');
  $('input').value=JSON.stringify(data.input??data.snapshot?.input??data,null,2);
  $('status').textContent='Imported input. Run to compute results.';
 }catch(error){if(ticket!==revision)return;$('status').textContent=error.message;$('status').className='error'}
};
$('json').onclick=()=>current&&download(kind+'-result.json',JSON.stringify(current,null,2));$('csv').onclick=async()=>{try{if(!current)return;const input=current.input;const response=await request('/api/export.csv',input);download(kind+'-report.csv',await response.text(),'text/csv')}catch(e){$('status').textContent=e.message}};
$('saved').onclick=async()=>{
 invalidate();const ticket=revision;$('status').className='';$('status').textContent='Loading saved input…';
 try{
  const response=await fetch('/api/saved');const saved=await response.json();if(ticket!==revision)return;
  if(!response.ok)throw Error(saved.error??'Unable to load saved input');
  if(!saved.input||typeof saved.input!=='object')throw Error('Saved input is invalid');
  $('input').value=JSON.stringify(saved.input,null,2);
  $('status').textContent='Saved input restored. Run to recompute.';
 }catch(error){if(ticket!==revision)return;$('status').textContent=error.message;$('status').className='error'}
};
fetch('/api/presets').then(r=>r.json()).then(presets=>{for(const p of presets){const option=el('option',p.name);option.value=p.name;$('preset').append(option)}const select=()=>{$('input').value=JSON.stringify(presets.find(p=>p.name===$('preset').value).input,null,2);invalidate()};$('preset').onchange=select;select()}).catch(e=>{$('status').textContent=e.message});
function render(result){$('results').append(el('h2','Include dependency graph'));const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');const width=700,height=Math.max(180,result.graph.nodes.length*85);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','img');svg.setAttribute('aria-label','Template include dependency graph');const make=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,v);return node};const defs=make('defs',{}),marker=make('marker',{id:'arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto'});marker.append(make('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#8d9cae'}));defs.append(marker);svg.append(defs);const positions=new Map(result.graph.nodes.map((n,i)=>[n,{x:i%2?420:30,y:30+i*75}]));for(const edge of result.graph.edges){const a=positions.get(edge.from),b=positions.get(edge.to);if(a&&b){let d;if(edge.from===edge.to)d=`M ${a.x+220} ${a.y+10} C ${a.x+280} ${a.y-20}, ${a.x+280} ${a.y+65}, ${a.x+224} ${a.y+35}`;else{const down=b.y>a.y;const sy=down?a.y+45:a.y,ty=down?b.y-3:b.y+48;d=`M ${a.x+110} ${sy} C ${a.x+110} ${(sy+ty)/2}, ${b.x+110} ${(sy+ty)/2}, ${b.x+110} ${ty}`}svg.append(make('path',{d,class:'edge',fill:'none'}))}}for(const[name,p]of positions){svg.append(make('rect',{x:p.x,y:p.y,width:220,height:45,rx:8,class:'graphnode'}));const text=make('text',{x:p.x+12,y:p.y+28,class:'graphtext'});text.textContent=name;svg.append(text)}$('results').append(svg);for(const d of result.diagnostics)$('results').append(el('p',d.message,'error'));const outputs=el('div',undefined,'output');for(const[label,value]of [['Reference output',result.reference],['Migrated output',result.output]]){const box=el('div');box.append(el('h3',label),el('pre',value??'Rendering blocked by diagnostics'));outputs.append(box)}$('results').append(outputs,details('Migrated component tree',result.components),details('Parsed AST with source locations',result.ast));}

document.querySelector('label.file').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('import').click()}});
