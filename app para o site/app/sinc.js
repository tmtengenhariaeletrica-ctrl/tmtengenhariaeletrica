// Dados do app: a última cópia vinda do computador + as alterações feitas aqui que ele ainda não aplicou.
import { db, agoraLocal, clonar, diasAte, hoje, numero, somarDias, vazio } from './base.js';

export const S = {
  cfg: null, estado: null, telas: null, ops: [], avisos: [],
  rodando: false, erro: '', ultima: null,
};
const ouvintes = new Set();
export const aoMudar = (f) => ouvintes.add(f);
const mudou = (que) => { cache = null; ouvintes.forEach((f) => f(que)); };

export async function carregar() {
  [S.cfg, S.estado, S.telas, S.avisos, S.ultima] = await Promise.all(['cfg', 'estado', 'telas', 'avisos', 'ultima'].map(db.ler));
  S.avisos ||= [];
  S.ops = (await db.ops()).sort((a, b) => (a.nome < b.nome ? -1 : 1));
}

// ------------------------------------------------------------- conexão
export function lerCodigo(txt) {
  try {
    const c = String(txt).trim().split('#c=').pop();
    const o = JSON.parse(atob(c.replace(/-/g, '+').replace(/_/g, '/')));
    if (/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(o.u) && o.k?.length >= 32) return { u: o.u, k: o.k };
  } catch { /* não é um código de conexão */ }
  return null;
}
export async function conectar(cfg) {
  const r = await ponte({ op: 'ping' }, cfg);
  if (r.estado === false) throw new Error('A ligação funciona, mas os dados ainda não chegaram ao Drive. Espere um minuto e tente de novo.');
  S.cfg = cfg;
  await db.gravar('cfg', cfg);
  navigator.storage?.persist?.();
  await sincronizar();
  if (!S.estado || !S.telas) throw new Error(S.erro || 'Os dados não vieram completos. Tente de novo.');
}
export async function desconectar() {
  await db.limpar();
  Object.assign(S, { cfg: null, estado: null, telas: null, ops: [], avisos: [], erro: '', ultima: null });
}

