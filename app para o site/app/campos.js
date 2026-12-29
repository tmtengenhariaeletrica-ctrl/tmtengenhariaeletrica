// Formulários montados a partir da descrição das telas que vem do programa do computador.
import { $, $$, db, esc, icone, sim, vazio, aviso, numBR } from './base.js';
import { S, guardarArquivo } from './sinc.js';

/** [chave, rótulo, tipo, padrão, opções, obrigatório] → objeto. Cadastros usam [chave, rótulo, tipo, opções]. */
export const campo = (c) => (Array.isArray(c) ? { k: c[0], r: c[1], t: c[2], p: c[3], o: c[4], ob: c[5] === true } : c);
export const campoCadastro = ([k, r, t, o]) => ({ k, r, t: t === 'entry' ? 'texto' : t, o });

const NUMERICO = /(^|_)(w|kw|kva|kv|ka|m|m2|pct|a|qtd|fp|fd|ng|km|horas|valor|minimo|dias|area|altura|largura|comprimento|temperatura|agrupados|unidades|colunas|limite|icc|i2t|total|dv|meses|n)$|^(valor|area|demanda|dv_|icc|icn|temperatura|comprimento|largura|altura)/;
const opcoes = (o, v) => (o || []).map((x) => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b === '' ? '(nenhum)' : b)}</option>`; }).join('');

export function htmlCampo(c0, valor) {
  const c = campo(c0);
  if (c.k.startsWith('--')) return `<h3 class="grupo">${esc(c.r)}</h3>`;
  const v = valor ?? c.p ?? '';
  const id = 'c-' + c.k.replace(/\W/g, '_');
  const at = `id="${id}" data-k="${esc(c.k)}" data-t="${c.t}"`;
  const rot = `<label for="${id}">${esc(c.r)}${c.ob ? ' <b class="ob" title="obrigatório">*</b>' : ''}</label>`;
  if (c.t === 'check') return `<label class="chave"><span>${esc(c.r)}</span><input type="checkbox" ${at}${sim(v) ? ' checked' : ''}></label>`;
  let e;
  if (c.t === 'combo') {
    const tem = (c.o || []).some((x) => String(Array.isArray(x) ? x[0] : x) === String(v));
    e = `<select ${at}>${tem ? '' : `<option value="${esc(v)}" selected>${esc(v || 'Escolha…')}</option>`}${opcoes(c.o, v)}</select>`;
  } else if (c.t === 'combo_livre') e = `<input ${at} value="${esc(v)}" list="${id}-l" autocomplete="off"><datalist id="${id}-l">${opcoes(c.o)}</datalist>`;
  else if (c.t === 'longo') e = `<textarea ${at} rows="3">${esc(v)}</textarea>`;
  else if (c.t === 'data') e = `<input type="date" ${at} value="${esc(String(v).slice(0, 10))}">`;
  else if (c.t === 'datahora') e = `<input type="datetime-local" ${at} value="${esc(String(v).slice(0, 16))}">`;
  else if (c.t === 'arquivo') e = `<div class="fotos" ${at} data-v="${esc(v)}"></div>`;
  else if (c.t === 'marcar') e = `<div class="marcar" ${at}>${c.o.map((x) => `<label class="chave"><span>${esc(x)}</span><input type="checkbox" value="${esc(x)}"${(v || []).includes(x) ? ' checked' : ''}></label>`).join('')}</div>`;
  else if (c.t === 'botoes') e = `<div class="escolha" role="radiogroup" ${at}>${c.o.map((x) => `<button type="button" role="radio" aria-checked="${x === v}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
  else {
    const tipo = { telefone: 'tel', email: 'email' }[c.k] || 'text';
    const im = NUMERICO.test(c.k) ? ' inputmode="decimal"' : c.k === 'cep' || c.k === 'cpf_cnpj' ? ' inputmode="numeric"' : '';
    e = `<input type="${tipo}" ${at} value="${esc(v)}"${im} autocomplete="off">`;
  }
  return `<div class="campo">${rot}${e}${c.dica ? `<small>${esc(c.dica)}</small>` : ''}</div>`;
}
export const htmlCampos = (cs, vals = {}) => cs.map((c) => htmlCampo(c, vals[campo(c).k])).join('');

export function ler(raiz) {
  const d = {};
  for (const e of $$('[data-k]', raiz)) {
    const t = e.dataset.t;
    d[e.dataset.k] = t === 'check' ? e.checked : t === 'arquivo' ? e.dataset.v
      : t === 'marcar' ? $$('input:checked', e).map((x) => x.value)
        : t === 'botoes' ? $('[aria-checked=true]', e)?.dataset.v || '' : t === 'longo' ? e.value.trim() : e.value;
  }
  return d;
}
export function por(raiz, k, v) {
  const e = $(`[data-k="${CSS.escape(k)}"]`, raiz);
  if (e) { if (e.type === 'checkbox') e.checked = sim(v); else e.value = v; }
}
/** Primeiro campo obrigatório vazio: mostra e devolve true. */
export function faltando(raiz, cs) {
  for (const c of cs.map(campo)) {
    const e = c.ob && $(`[data-k="${CSS.escape(c.k)}"]`, raiz);
    if (e && vazio(e.value)) { aviso(`Preencha: ${c.r}`, 'erro'); e.focus(); return true; }
  }
  return false;
}

/** Liga os botões de escolha e as fotos dos campos dentro de raiz. */
export function ativar(raiz, aoMudar = () => {}) {
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('.escolha button');
    if (!b) return;
    const era = b.getAttribute('aria-checked') === 'true';
    $$('button', b.parentNode).forEach((x) => x.setAttribute('aria-checked', 'false'));
    b.setAttribute('aria-checked', String(!era));
    aoMudar();
  });
  raiz.addEventListener('input', aoMudar);
  $$('.fotos', raiz).forEach((f) => ativarFotos(f, aoMudar));
}

const nomeCurto = (x) => x.split(/[\\/]/).pop();
export const listaFotos = (v) => String(v || '').split(';').map((x) => x.trim()).filter(Boolean);
export async function miniatura(x) {
  const a = x.startsWith('cel:') && await db.anexo(x.slice(4));
  return a && /^image/.test(a.blob.type) ? `<img src="${URL.createObjectURL(a.blob)}" alt="">` : `<span class="nomefoto">${icone('artes')}${esc(a?.original || nomeCurto(x))}</span>`;
}
function ativarFotos(f, aoMudar) {
  const desenhar = async () => {
    const l = listaFotos(f.dataset.v);
    const minis = await Promise.all(l.map(miniatura));
    f.innerHTML = minis.map((m, i) => `<div class="mini">${m}<button type="button" data-tirar="${i}" aria-label="Tirar esta foto">${icone('x')}</button></div>`).join('')
      + `<label class="addfoto">${icone('camera')}<span>Adicionar foto</span><input type="file" accept="image/*" multiple hidden></label>`;
  };
  f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tirar]');
    if (b) { const l = listaFotos(f.dataset.v); l.splice(+b.dataset.tirar, 1); f.dataset.v = l.join('; '); desenhar(); aoMudar(); }
  });
  f.addEventListener('change', async (e) => {
    e.stopPropagation();
    try {
      for (const a of e.target.files) f.dataset.v = [...listaFotos(f.dataset.v), 'cel:' + (await guardarArquivo(a)).nome].join('; ');
    } catch (er) { aviso(er.message, 'erro'); }
    await desenhar();
    aoMudar();
  });
  desenhar();
}

/** Lista de distribuidoras com as do estado primeiro, como 'Cemig (MG)'. */
export function distribuidoras(uf) {
  const D = S.telas.distribuidoras, rot = (u) => [...(D[u] || [])].sort((a, b) => a.localeCompare(b)).map((d) => `${d} (${u})`);
  return [...rot(uf), ...Object.keys(D).filter((u) => u !== uf).sort().flatMap(rot)];
}
export const valorTxt = (v) => (vazio(v) ? '' : numBR(v));
