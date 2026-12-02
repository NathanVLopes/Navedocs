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
const cpfField = form.elements.cpf;
const cpfError = document.querySelector('#upload-cpf-error');
const scale = document.querySelector('.upload-scale');
const scaleStatus = document.querySelector('#upload-scale-status');
const dataStep = document.querySelector('#upload-scale-data');
const docsStep = document.querySelector('#upload-scale-docs');
let phase = 'editing';

function validFiles(list) {
  return list.length >= 1 && list.length <= 8 && list.every(file => file.size <= 10 * 1024 * 1024);
}

function updateScale() {
  const list = Array.from(files.files);
  const needsCpfCorrection = cpfField.hasAttribute('aria-invalid');
  const dataReady = !needsCpfCorrection && form.elements.name.value.trim().length >= 3
    && cpfField.value.replace(/\D/g, '').length === 11 && Boolean(serviceSelect.value);
  const docsReady = validFiles(list);
  const received = phase === 'received';
  const state = phase !== 'editing' ? phase
    : dataReady && docsReady ? 'ready' : dataReady ? 'data' : docsReady ? 'docs' : 'idle';
  const description = {
    idle: 'Preencha os dados e selecione os documentos.',
    data: 'Agora selecione os documentos.',
    docs: 'Agora complete os dados da solicitação.',
    ready: 'Confira os dados e os anexos antes de enviar.',
    sending: 'Aguardando a confirmação de recebimento.',
    error: needsCpfCorrection ? 'Confira o CPF informado.' : 'Confira a mensagem no formulário.',
    received: 'Recebimento confirmado. Guarde seu número de protocolo.'
  }[state];
  scale.dataset.state = state;
  if (scaleStatus.textContent !== description) scaleStatus.textContent = description;
  dataStep.toggleAttribute('data-complete', received || dataReady);
  docsStep.toggleAttribute('data-complete', received || docsReady);
  dataStep.querySelector('dd').textContent = received ? 'Recebidos' : needsCpfCorrection ? 'Confira o CPF' : dataReady ? 'Preenchidos' : 'A preencher';
  docsStep.querySelector('dd').textContent = received ? 'Recebidos'
    : docsReady ? (list.length === 1 ? '1 selecionado' : list.length + ' selecionados') : 'A selecionar';
}

function clearCpfError() {
  cpfError.textContent = '';
  cpfField.removeAttribute('aria-invalid');
}

function updateDraft(event) {
  if (event.target === cpfField) clearCpfError();
  if (phase === 'error') phase = 'editing';
  updateScale();
}

form.addEventListener('input', updateDraft);
form.addEventListener('change', updateDraft);
window.addEventListener('pageshow', updateScale);

async function loadServices(){
  try {
    const response=await fetch('/api/services');
    if(!response.ok)throw new Error('Serviços indisponíveis.');
    const {services}=await response.json();
    if(!Array.isArray(services)||!services.length)throw new Error('Serviços indisponíveis.');
    serviceSelect.replaceChildren(new Option('Selecione uma opção',''),...services.map(service=>new Option(service,service)));
    serviceSelect.disabled=false;
    sendButton.disabled=false;
    updateScale();
  } catch {
    serviceSelect.replaceChildren(new Option('Serviços indisponíveis',''));
    show('Não foi possível carregar os serviços. Recarregue a página para tentar novamente.');
  }
}
loadServices();
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (phase === 'sending') return;
  message.className = '';
  message.textContent = '';
  clearCpfError();
  if (!validFiles(Array.from(files.files))) {
    show('Selecione de 1 a 8 documentos, com até 10 MB por arquivo.');
    phase = 'error';
    updateScale();
    return;
  }
  const submittedCpf = cpfField.value;
  sendButton.disabled = true;
  sendButton.textContent = 'Enviando documentos…';
  phase = 'sending';
  updateScale();
  try {
    const response = await fetch('/api/requests', {method: 'POST', body: new FormData(form)});
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Falha no envio.');
    document.querySelector('#protocol').textContent = data.protocol;
    document.querySelector('#chat-code').textContent = data.chatCode;
    try {
      sessionStorage.setItem('navedocs-chat-' + data.protocol, data.chatCode);
      sessionStorage.setItem('navedocs-last-protocol', data.protocol);
    } catch {
      // A receita do servidor continua disponível quando o navegador bloqueia o armazenamento.
    }
    document.querySelector('#form-view').classList.add('hidden');
    document.querySelector('#success-view').classList.remove('hidden');
    phase = 'received';
  } catch (error) {
    if (error.message.startsWith('CPF inválido') && cpfField.value === submittedCpf) {
      cpfField.setAttribute('aria-invalid', 'true');
      cpfError.textContent = error.message;
      cpfField.focus();
    } else {
      show(error.message);
    }
    phase = 'error';
  } finally {
    sendButton.disabled = false;
    sendButton.textContent = 'Enviar documentos →';
    updateScale();
  }
});
document.querySelector('#again').addEventListener('click', () => {
  form.reset();
  clearCpfError();
  document.querySelector('#file-list').replaceChildren();
  document.querySelector('#form-view').classList.remove('hidden');
  document.querySelector('#success-view').classList.add('hidden');
  phase = 'editing';
  updateScale();
});
