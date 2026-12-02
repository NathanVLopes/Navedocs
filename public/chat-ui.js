// Componente de mensagens para funcionários, sem HTML dinâmico e sem dados simulados.
const jsonHeaders={'Content-Type':'application/json'};
async function request(url,options={}){
 const response=await fetch(url,{credentials:'same-origin',cache:'no-store',...options});
 const value=await response.json().catch(()=>({}));
 if(!response.ok) {
  const error = new Error(value.error || `Falha na comunicação (${response.status}).`);
  error.status = response.status;
  throw error;
 }
 return value;
}
function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
function timeText(value){try{return new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});}catch{return value;}}
export function userAvatar(id,name,revision=''){
 const avatar=node('span','user-avatar',(name||'?').trim().slice(0,2).toLocaleUpperCase('pt-BR'));
 avatar.setAttribute('aria-hidden','true');
 if(id){
  const image=document.createElement('img');
  image.alt='';
  image.addEventListener('load',()=>avatar.replaceChildren(image),{once:true});
  image.src='/api/users/'+encodeURIComponent(id)+'/avatar'+(revision?'?v='+revision:'');
 }
 return avatar;
}
let onlineUsers=new Set();
function renderPresence(label){
 const online=onlineUsers.has(Number(label.dataset.presenceUser));
 label.textContent=online?'Online':'Offline';
 label.parentElement.classList.toggle('presence-online',online);
}
export function updatePresence(ids){
 onlineUsers=new Set(ids);
 document.querySelectorAll('[data-presence-user]').forEach(renderPresence);
}
export function presenceAvatar(id,name){
 const item=node('span','presence-avatar');
 const label=node('span','presence-label');
 label.dataset.presenceUser=id;
 item.append(userAvatar(id,name),label);
 renderPresence(label);
 return item;
}
function messageElement(message, viewerId) {
 const own = Number(message.sender_id) === viewerId && message.sender_type === 'staff';
 const author = own ? 'Você' : message.sender || (message.sender_type === 'staff' ? 'Servidor NAVETRAN' : 'Cidadão');
 const row = node('article', 'chat-message' + (own ? ' chat-own' : ''));
 const meta = node('div', 'chat-message-meta');
 if (!own) meta.append(userAvatar(message.sender_id, author));
 const content = node('div', 'chat-message-author');
 const time = node('time', '', timeText(message.created_at));
 time.dateTime = message.created_at;
 content.append(node('strong', '', author), time);
 meta.append(content);
 row.append(meta, node('p', 'chat-message-body', message.body));
 return row;
}

