// Roda, dentro do celular, o mesmo código Python de cálculo do programa do computador (Pyodide, em segundo plano).
importScripts('pyodide/pyodide.js');

const COLA = `
import sys, os, json
sys.path.insert(0, '/tmt')
os.environ['TMT_DADOS'] = '/dados'

def calcular(mod, dados):
    from modulos.registro import MODULOS
    m = MODULOS[mod]
    if m.get('editor_proprio'):
        from modulos.entrada_copel.calculo import calcular as fn
    else:
        fn = m['calcular']
    r = fn(dados).to_dict()
    return {'resultado': r, 'resumo': m['resumo_curto'](r)}

def honorarios(servico, d):
    from modulos.comercial import honorarios as H
    r = H.calcular(servico, d)
    return {'res': r, 'texto': H.texto(servico, r)}

def desconto(res, tipo, valor):
    from modulos.comercial import honorarios as H
    return H.aplicar_desconto(res, tipo, valor)

def somar(servico, d):
    from modulos.comercial import combinado
    return combinado.somar(servico, d)

class Catalogo:
    def __init__(self, itens):
        self.itens = itens
    def marcas_da_categoria(self, categoria, descricao=None):
        for so_desc in ((True, False) if descricao else (False,)):
            achou = {}
            for c, d, marca, modelo, pref in self.itens:
                if c == categoria and (not so_desc or d == descricao):
                    k = (marca, modelo)
                    achou[k] = max(achou.get(k, 0), pref or 0)
            if achou:
                return sorted(achou, key=lambda k: (-achou[k], k[0] or ''))
        return []

def materiais(dados, resultado, itens):
    from modulos.entrada_copel.materiais import gerar
    return gerar(dados, resultado, Catalogo(itens))

def chamar(fn, args):
    return json.dumps(globals()[fn](*json.loads(args)), ensure_ascii=False, default=str)
`;

let py = null;

async function iniciar({ zip, honorarios }) {
  const p = await loadPyodide({ indexURL: new URL('pyodide/', location.href).href });
  const bytes = Uint8Array.from(atob(zip), (c) => c.charCodeAt(0));
  p.FS.mkdirTree('/tmt');
  p.unpackArchive(bytes, 'zip', { extractDir: '/tmt' });
  p.FS.writeFile('/tmt/config/honorarios.json', JSON.stringify(honorarios));
  p.runPython(COLA);
  py = p;
}

onmessage = async ({ data: { id, fn, args } }) => {
  try {
    let r = null;
    if (fn === 'iniciar') await iniciar(args[0]);
    else if (fn === 'precos') py.FS.writeFile('/tmt/config/honorarios.json', JSON.stringify(args[0]));
    else {
      const chamar = py.globals.get('chamar');
      r = JSON.parse(chamar(fn, JSON.stringify(args)));
      chamar.destroy();
    }
    postMessage({ id, r });
  } catch (e) {
    const linhas = String(e.message || e).trim().split('\n');
    postMessage({ id, erro: linhas[linhas.length - 1] });
  }
};