async function ponte(corpo, cfg = S.cfg) {
  let r;
  try {
    // text/plain: o Google não responde à consulta prévia (CORS) que outros tipos exigem
    r = await fetch(cfg.u, { method: 'POST', body: JSON.stringify({ ...corpo, chave: cfg.k }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
  } catch { throw Object.assign(new Error('Sem internet'), { semRede: true }); }
  let j;
  try { j = await r.json(); } catch { throw new Error('A ponte do Google não respondeu como esperado. Refaça o passo 2 no computador.'); }
  if (j.erro === 'chave') throw new Error('A chave foi trocada no computador. Conecte este celular de novo.');
  if (j.erro === 'sem-dados') throw new Error('O computador ainda não enviou os dados. Abra o programa no PC.');
  if (j.erro) throw new Error(j.erro);
  return j;
}
export const listarArquivos = async (cliente, obra) => (await ponte({ op: 'arquivos', cliente, obra })).arquivos;

const base64 = (blob) => new Promise((ok, erro) => {
  const f = new FileReader();
  f.onload = () => ok(f.result.split(',')[1] || '');
  f.onerror = () => erro(f.error);
  f.readAsDataURL(blob);
});

// ------------------------------------------------------------- sincronização
let deNovo = false;
export async function sincronizar() {
  if (!S.cfg) return;
  if (S.rodando) { deNovo = true; return; }
  S.rodando = true;
  mudou('rede');
  let trouxe = false;
  try {
    await enviar();
    trouxe = await receber();
    S.erro = '';
    S.ultima = new Date().toISOString();
    await db.gravar('ultima', S.ultima);
  } catch (e) {
    S.erro = e.semRede ? 'Sem internet. O que você fizer fica guardado e vai quando a conexão voltar.' : e.message;
  }
  S.rodando = false;
  mudou(trouxe ? 'dados' : 'rede');
  if (deNovo) { deNovo = false; sincronizar(); }
}

async function enviar() {
  const falta = S.ops.filter((o) => !o.enviada);
  const marcar = async (os) => { for (const o of os) { o.enviada = true; await db.gravarOp(o); } };
  // primeiro os textos (leves); depois as fotos, uma a uma: com sinal fraco o principal já foi
  const leves = falta.filter((o) => !o.dados.anexo);
  for (let i = 0; i < leves.length; i += 40) {
    const lote = leves.slice(i, i + 40);
    await ponte({ op: 'enviar', ops: lote.map(({ nome, dados }) => ({ nome, dados })) });
    await marcar(lote);
  }
  for (const o of falta.filter((x) => x.dados.anexo)) {
    const a = await db.anexo(o.dados.anexo);
    if (a) await ponte({ op: 'anexo', nome: a.nome, tipo: a.blob.type, base64: await base64(a.blob) });
    await ponte({ op: 'enviar', ops: [{ nome: o.nome, dados: o.dados }] });
    await marcar([o]);
    mudou('rede');
  }
}

async function receber() {
  const r = await ponte({ op: 'ler', nome: 'estado.json', desde: S.estado ? await db.ler('versao') : '' });
  if (r.dados) {
    S.estado = r.dados;
    await db.gravar('estado', r.dados);
    await db.gravar('versao', r.versao);
    await conferirOps();
  }
  if (!S.telas || S.estado.motor !== S.telas.versao) {
    const m = await ponte({ op: 'ler', nome: 'motor.json', desde: S.telas ? await db.ler('motorVersao') : '' });
    if (m.dados) {
      const { zip, telas, versao } = m.dados;
      S.telas = { ...telas, versao };
      await db.gravar('telas', S.telas);
      await db.gravar('zip', zip);
      await db.gravar('motorVersao', m.versao);
      pararMotor();
    }
  }
  if (r.dados) atualizarPrecos();
  return !!r.dados;
}

/** Tira da fila o que o computador já aplicou e guarda os avisos de conflito, erro e documentos prontos. */
async function conferirOps() {
  for (const o of [...S.ops]) {
    const fim = S.estado.ops[o.dados.id];
    if (!fim) continue;
    const [situacao, msg] = fim;
    if (situacao !== 'ok' || msg) S.avisos.unshift({ id: o.dados.id, em: new Date().toISOString(), situacao, titulo: o.titulo, msg, rota: o.rota });
    S.ops = S.ops.filter((x) => x !== o);
    await db.apagarOp(o.nome);
    if (o.dados.anexo) await db.apagarAnexo(o.dados.anexo);
  }
  S.avisos = S.avisos.slice(0, 60);
  await db.gravar('avisos', S.avisos);
}
export async function limparAvisos() { S.avisos.forEach((a) => { a.visto = true; }); await db.gravar('avisos', S.avisos); mudou('rede'); }

// ------------------------------------------------------------- alterações feitas no celular
const sorteio = () => [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
export const novoId = () => 'n-' + sorteio();
let seq = 0;

/** Põe a alteração na fila (vale já na tela) e tenta enviar. titulo: texto da lista de sincronização;
 *  local: o que só a tela daqui usa (ex.: resultado calculado no celular; o computador calcula o dele). */
export async function registrar(titulo, dados, rota = '', local = null) {
  const id = 'op-' + sorteio();
  const o = {
    nome: `${Date.now()}-${String(seq++ % 1e4).padStart(4, '0')}-${id}.json`, titulo, rota, enviada: false, local,
    dados: { v: 1, id, quando: new Date().toISOString(), ...dados },
  };
  await db.gravarOp(o);
  S.ops.push(o);
  mudou('dados');
  sincronizar();
  return o;
}

const igual = (a, b) => (vazio(a) || a === false ? '' : JSON.stringify(a)) === (vazio(b) || b === false ? '' : JSON.stringify(b));

/** Cria (id vazio) ou altera um registro. Manda só o que mudou, com o valor de antes. Devolve o id. */
export async function salvar(tabela, id, campos, titulo, dados = null, rota = '', local = null) {
  const antes = id ? achar(tabela, id) : null;
  if (!antes) {
    const reg = novoId();
    await registrar(titulo, { tipo: 'salvar', tabela, reg, novo: true, campos: clonar(campos), ...(dados && { dados: clonar(dados) }) }, rota.replace('{id}', reg), local);
    return reg;
  }
  const dif = (novo, velho) => {
    const c = {}, b = {};
    for (const [k, v] of Object.entries(novo || {})) if (!igual(v, velho?.[k])) { c[k] = clonar(v); b[k] = clonar(velho?.[k] ?? null); }
    return [c, b];
  };
  const [c, b] = dif(campos, antes);
  const [dc, dbs] = dif(dados, antes.dados);
  if (Object.keys(c).length || Object.keys(dc).length)
    await registrar(titulo, { tipo: 'salvar', tabela, reg: antes.id, campos: c, base: b, ...(dados && { dados: dc, dados_base: dbs }) }, rota.replace('{id}', antes.id), local);
  return antes.id;
}

/** Foto ou arquivo: guarda no aparelho agora e envia quando houver sinal. */
export async function guardarArquivo(arq) {
  let blob = arq, nome = arq.name || 'foto.jpg';
  if (/^image\/(?!svg|gif)/.test(arq.type)) {
    try {
      const im = await createImageBitmap(arq, { imageOrientation: 'from-image' });
      const f = Math.min(1, 2000 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * f); c.height = Math.round(im.height * f);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.84)) || arq;
      if (blob !== arq) nome = nome.replace(/\.\w+$/, '') + '.jpg';
    } catch { /* formato que o navegador não abre: vai o original */ }
  }
  if (blob.size > 20 * 1024 * 1024) throw new Error(`${nome} tem mais de 20 MB. Envie pelo app do Drive.`);
  const ext = (nome.match(/\.(\w{1,6})$/) || [, 'bin'])[1].toLowerCase();
  const a = { nome: `${Date.now()}-${sorteio()}.${ext}`, original: nome, blob };
  await db.gravarAnexo(a);
  return a;
}
export async function enviarArquivo(a, { obra, cliente, legenda = '', silencioso = false }) {
  const n = a.original;
  await registrar(`${/^image/.test(a.blob.type) ? 'Foto' : 'Arquivo'} ${n}`, { tipo: 'arquivo', anexo: a.nome, nome: n, tamanho: a.blob.size, obra, cliente: obra ? undefined : cliente, legenda, silencioso });
}

// ------------------------------------------------------------- visão: computador + alterações pendentes
let cache = null;
const TABS = ['clientes', 'obras', 'calculos', 'comerciais', 'parcelas', 'contas', 'postagens', 'anotacoes'];

export const idReal = (id) => (/^\d+$/.test(id) ? Number(id) : S.estado?.ids?.[id]?.[1] ?? id);

export function visao() {
  if (cache) return cache;
  const v = {};
  for (const t of TABS) v[t] = new Map((S.estado?.[t] || []).map((r) => [r.id, r]));
  for (const { dados: o, enviada, local } of S.ops) {
    if (S.estado?.ops?.[o.id]) continue;
    const t = v[o.tabela || (o.tipo.includes('conta') ? 'contas' : 'comerciais')];
    const reg = idReal(o.reg);
    const mudar = (c) => { if (t?.has(reg)) t.set(reg, { ...t.get(reg), ...c, _pendente: enviada ? 2 : 1 }); };
    const refs = (c) => Object.fromEntries(Object.entries(c || {}).map(([k, x]) => [k, /_id$/.test(k) && x ? idReal(x) : x]));
    if (o.tipo === 'salvar' && o.novo) {
      t.set(reg, { id: reg, codigo: '', status: o.tabela === 'comerciais' ? 'rascunho' : undefined, criado_em: o.quando, ...refs(o.campos), dados: clonar(o.dados), _pendente: enviada ? 2 : 1, ...local });
    } else if (o.tipo === 'salvar') {
      mudar({ ...refs(o.campos), ...(o.dados && { dados: { ...t.get(reg)?.dados, ...o.dados } }), ...(o.tabela === 'calculos' && { resultado: null, resumo_curto: 'recalcular' }), ...local });
    } else if (o.tipo === 'acompanhar') mudar(o.campos);
    else if (o.tipo === 'pagar_conta') mudar({ pago_em: o.pago_em });
    else if (o.tipo === 'desfazer_conta') mudar({ pago_em: null });
    else if (o.tipo === 'marcar_lida') mudar({ lida: o.lida ? 1 : 0 });
  }
  const desc = (a, b) => (String(b.id).startsWith('n-') - String(a.id).startsWith('n-')) || (typeof a.id === 'number' && typeof b.id === 'number' ? b.id - a.id : 0);
  cache = Object.fromEntries(TABS.map((t) => [t, [...v[t].values()].sort(desc)]));
  return cache;
}
export const achar = (t, id) => { const r = idReal(id); return visao()[t].find((x) => x.id === r) || null; };
export const nomeCliente = (id) => (id ? achar('clientes', id)?.nome || '' : '');

// ------------------------------------------------------------- situações (mesmas regras do programa)
export function prazo(o) {
  if (S.telas.encerradas.includes(o.situacao)) return ['encerrado', o.situacao];
  if (!o.prazo_entrega) return ['sem', ''];
  const d = diasAte(o.prazo_entrega);
  if (d < 0) return ['atrasado', `Atrasado ${-d} dia${d === -1 ? '' : 's'}`];
  if (d <= 3) return ['breve', d === 0 ? 'Entrega hoje' : `Entrega em ${d} dia${d === 1 ? '' : 's'}`];
  return ['prazo', `Faltam ${d} dias`];
}
export const valorDe = (r) => numero(r.dados?.valor) || 0;
export function situacaoProposta(r) {
  const st = r.status || 'rascunho';
  if (r.tipo !== 'proposta' || st !== 'enviada') return st;
  const base = (r.enviada_em || r.criado_em || '').slice(0, 10);
  const dias = Math.trunc(numero(r.dados?.validade_dias) || 15);
  if (base && somarDias(base, dias) < hoje()) return 'vencida';
  if (r.retorno_em && r.retorno_em.slice(0, 10) <= hoje()) return 'dar retorno';
  return st;
}
export function situacaoParcela(p) {
  if (p.pago_em) return 'paga';
  if (!p.vencimento) return 'a vencer';
  const d = diasAte(p.vencimento);
  return d < 0 ? 'atrasada' : d <= 7 ? 'vence em breve' : 'a vencer';
}
export function situacaoConta(c) {
  if (c.pago_em) return ['paga', 'Paga'];
  if (!c.vencimento) return ['sem', 'Sem vencimento'];
  const d = diasAte(c.vencimento);
  if (d < 0) return ['vencida', `Vencida há ${-d} dia${d === -1 ? '' : 's'}`];
  if (d <= 3) return ['breve', d === 0 ? 'Vence hoje' : `Vence em ${d} dia${d === 1 ? '' : 's'}`];
  return ['prazo', `Faltam ${d} dias`];
}

// ------------------------------------------------------------- motor de cálculo (Python, em segundo plano)
let trab, pronto, n = 0;
const espera = new Map();
export const motorLigado = () => !!pronto;
function pararMotor() { trab?.terminate(); trab = pronto = null; espera.forEach(([, erro]) => erro(new Error('Os cálculos foram atualizados. Calcule de novo.'))); espera.clear(); }
const pedir = (fn, ...args) => new Promise((ok, erro) => { const id = ++n; espera.set(id, [ok, erro]); trab.postMessage({ id, fn, args }); });
export function ligarMotor() {
  return pronto ||= (async () => {
    trab = new Worker('motor.js');
    trab.onmessage = ({ data }) => { const p = espera.get(data.id); espera.delete(data.id); if (p) data.erro ? p[1](new Error(data.erro)) : p[0](data.r); };
    trab.onerror = (e) => { espera.forEach(([, erro]) => erro(new Error(e.message || 'O módulo de cálculo não abriu.'))); espera.clear(); };
    await pedir('iniciar', { zip: await db.ler('zip'), honorarios: S.estado.honorarios });
    await db.gravar('motorBaixado', true);
  })().catch((e) => { trab?.terminate(); trab = pronto = null; throw navigator.onLine ? e : new Error('Abra o app uma vez com internet para baixar os cálculos.'); });
}
function atualizarPrecos() { if (pronto) pronto.then(() => pedir('precos', S.estado.honorarios)).catch(() => {}); }
export async function calcular(fn, ...args) { await ligarMotor(); return pedir(fn, ...args); }
export { agoraLocal };
