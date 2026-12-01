const trim = value => String(value || '').replace(/\s+/g, ' ').trim();
const clean = value => trim(value).replace(/^[\s:#.\-–]+/, '');

const labels = {
  ait: /(?:\bAIT\b|N[ÚU]MERO\s+(?:DO\s+)?AUTO|AUTO\s+DE\s+INFRA[ÇC][ÃA]O(?:\s+DE\s+TR[ÂA]NSITO)?|AUTO\s+N[º°])/i,
  placa: /\bPLACA(?:\s+DO\s+VE[ÍI]CULO)?\b/i,
  tipificacao: /(?:C[ÓO]DIGO\s+(?:DE\s+ENQUADRAMENTO|DA\s+INFRA[ÇC][ÃA]O)|ENQUADRAMENTO|TIPIFICA[ÇC][ÃA]O)/i,
  data: /(?:DATA\s+(?:E\s+HORA\s+)?DA\s+INFRA[ÇC][ÃA]O|DATA\s+DO\s+COMETIMENTO)/i,
  proprietario: /(?:NOME\s+(?:DO|DA)\s+PROPRIET[ÁA]RI[OA]|^PROPRIET[ÁA]RI[OA]\b)/i,
  condutor: /(?:NOME\s+(?:DO|DA)\s+CONDUTOR[A]?|^CONDUTOR[A]?\b)/i,
  infrator: /(?:NOME\s+(?:DO|DA)\s+INFRATOR[A]?|^INFRATOR[A]?\b)/i,
  marcaModelo: /MARCA\s*(?:\/|E)?\s*MODELO/i,
  cor: /\bCOR(?:\s+(?:PREDOMINANTE|DO\s+VE[ÍI]CULO))?\b/i,
};

const followingLabel = /(?:\b(?:CPF|CNPJ|CNH|RENAVAM|UF|MUNIC[ÍI]PIO|PLACA|CHASSI|COR|HORA|ESP[ÉE]CIE|CATEGORIA|DATA)\b|\bNOME\s+(?:DO|DA)\b|\bIDENTIFICA[ÇC][ÃA]O\b)/i;
const colors = /^(?:AMAREL[AO]|AZUL|BEGE|BRANC[AO]|CINZA|DOURAD[AO]|GREN[ÁA]|LARANJA|MARROM|PRATA|PRET[AO]|ROSA|ROX[AO]|VERDE|VERMELH[AO]|FANTASIA)(?:\s+(?:CLAR[AO]|ESCUR[AO]))?$/i;

function one(values) {
  const distinct = [...new Set(values.filter(Boolean))];
  return distinct.length === 1 ? distinct[0] : undefined;
}

function validDate(value) {
  if (!value) return undefined;
  const [day, month, year] = value.split('/').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCDate() === day && date.getUTCMonth() === month - 1 ? value : undefined;
}

export function extractAitFields(text) {
  const normal = String(text || '').slice(0, 100000).normalize('NFKC').replace(/\r/g, '');
  const lines = normal.split('\n').map(trim).filter(Boolean);
  const fields = {};
  const formats = {
    ait: value => value.match(/^(?:[A-Z]{1,3}\s*)?\d{7,12}\b/i)?.[0].replace(/\s/g, '').toUpperCase(),
    placa: value => value.match(/^[A-Z]{3}[ -]?\d[A-Z0-9]\d{2}\b/i)?.[0].replace(/[ -]/g, '').toUpperCase(),
    tipificacao: value => value.match(/^\d{4}\s*[-–.]?\s*\d\b/)?.[0].replace(/\D/g, '').replace(/^(\d{4})(\d)$/, '$1-$2'),
    data: value => validDate(value.match(/^\d{2}\/\d{2}\/20\d{2}\b/)?.[0]),
    proprietario: nameValue,
    condutor: nameValue,
    infrator: nameValue,
    marcaModelo: value => value.length >= 3 && value.length <= 100 && /[\p{L}]/u.test(value) && !/^(?:N[ÃA]O|SEM)\b/i.test(value) ? value : undefined,
    cor: value => colors.test(value) ? value : undefined,
  };
  for (const [field, label] of Object.entries(labels)) {
    const candidates = lines.flatMap((line, index) => {
      const match = label.exec(line);
      if (!match) return [];
      const tail = clean(line.slice(match.index + match[0].length));
      const candidate = tail || clean(lines[index + 1]);
      return [formats[field](trim(candidate.split(followingLabel, 1)[0]))];
    });
    const value = one(candidates);
    if (value) fields[field] = value;
  }

  const articles = [...normal.matchAll(/\bART(?:IGO)?\.?\s*(\d{1,3}(?:-[A-Z])?(?:\s*,?\s*(?:INCISO\s+)?[IVXLCDM]+)?)(?=\s+DO\s+CTB\b|\s*$)/gim)].map(match => trim(match[1]));
  const article = one(articles);
  if (article) fields.baseLegal = `Art. ${article} do CTB`;
  return fields;
}

function nameValue(value) {
  if (!/^[\p{L}][\p{L}\s.'’-]{3,99}$/u.test(value) || !/\s/.test(value)) return undefined;
  if (/^(?:N[ÃA]O|SEM|IGNORADO|N[ÚU]MERO|AUTO|DOCUMENTO)\b/i.test(value)) return undefined;
  return value;
}
