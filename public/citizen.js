import './receipt-page.js';
const form=document.querySelector('#request-form'), files=document.querySelector('#documents'),message=document.querySelector('#form-message');

if (/^\/interno\/?$/i.test(window.location.pathname)) {
  const actions = document.createElement('div');
  actions.className = 'receipt-actions';
  const back = document.createElement('a');
  back.className = 'btn btn-secondary';
  back.href = '/admin';
  back.textContent = 'Voltar ao painel';
  actions.append(back);
  form.closest('.form-card').append(actions);
}

document.querySelector('#cpf').addEventListener('input',e=>{let v=e.target.value.replace(/\D/g,'').slice(0,11);e.target.value=v.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/,'$1.$2.$3').replace(/\.(\d{3})(\d)/,'.$1-$2')});
files.addEventListener('change',()=>{document.querySelector('#file-list').replaceChildren(...Array.from(files.files).map(f=>{const li=document.createElement('li');li.textContent=`${f.name} (${(f.size/1024/1024).toFixed(1)} MB)`;return li;}));});
function show(text,error=true){message.className='notice '+(error?'error':'success');message.textContent=text;}
const serviceSelect=form.elements.service;
const sendButton=document.querySelector('#send-btn');
async function loadServices(){
  try {
    const response=await fetch('/api/services');
    if(!response.ok)throw new Error('Serviços indisponíveis.');
    const {services}=await response.json();
    if(!Array.isArray(services)||!services.length)throw new Error('Serviços indisponíveis.');
    serviceSelect.replaceChildren(new Option('Selecione uma opção',''),...services.map(service=>new Option(service,service)));
    serviceSelect.disabled=false;
    sendButton.disabled=false;
  } catch {
    serviceSelect.replaceChildren(new Option('Serviços indisponíveis',''));
    show('Não foi possível carregar os serviços. Recarregue a página para tentar novamente.');
  }
}
loadServices();
form.addEventListener('submit',async e=>{e.preventDefault();message.className='';message.textContent='';const list=Array.from(files.files);if(!list.length||list.length>8||list.some(f=>f.size>10*1024*1024)){show('Selecione de 1 a 8 documentos, com até 10 MB por arquivo.');return;}const b=document.querySelector('#send-btn');b.disabled=true;b.textContent='Enviando documentos…';try{const response=await fetch('/api/requests',{method:'POST',body:new FormData(form)});const data=await response.json();if(!response.ok)throw Error(data.error||'Falha no envio.');document.querySelector('#protocol').textContent=data.protocol;document.querySelector('#chat-code').textContent=data.chatCode;sessionStorage.setItem('navedocs-chat-'+data.protocol,data.chatCode);sessionStorage.setItem('navedocs-last-protocol',data.protocol);document.querySelector('#form-view').classList.add('hidden');document.querySelector('#success-view').classList.remove('hidden');}catch(err){show(err.message);}finally{b.disabled=false;b.textContent='Enviar documentos →';}});
document.querySelector('#again').addEventListener('click',()=>{form.reset();document.querySelector('#file-list').replaceChildren();document.querySelector('#form-view').classList.remove('hidden');document.querySelector('#success-view').classList.add('hidden');});
