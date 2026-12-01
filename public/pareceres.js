import { bindAitReview, resetAitReview, startAitReview } from '/pareceres-ocr.js';
const $=s=>document.querySelector(s);
const fieldDefs=[['processo','Processo nº'],['ait','Auto de infração'],['tipificacao','Tipificação'],['data','Data da infração'],['marcaModelo','Marca/modelo'],['placa','Placa'],['cor','Cor'],['proprietario','Proprietário'],['condutor','Condutor'],['infrator','Infrator'],['requerente','Nome do requerente'],['baseLegal','Base legal']];
const textNames=['relatorio','tese','fundamentacao','conclusao','observacoes'];
const options={indeferido:[['auto_consistente','Auto consistente e regular'],['alegacoes_insuficientes','Alegações não comprovadas'],['provas_insuficientes','Provas insuficientes'],['ausencia_vicio','Vício formal não identificado'],['divergencia_nao_comprovada','Divergência não comprovada'],['outro','Outro fundamento de mérito']],deferido:[['irregularidade_ait','Inconsistência ou irregularidade do AIT'],['erro_material','Erro material relevante'],['sinalizacao_irregular','Sinalização irregular comprovada'],['outro','Outro fundamento']],nao_conhecido:[['intempestividade','Intempestividade'],['ilegitimidade','Ilegitimidade do requerente'],['representacao','Irregularidade de representação'],['outro','Outro impedimento processual']]};
let currentId=null,saving=false,importing=false,opening=false;
for(const [name,label] of fieldDefs){const field=document.createElement('label');field.textContent=label;const input=document.createElement('input');input.name=name;input.maxLength=240;input.autocomplete='off';field.append(input);$('#fields').append(field);}
const form=$('#editor');
function selectedReason(reason){const select=$('#motivo'),items=options[$('#resultado').value]||[];select.replaceChildren(new Option('Selecione o motivo',''),...items.map(([id,label])=>new Option(label,id)));select.disabled=!items.length;if(items.some(([id])=>id===reason))select.value=reason;}
$('#resultado').addEventListener('change',()=>selectedReason());selectedReason();
function notify(s,error=false){const e=$('#notice');e.textContent=s;e.className=error?'error':'';}
async function api(url,opts={}){const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...opts});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||('Falha HTTP '+r.status));return d;}
function docData(){const d={};for(const [name] of fieldDefs)d[name]=form.elements[name].value;for(const name of textNames)d[name]=form.elements[name].value;return d;}
function data(){return{resultado:$('#resultado').value,motivo:$('#motivo').value,requerenteTipo:$('#requerente-tipo').value,requestId:form.elements.requestId.value||null,documento:docData()};}
function fill(p){currentId=p?.id||null;$('#ait-upload').value='';const d=p?.documento||{};for(const [name] of fieldDefs)form.elements[name].value=d[name]||'';for(const n of textNames)form.elements[n].value=d[n]||'';$('#resultado').value=p?.resultado||'';selectedReason(p?.motivo);$('#requerente-tipo').value=p?.requerenteTipo||'proprietario';form.elements.requestId.value=p?.requestId||'';$('#editing-title').textContent=currentId?'Parecer #'+currentId:'Novo parecer';$('#ait-download').hidden=!p?.temAit;$('#ait-download').href=currentId?'/api/pareceres/'+currentId+'/ait':'#';$('#upload-status').textContent=p?.temAit?'AIT anexado: '+p.nomeAit:'Nenhum AIT anexado';$('#history').hidden=!currentId;resetAitReview(!!p?.temAit);}
async function reload(){try{const{items}=await api('/api/pareceres');$('#items').replaceChildren(...items.map(p=>{const b=document.createElement('button');b.type='button';b.className='side-list';b.dataset.id=p.id;b.setAttribute('aria-current',String(currentId===p.id));const h=document.createElement('strong');h.textContent=p.documento.ait||'Parecer #'+p.id;const m=document.createElement('small');m.textContent=p.documento.processo||'Sem número de processo';const s=document.createElement('small');s.textContent=(p.resultado==='nao_conhecido'?'Não conhecido':p.resultado==='indeferido'?'Indeferido':p.resultado==='deferido'?'Deferido':'Sem decisão')+' · Rascunho';b.append(h,m,s);b.addEventListener('click',()=>open(p.id));return b;}));}catch(e){notify(e.message,true);}}
async function open(id){if(importing||saving||opening)return;opening=true;try{const{parecer}=await api('/api/pareceres/'+id);fill(parecer);await reload();const{items}=await api('/api/pareceres/'+id+'/audit');$('#audit').replaceChildren(...items.map(x=>{const p=document.createElement('p');p.textContent=new Date(x.created_at).toLocaleString('pt-BR')+' · '+x.action+' · '+(x.username||'Sistema');return p;}));}catch(e){notify(e.message,true);}finally{opening=false;}}
$('#new').addEventListener('click',()=>{if(importing||saving||opening)return;fill(null);$('#audit').replaceChildren();notify('Selecione o Auto de Infração ou preencha o cabeçalho.');reload();});
$('#use-name').addEventListener('click',()=>{const name=$('#requerente-tipo').value;const person=form.elements[name];
 if(person?.value.trim())form.elements.requerente.value=person.value.trim();
 form.elements.requerente.focus();});
