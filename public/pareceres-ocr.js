const $ = selector => document.querySelector(selector);
const rows = $('#ocr-review-rows');
const panel = $('#ocr-review');
const notice = $('#ocr-notice');
const labelMap = {
  ait:'Auto de infração', tipificacao:'Tipificação', data:'Data da infração', marcaModelo:'Marca/modelo',
  placa:'Placa', cor:'Cor', proprietario:'Proprietário', condutor:'Condutor', infrator:'Infrator', baseLegal:'Base legal',
};
let reviewId = null;

export function resetAitReview(hasAit) {
  reviewId = null;
  panel.hidden = true;
  rows.replaceChildren();
  notice.textContent = '';
  $('#ocr-run').disabled = !hasAit;
}

function addConflict(key, suggested, existing) {
  const row = document.createElement('div');
  row.className = 'ocr-row';
  const label = document.createElement('label');
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.dataset.field = key;
  label.append(check, document.createTextNode(labelMap[key]));
  const input = document.createElement('input');
  input.type = 'text';
  input.value = suggested;
  input.maxLength = 240;
  input.setAttribute('aria-label', 'Valor reconhecido para ' + labelMap[key]);
  const old = document.createElement('small');
  old.textContent = 'Valor no cabeçalho: ' + existing;
  row.append(label, input, old);
  rows.append(row);
}

export async function startAitReview(id, form, isCurrent) {
  if (!id) return;
  reviewId = id;
  const button = $('#ocr-run');
  button.disabled = true;
  notice.textContent = 'Lendo o Auto de Infração…';
  panel.hidden = true;
  rows.replaceChildren();
  try {
    const response = await fetch('/api/pareceres/' + encodeURIComponent(id) + '/extrair-ait', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
    });
    const result = await response.json().catch(() => ({}));
    if (!isCurrent()) return;
    if (!response.ok) throw Error(result.error || `Falha HTTP ${response.status}`);
    let filled = 0;
    for (const [key, value] of Object.entries(result.campos || {})) {
      const field = form.elements[key];
      if (!Object.hasOwn(labelMap, key) || !field || typeof value !== 'string' || !value.trim()) continue;
      const suggested = value.trim();
      const existing = field.value.trim();
      if (!existing) {
        field.value = suggested;
        filled++;
      } else if (existing !== suggested) {
        addConflict(key, suggested, existing);
      }
    }
    panel.hidden = !rows.childElementCount;
    notice.textContent = filled
      ? `${filled} campo(s) preenchido(s) no cabeçalho. Confira os dados antes de salvar.`
      : rows.childElementCount ? 'Confira as diferenças encontradas no AIT.'
      : Object.keys(result.campos || {}).length ? 'Os dados reconhecidos já estão no cabeçalho.' : result.aviso;
  } catch (error) {
    if (isCurrent()) notice.textContent = error.message;
  } finally {
    if (isCurrent()) button.disabled = false;
  }
}

export function bindAitReview(form, currentId, run) {
  $('#ocr-run').addEventListener('click', run);
  $('#ocr-cancel').addEventListener('click', () => {
    panel.hidden = true;
    rows.replaceChildren();
    notice.textContent = 'Os valores do cabeçalho foram mantidos.';
  });
  $('#ocr-apply').addEventListener('click', () => {
    if (reviewId !== currentId()) return;
    let count = 0;
    for (const row of rows.children) {
      const cb = row.querySelector('input[type=checkbox]');
      if (!cb.checked) continue;
      const input = row.querySelector('input[type=text]');
      const field = form.elements[cb.dataset.field];
      if (!field || !input.value.trim()) continue;
      field.value = input.value.trim();
      count++;
    }
    panel.hidden = true;
    rows.replaceChildren();
    notice.textContent = `${count} campo(s) atualizado(s). Salve o rascunho para guardar as alterações.`;
  });
}