export function mountChat(container, url, title, isVisible = () => true, viewerId = null) {
 let disposed = false;
 let loading = false;
 let loadingHistory = false;
 let sending = false;
 let ready = false;
 let oldest = null;
 let newest = 0;
 let hasMore = false;

 const panel = node('section', 'chat-panel');
 const top = node('div', 'chat-panel-heading');
 const connection = node('span', 'chat-connection', 'Conectando…');
 connection.setAttribute('role', 'status');
 const reload = node('button', 'btn btn-secondary', 'Atualizar');
 reload.type = 'button';
 const controls = node('div', 'chat-heading-controls');
 controls.append(connection, reload);
 top.append(node('h3', '', title), controls);

 const status = node('p', 'chat-status');
 status.setAttribute('role', 'status');
 const older = node('button', 'btn btn-secondary chat-older', 'Carregar mensagens anteriores');
 older.type = 'button';
 older.hidden = true;
 const list = node('div', 'chat-messages');
 list.tabIndex = 0;
 list.setAttribute('aria-label', 'Histórico de mensagens');
 list.append(node('p', 'chat-empty', 'Carregando mensagens…'));
 const jump = node('button', 'btn btn-secondary chat-jump', 'Ver mensagens novas');
 jump.type = 'button';
 jump.hidden = true;

 const form = node('form', 'chat-compose');
 const label = node('label', 'field', 'Mensagem');
 const textarea = node('textarea', 'control');
 textarea.rows = 2;
 textarea.maxLength = 2000;
 textarea.required = true;
 textarea.placeholder = 'Escreva uma mensagem…';
 label.append(textarea);
 const actions = node('div', 'chat-actions');
 const count = node('small', 'chat-count');
 const send = node('button', 'btn btn-primary', 'Enviar mensagem');
 send.type = 'submit';
 actions.append(count, send);
 form.append(label, actions);
 panel.append(top, status, older, list, jump, form);
 container.replaceChildren(panel);

 const render = message => messageElement(message, viewerId);
 const nearBottom = () => list.scrollHeight - list.clientHeight - list.scrollTop < 40;
 function scrollToLatest() {
  list.scrollTop = list.scrollHeight;
  jump.hidden = true;
 }
 function syncCompose() {
  count.textContent = textarea.value.length + ' / ' + textarea.maxLength;
  send.disabled = sending || !ready || !textarea.value.trim();
 }
 textarea.addEventListener('input', syncCompose);
 list.addEventListener('scroll', () => { if (nearBottom()) jump.hidden = true; });
 jump.addEventListener('click', scrollToLatest);

 async function refresh({ report = false } = {}) {
  if (disposed || loading || !isVisible()) return;
  loading = true;
  reload.disabled = true;
  try {
   const data = await request(url);
   if (disposed) return;
   const items = data.items || [];
   const additions = items.filter(message => message.id > newest);
   const initial = newest === 0;
   const follow = initial || nearBottom();
   if (initial) list.replaceChildren(...(additions.length ? additions.map(render) : [node('p', 'chat-empty', 'Nenhuma mensagem ainda.')]));
   else if (additions.length) list.append(...additions.map(render));
   if (initial) {
    oldest = items[0]?.id || null;
    hasMore = Boolean(data.hasMore);
   }
   newest = additions.at(-1)?.id || newest;
   older.hidden = !hasMore;
   connection.textContent = 'Conectado';
   connection.dataset.state = 'ready';
   ready = true;
   if (report || status.dataset.connectionError) status.textContent = '';
   delete status.dataset.connectionError;
   if (additions.length && follow) scrollToLatest();
   else if (additions.length) jump.hidden = false;
  } catch (error) {
   if (disposed) return;
   ready = false;
   connection.textContent = error.status === 503 ? 'Indisponível' : 'Sem conexão';
   connection.dataset.state = 'error';
   status.textContent = error.status === 401 ? 'Sessão expirada. Entre novamente para usar o chat.' : error.message;
   status.dataset.connectionError = 'true';
   if (!newest) list.replaceChildren(node('p', 'chat-empty', 'Use Atualizar para tentar carregar as mensagens.'));
  } finally {
   loading = false;
   reload.disabled = false;
   syncCompose();
  }
 }

 older.addEventListener('click', async () => {
  if (!oldest || loadingHistory || disposed) return;
  loadingHistory = older.disabled = true;
  try {
   const data = await request(url + '?before=' + oldest);
   if (disposed) return;
   const previous = data.items || [];
   const height = list.scrollHeight;
   const scroll = list.scrollTop;
   list.prepend(...previous.map(render));
   list.scrollTop = scroll + list.scrollHeight - height;
   oldest = previous[0]?.id || oldest;
   hasMore = Boolean(data.hasMore);
   older.hidden = !hasMore;
  } catch (error) {
   if (!disposed) status.textContent = error.message;
  } finally {
   loadingHistory = older.disabled = false;
  }
 });

 form.addEventListener('submit', async event => {
  event.preventDefault();
  const body = textarea.value.trim();
  if (!body || sending || !ready || disposed) return;
  const draft = textarea.value;
  sending = true;
  syncCompose();
  status.textContent = 'Enviando mensagem…';
  try {
   await request(url, {method:'POST', headers:jsonHeaders, body:JSON.stringify({body})});
   if (disposed) return;
   if (textarea.value === draft) textarea.value = '';
   status.textContent = 'Mensagem enviada.';
   await refresh();
   scrollToLatest();
  } catch (error) {
   if (!disposed) status.textContent = 'Não foi possível enviar: ' + error.message;
  } finally {
   sending = false;
   syncCompose();
  }
 });
 reload.addEventListener('click', () => refresh({report:true}));
 const interval = setInterval(() => { if (!document.hidden) refresh(); }, 12000);
 syncCompose();
 refresh();
 const cleanup = () => { disposed = true; clearInterval(interval); };
 cleanup.refresh = refresh;
 return cleanup;
}
export async function showUnread(){
 const el=document.querySelector('#chat-unread');if(!el)return;
 const data=await request('/api/staff/chat/unread');const total=data.items.reduce((sum,item)=>sum+item.unread,0);
 el.hidden=!total;el.textContent=total>99?'99+':String(total);
 el.setAttribute('aria-label',total+' mensagens do cidadão não lidas');
 const container=document.querySelector('#chat-unread-list');
 if(container){container.hidden=!total;container.replaceChildren();const heading=node('strong','','Mensagens de cidadãos aguardando leitura');container.append(heading);
 for(const item of data.items){const row=node('div','chat-alert-item');const label=node('span','',item.protocol+' · '+item.unread+' nova(s)');const button=node('button','btn btn-secondary','Abrir solicitação');button.type='button';button.addEventListener('click',()=>document.dispatchEvent(new CustomEvent('navedocs-open-request',{detail:{id:item.id}})));row.append(label,button);container.append(row);}
 }

}
