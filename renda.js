// ─── VIVENDO DE RENDA — simulador de renda passiva ───────────────────────
// Aba independente, sem depender do backend/Supabase: todo o cálculo roda
// no navegador, a partir dos dados de alocação recomendada que a EQI
// Research publica todo mês (hoje copiados manualmente da planilha oficial
// "Vivendo de Renda"). O Pulso do Mercado, Radar, Placar etc. continuam
// 100% intactos — essa aba não toca em nada deles.
//
// COMO ATUALIZAR TODO MÊS:
// Troque só o bloco DADOS_MES abaixo com os números da nova planilha:
//   - MES: rótulo do mês/ano que aparece no topo
//   - DY_CLASSE: dividend yield anual de cada classe de ativo
//   - PESO_CLASSE: % da carteira em cada classe, por perfil
//   - ATIVOS: cada ativo recomendado, sua classe e o % dele na carteira
//     TOTAL (não só dentro da classe), por perfil — é esse número que a
//     planilha chama de "em %" na tabela "Distribuição por Ativos
//     Recomendados". Ativo com peso 0 num perfil simplesmente não entra.
// Fórmula usada (mesma da planilha, aba Calculadora!G6 / Dados!L32):
//   yieldAnual(perfil)   = Σ pesoClasse[perfil][classe] × dyClasse[classe]
//   capitalNecessario    = rendaMensal / ((1 + yieldAnual) ^ (1/12) - 1)
//   valorPorAtivo(ativo) = capitalNecessario × pesoAtivo[perfil]

const DADOS_MES = {
  mes: 'Novembro 2026',

  dyClasse: {
    'Renda Fixa': 0.0624,
    'FIIs': 0.115,
    'FI-Infras': 0.11,
    'Ações': 0.102,
  },

  pesoClasse: {
    Conservador: { 'Renda Fixa': 0.60, 'FIIs': 0.37, 'FI-Infras': 0.03, 'Ações': 0.00 },
    Moderado:    { 'Renda Fixa': 0.50, 'FIIs': 0.27, 'FI-Infras': 0.03, 'Ações': 0.20 },
    Agressivo:   { 'Renda Fixa': 0.35, 'FIIs': 0.27, 'FI-Infras': 0.03, 'Ações': 0.35 },
  },

  ativos: [
    { nome: 'IPCA+ 2037 com Juros Semestrais', classe: 'Renda Fixa', peso: { Conservador: 0.36, Moderado: 0.21, Agressivo: 0.12 } },
    { nome: 'IPCA+ 2045 com Juros Semestrais', classe: 'Renda Fixa', peso: { Conservador: 0.11, Moderado: 0.14, Agressivo: 0.15 } },
    { nome: 'Pré-fixado 2037 com Juros Semestrais', classe: 'Renda Fixa', peso: { Conservador: 0.13, Moderado: 0.15, Agressivo: 0.08 } },

    ...['VCJR11', 'HGRE11', 'KNCR11', 'BTLG11', 'HGBS11', 'MANA11', 'RBVA11'].map(t => ({
      nome: t, classe: 'FIIs', peso: { Conservador: 0.37 / 7, Moderado: 0.27 / 7, Agressivo: 0.27 / 7 },
    })),

    { nome: 'BDIF11', classe: 'FI-Infras', peso: { Conservador: 0.03, Moderado: 0.03, Agressivo: 0.03 } },

    ...['PETR4', 'ITSA4', 'KLBN11', 'ALOS3', 'BBSE3', 'SAUD3', 'VULC3', 'ALUP11', 'AXIA3', 'FLRY3'].map(t => ({
      nome: t, classe: 'Ações', peso: { Conservador: 0, Moderado: 0.20 / 10, Agressivo: 0.35 / 10 },
    })),
  ],
};

const ORDEM_CLASSES = ['Renda Fixa', 'FIIs', 'FI-Infras', 'Ações'];

function yieldAnual(perfil) {
  const pc = DADOS_MES.pesoClasse[perfil];
  return ORDEM_CLASSES.reduce((acc, classe) => acc + (pc[classe] || 0) * DADOS_MES.dyClasse[classe], 0);
}

function capitalNecessario(rendaMensal, perfil) {
  const y = yieldAnual(perfil);
  const taxaMensalEquivalente = Math.pow(1 + y, 1 / 12) - 1;
  if (!isFinite(taxaMensalEquivalente) || taxaMensalEquivalente <= 0) return 0;
  return rendaMensal / taxaMensalEquivalente;
}

function fmtBRL(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}
function fmtPct(v) {
  return (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '%';
}

function montarResultado(rendaMensal, perfil) {
  const y = yieldAnual(perfil);
  const capital = capitalNecessario(rendaMensal, perfil);
  const pc = DADOS_MES.pesoClasse[perfil];

  const blocosClasse = ORDEM_CLASSES.map(classe => {
    const pesoClasse = pc[classe] || 0;
    if (pesoClasse <= 0) return '';
    const ativosDaClasse = DADOS_MES.ativos.filter(a => a.classe === classe && (a.peso[perfil] || 0) > 0);
    const linhas = ativosDaClasse.map(a => `
      <div class="renda-ativo-row">
        <span class="renda-ativo-nome">${a.nome}</span>
        <span class="renda-ativo-pct">${fmtPct(a.peso[perfil])}</span>
        <span class="renda-ativo-valor">${fmtBRL(capital * a.peso[perfil])}</span>
      </div>`).join('');
    return `
      <div class="renda-classe-bloco">
        <div class="renda-classe-head">
          <span class="renda-classe-nome">${classe}</span>
          <span class="renda-classe-pct">${fmtPct(pesoClasse)}</span>
          <span class="renda-classe-valor">${fmtBRL(capital * pesoClasse)}</span>
        </div>
        ${linhas}
      </div>`;
  }).join('');

  return `
    <div class="renda-resumo">
      <div class="renda-resumo-item">
        <span class="renda-resumo-label">Capital necessário</span>
        <span class="renda-resumo-valor renda-destaque">${fmtBRL(capital)}</span>
      </div>
      <div class="renda-resumo-item">
        <span class="renda-resumo-label">Yield médio da carteira (ao ano)</span>
        <span class="renda-resumo-valor">${fmtPct(y)}</span>
      </div>
    </div>
    <h3 class="renda-alocacao-head">Alocação recomendada EQI (Research) — ${DADOS_MES.mes}</h3>
    ${blocosClasse}
  `;
}

function render() {
  const root = document.getElementById('rendaRoot');
  if (!root) return;
  const rendaInput = document.getElementById('rendaDesejada');
  const perfilInput = document.getElementById('rendaPerfil');
  const rendaMensal = Math.max(0, Number(rendaInput.value) || 0);
  const perfil = perfilInput.value;
  root.innerHTML = montarResultado(rendaMensal, perfil);
}

function init() {
  const rendaInput = document.getElementById('rendaDesejada');
  const perfilInput = document.getElementById('rendaPerfil');
  const mesLabel = document.getElementById('rendaMesLabel');
  if (!rendaInput || !perfilInput) return; // aba ainda não está no DOM
  if (mesLabel) mesLabel.textContent = `Alocação de ${DADOS_MES.mes}`;
  rendaInput.addEventListener('input', render);
  perfilInput.addEventListener('change', render);
  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
