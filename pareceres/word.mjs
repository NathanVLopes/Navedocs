import archiver from 'archiver';
import { PassThrough } from 'node:stream';
import { finished } from 'node:stream/promises';

const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/[<>&"']/g, char => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;' })[char]);

function paragraph(text, bold = false) {
  return `<w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
}

export async function generateParecerWord(record, motives, applicants) {
  const data = JSON.parse(record.documento_json);
  const result = data.decisaoPendente ? '' : { deferido:'Deferido', indeferido:'Indeferido', nao_conhecido:'Não conhecido' }[record.resultado];
  const fields = [
    ['Processo nº', data.processo], ['Auto de infração', data.ait], ['Tipificação', data.tipificacao],
    ['Data da infração', data.data], ['Marca/modelo', data.marcaModelo], ['Placa', data.placa],
    ['Cor', data.cor], ['Proprietário', data.proprietario], ['Condutor', data.condutor],
    ['Infrator', data.infrator], ['Requerente', data.requerente], ['Tipo do requerente', applicants[record.requerente_tipo]],
    ['Base legal', data.baseLegal], ['Resultado', result], ['Motivo', data.decisaoPendente ? '' : motives[record.motivo]],
  ];
  const sections = [
    ['Relatório', data.relatorio], ['Tese defensiva', data.tese], ['Parecer / Fundamentação', data.fundamentacao],
    ['Conclusão', data.conclusao], ['Observações', data.observacoes],
  ];
  const body = [
    paragraph('ESTADO DE SANTA CATARINA · PREFEITURA MUNICIPAL DE NAVEGANTES'),
    paragraph('NAVETRAN · PARECER ADMINISTRATIVO DE TRÂNSITO', true),
    paragraph('MINUTA SEM ASSINATURA', true),
    ...fields.map(([label, value]) => paragraph(`${label}: ${value || ''}`)),
    ...sections.flatMap(([label, value]) => [paragraph(label, true), ...String(value || '').split(/\r?\n/).map(line => paragraph(line))]),
  ].join('');

  const entries = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:right="1100" w:bottom="1200" w:left="1100"/></w:sectPr></w:body></w:document>`,
  };
  const zip = archiver('zip');
  const output = new PassThrough();
  const chunks = [];
  output.on('data', chunk => chunks.push(chunk));
  zip.on('error', error => output.destroy(error));
  const done = finished(output);
  zip.pipe(output);
  for (const [name, content] of Object.entries(entries)) {
    zip.append('<?xml version="1.0" encoding="UTF-8"?>' + content, { name });
  }
  await Promise.all([zip.finalize(), done]);
  return Buffer.concat(chunks);
}