async function save(){
 if(saving)return null;
 if($('#resultado').value&&!$('#motivo').value){notify('Selecione o motivo do resultado.',true);return null;}
saving=true;$('#save').disabled=true;try{const existing=!!currentId;const d=await api(existing?'/api/pareceres/'+currentId:'/api/pareceres',{method:existing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data())});if(!existing)currentId=d.id;$('#editing-title').textContent='Parecer #'+currentId;notify('Rascunho salvo no banco de dados. Não está aprovado nem assinado.');await reload();return currentId;}catch(e){notify(e.message,true);return null;}finally{saving=false;$('#save').disabled=false;}}
form.addEventListener('submit',async ev=>{ev.preventDefault();if(!importing&&!opening)await save();});
const uploadInput = $('#ait-upload');
const uploadButton = $('#upload-button');
const uploadStatus = $('#upload-status');

async function importAit(file) {
  if (importing || saving || opening) return;
  if (!file) {
    uploadInput.click();
    return;
  }
  if (!['application/pdf','image/jpeg','image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    uploadStatus.textContent = 'Escolha um PDF, PNG ou JPG de até 10 MB.';
    return;
  }
  importing = true;
  uploadInput.disabled = uploadButton.disabled = true;
  try {
    const id = currentId || await save();
    if (!id) return;
    uploadStatus.textContent = 'Anexando o Auto de Infração…';
    const body = new FormData();
    body.append('ait', file, file.name);
    await api('/api/pareceres/' + id + '/ait', { method:'POST', body });
    uploadStatus.textContent = 'AIT anexado: ' + file.name;
    $('#ait-download').hidden = false;
    $('#ait-download').href = '/api/pareceres/' + id + '/ait';
    $('#history').hidden = false;
    await startAitReview(id, form, () => id === currentId);
    await reload();
  } catch (error) {
    uploadStatus.textContent = error.message;
  } finally {
    importing = false;
    uploadInput.disabled = uploadButton.disabled = false;
  }
}
uploadInput.addEventListener('change', () => importAit(uploadInput.files[0]));
uploadButton.addEventListener('click', () => importAit(uploadInput.files[0]));
document.addEventListener('paste', event => {
  const file = Array.from(event.clipboardData?.files || []).find(item => ['image/png','image/jpeg'].includes(item.type));
  if (!file) return;
  event.preventDefault();
  importAit(new File([file], file.type === 'image/png' ? 'print-ait.png' : 'print-ait.jpg', { type:file.type }));
});
$('#extract').addEventListener('click',async()=>{try{const{campos}=await api('/api/pareceres/interpretar-texto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texto:$('#ait-text').value})});const matched=Object.entries(campos);if(!matched.length){notify('Nenhum campo identificado. Confira ou preencha manualmente.',true);return;}for(const[name,value]of matched){const el=form.elements[name];if(el&&!el.value)el.value=value;}notify(matched.length+' campos sugeridos. Confira cada valor com o AIT original.');}catch(e){notify(e.message,true);}});
async function exportDocument(format, button) {
  if (importing || saving || opening) return;
  if (format === 'pdf' && !$('#resultado').value) {
    notify('Escolha o resultado e o motivo antes de salvar em PDF.', true);
    $('#resultado').focus();
    return;
  }
  button.disabled = true;
  try {
    const id = await save();
    if (!id) return;
    const response = await fetch('/api/pareceres/' + id + '/minuta.' + format, {
      credentials:'same-origin', cache:'no-store',
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw Error(result.error || 'Não foi possível gerar o arquivo.');
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parecer-minuta-' + id + '.' + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    notify(format === 'pdf' ? 'Minuta em PDF baixada.' : 'Minuta editável em Word baixada.');
  } catch (error) {
    notify(error.message,true);
  } finally {
    button.disabled = false;
  }
}
$('#pdf').addEventListener('click', event => exportDocument('pdf', event.currentTarget));
$('#word').addEventListener('click', event => exportDocument('docx', event.currentTarget));
bindAitReview(form, () => currentId, async () => {
  if (importing || saving || opening || !currentId) return;
  const id = currentId;
  importing = true;
  try {
    await startAitReview(id, form, () => id === currentId);
  } finally {
    importing = false;
  }
});
fill(null);reload();
