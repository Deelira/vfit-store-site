/* =====================================================================
   LOJA PLUS — recursos de loja virtual (referência: Nuvemshop/Shopify,
   sem mensalidade): cupom de primeira compra, "complete o look",
   recuperação de sacola, busca rápida, filtro por tamanho, favoritos,
   ordenação e selos de troca/entrega.
   A configuração (cupom, desconto, troca, entrega) é editável no painel
   da loja (admin.html) e fica salva neste aparelho (demonstração).
   As cores vêm da identidade de cada loja — nada de tema novo aqui.
   ===================================================================== */
(function () {
  "use strict";
  var CFG = window.LOJA_PLUS_CONFIG || {};
  var prefixo = CFG.prefixo || "loja";
  var CHAVE_CFG = prefixo + "-loja-config-v1";
  var CHAVE_FAV = prefixo + "-favoritos-v1";
  var CHAVE_SACOLA = prefixo + "-sacola-salva-v1";
  var CHAVE_CUPOM = prefixo + "-cupom-aplicado-v1";

  var padrao = {
    cupomAtivo: true,
    cupomCodigo: CFG.cupomCodigo || "BEMVINDO10",
    cupomPct: CFG.cupomPct || 10,
    troca: CFG.troca || "Não serviu ou não era bem isso? A gente resolve pelo WhatsApp, sem burocracia.",
    entrega: CFG.entrega || "Entrega ou retirada combinadas no WhatsApp, do seu jeito."
  };
  function lerJSON(chave, fallback) {
    try { var v = JSON.parse(localStorage.getItem(chave)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function salvarJSON(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) {}
  }
  var config = Object.assign({}, padrao, lerJSON(CHAVE_CFG, {}));
  config.cupomPct = Math.min(90, Math.max(1, Number(config.cupomPct) || padrao.cupomPct));
  config.cupomCodigo = String(config.cupomCodigo || padrao.cupomCodigo).trim().toUpperCase();

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }
  function moeda(v) {
    return "R$ " + Number(v).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function parsePreco(texto) {
    var m = String(texto || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/);
    if (!m) return null;
    var v = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
    return isNaN(v) ? null : v;
  }

  var cor = Object.assign({
    fundo: "#ffffff", texto: "#161a22", suave: "#5d6577",
    destaque: "#b08a3e", sobreDestaque: "#ffffff",
    borda: "rgba(20,33,61,.18)", seloFundo: "#faf7f1"
  }, CFG.cores || {});

  var css = [
    ".lp-selos{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 auto 22px;max-width:100%}",
    "@media(max-width:720px){.lp-selos{grid-template-columns:1fr}}",
    ".lp-selo{background:" + cor.seloFundo + ";border:1px solid " + cor.borda + ";border-radius:18px;padding:16px 14px;text-align:center;color:" + cor.texto + "}",
    ".lp-selo strong{display:block;font-size:.98rem;margin-bottom:5px}",
    ".lp-selo span{color:" + cor.suave + ";font-size:.9rem;line-height:1.45;display:block}",
    ".lp-selo .lp-codigo{display:inline-block;margin-top:9px;border:1.5px dashed " + cor.destaque + ";border-radius:999px;padding:6px 14px;font-weight:800;letter-spacing:.06em;color:" + cor.texto + ";background:" + cor.fundo + "}",
    ".lp-copiar{display:block;margin:10px auto 0;background:" + cor.destaque + ";color:" + cor.sobreDestaque + ";border:0;border-radius:999px;padding:9px 20px;font-weight:800;cursor:pointer;font:inherit}",
    ".lp-barra{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;margin:0 auto 22px;max-width:100%}",
    ".lp-busca{flex:1 1 220px;max-width:340px;display:flex;align-items:center;gap:8px;background:" + cor.fundo + ";border:1.5px solid " + cor.borda + ";border-radius:999px;padding:0 16px}",
    ".lp-busca input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:" + cor.texto + ";font:inherit;padding:11px 0}",
    ".lp-select{background:" + cor.fundo + ";color:" + cor.texto + ";border:1.5px solid " + cor.borda + ";border-radius:999px;padding:11px 14px;font:inherit;font-weight:600;cursor:pointer;max-width:100%}",
    ".lp-fav-toggle{background:" + cor.fundo + ";color:" + cor.texto + ";border:1.5px solid " + cor.borda + ";border-radius:999px;padding:11px 18px;font:inherit;font-weight:700;cursor:pointer}",
    ".lp-fav-toggle[aria-pressed=\"true\"]{background:" + cor.destaque + ";border-color:" + cor.destaque + ";color:" + cor.sobreDestaque + "}",
    ".lp-vazia{text-align:center;color:" + cor.suave + ";padding:26px 10px;grid-column:1/-1}",
    ".lp-coracao{position:absolute;top:10px;right:10px;z-index:4;width:40px;height:40px;border-radius:50%;border:1px solid " + cor.borda + ";background:" + cor.fundo + ";color:" + cor.suave + ";font-size:19px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0;box-shadow:0 4px 14px rgba(0,0,0,.14)}",
    ".lp-coracao.favorito{color:" + cor.destaque + ";border-color:" + cor.destaque + "}",
    ".lp-caixa{border:1px solid " + cor.borda + ";border-radius:18px;padding:16px;margin:18px 0;background:" + cor.seloFundo + ";color:" + cor.texto + ";text-align:center}",
    ".lp-caixa h4{margin:0 0 6px;font-size:1.02rem;text-align:center}",
    ".lp-caixa p{margin:0;color:" + cor.suave + ";font-size:.9rem;line-height:1.5}",
    ".lp-cupom-linha{display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap}",
    ".lp-cupom-linha input{flex:1 1 150px;min-width:0;max-width:220px;text-transform:uppercase;text-align:center;letter-spacing:.06em;font-weight:700;border:1.5px solid " + cor.borda + ";border-radius:999px;padding:11px 14px;background:" + cor.fundo + ";color:" + cor.texto + ";font:inherit}",
    ".lp-botao{background:" + cor.destaque + ";color:" + cor.sobreDestaque + ";border:0;border-radius:999px;padding:11px 22px;font-weight:800;cursor:pointer;font:inherit;text-align:center}",
    ".lp-cupom-status{margin-top:10px;font-size:.92rem;font-weight:600}",
    ".lp-cupom-status.ok{color:" + cor.destaque + "}",
    ".lp-look-lista{display:grid;gap:10px;margin-top:12px}",
    ".lp-look-item{display:flex;align-items:center;gap:12px;text-align:left;background:" + cor.fundo + ";border:1px solid " + cor.borda + ";border-radius:14px;padding:9px 12px}",
    ".lp-look-item img{width:46px;height:56px;object-fit:cover;border-radius:10px;flex:0 0 46px}",
    ".lp-look-item span{flex:1;min-width:0;font-weight:600;font-size:.93rem}",
    ".lp-look-item button{background:" + cor.destaque + ";color:" + cor.sobreDestaque + ";border:0;border-radius:999px;padding:9px 16px;font-weight:800;cursor:pointer;font:inherit;flex:0 0 auto}",
    ".lp-banner{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:95;width:min(520px,calc(100vw - 24px));background:" + cor.fundo + ";color:" + cor.texto + ";border:1px solid " + cor.borda + ";border-radius:20px;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.32);text-align:center}",
    ".lp-banner strong{display:block;margin-bottom:5px}",
    ".lp-banner p{margin:0;color:" + cor.suave + ";font-size:.92rem;line-height:1.5}",
    ".lp-banner-acoes{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:13px}",
    ".lp-banner-acoes a,.lp-banner-acoes button{border-radius:999px;padding:11px 18px;font-weight:800;font:inherit;cursor:pointer;text-decoration:none;text-align:center}",
    ".lp-banner-continuar{background:" + cor.destaque + ";color:" + cor.sobreDestaque + ";border:0}",
    ".lp-banner-whats{background:#25d366;color:#fff;border:0}",
    ".lp-banner-fechar{background:transparent;color:" + cor.suave + ";border:1.5px solid " + cor.borda + "}",
    ".lp-admin{border:1px solid " + cor.borda + ";border-radius:20px;padding:22px;margin:26px 0;background:" + cor.seloFundo + ";color:" + cor.texto + "}",
    ".lp-admin h2,.lp-admin h3{margin:0 0 6px;text-align:center}",
    ".lp-admin .lp-admin-sub{text-align:center;color:" + cor.suave + ";margin:0 0 18px;line-height:1.5}",
    ".lp-admin-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}",
    "@media(max-width:640px){.lp-admin-grid{grid-template-columns:1fr}}",
    ".lp-campo{display:grid;gap:6px;font-weight:700;font-size:.92rem}",
    ".lp-campo input,.lp-campo textarea{border:1.5px solid " + cor.borda + ";border-radius:14px;padding:12px 14px;background:" + cor.fundo + ";color:" + cor.texto + ";font:inherit;font-weight:500;width:100%;box-sizing:border-box}",
    ".lp-admin .lp-botao{display:block;margin:18px auto 0;min-width:min(300px,86vw)}",
    ".lp-admin-ok{text-align:center;font-weight:700;color:" + cor.destaque + ";margin:12px 0 0;min-height:1.2em}"
  ].join("\n");
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- Painel da loja: cupom, troca e entrega editáveis ---------- */
  function montarAdmin() {
    var painel = document.querySelector(CFG.painel || "#panel,#painel,#adminPainel");
    if (!painel || document.getElementById("lp-admin")) return false;
    var sec = document.createElement("section");
    sec.className = "lp-admin";
    sec.id = "lp-admin";
    sec.innerHTML =
      "<h3>Cupom, troca e entrega</h3>" +
      "<p class=\"lp-admin-sub\">O cupom de primeira compra e os selos de troca fácil e entrega que aparecem na página da loja. Você muda aqui e vale na hora neste aparelho.</p>" +
      "<div class=\"lp-admin-grid\">" +
      "<label class=\"lp-campo\">Código do cupom<input id=\"lp-cfg-codigo\" maxlength=\"24\" value=\"" + esc(config.cupomCodigo) + "\"></label>" +
      "<label class=\"lp-campo\">Desconto (%)<input id=\"lp-cfg-pct\" type=\"number\" min=\"1\" max=\"90\" value=\"" + esc(config.cupomPct) + "\"></label>" +
      "<label class=\"lp-campo\">Texto da troca fácil<textarea id=\"lp-cfg-troca\" rows=\"3\">" + esc(config.troca) + "</textarea></label>" +
      "<label class=\"lp-campo\">Texto da entrega<textarea id=\"lp-cfg-entrega\" rows=\"3\">" + esc(config.entrega) + "</textarea></label>" +
      "</div>" +
      "<label class=\"lp-campo\" style=\"margin-top:14px;display:flex;align-items:center;gap:10px;justify-content:center\">" +
      "<input id=\"lp-cfg-ativo\" type=\"checkbox\" style=\"width:auto\"" + (config.cupomAtivo ? " checked" : "") + "> Cupom ativo na página</label>" +
      "<button type=\"button\" class=\"lp-botao\" id=\"lp-cfg-salvar\">Salvar cupom e selos</button>" +
      "<p class=\"lp-admin-ok\" id=\"lp-cfg-ok\" role=\"status\"></p>";
    painel.appendChild(sec);
    sec.querySelector("#lp-cfg-salvar").addEventListener("click", function () {
      config = {
        cupomCodigo: (sec.querySelector("#lp-cfg-codigo").value || padrao.cupomCodigo).trim().toUpperCase(),
        cupomPct: Math.min(90, Math.max(1, Number(sec.querySelector("#lp-cfg-pct").value) || padrao.cupomPct)),
        troca: sec.querySelector("#lp-cfg-troca").value.trim() || padrao.troca,
        entrega: sec.querySelector("#lp-cfg-entrega").value.trim() || padrao.entrega,
        cupomAtivo: sec.querySelector("#lp-cfg-ativo").checked
      };
      salvarJSON(CHAVE_CFG, config);
      sec.querySelector("#lp-cfg-ok").textContent =
        "Salvo! Cupom " + config.cupomCodigo + " de " + config.cupomPct + "% " +
        (config.cupomAtivo ? "ativo" : "pausado") + " e selos atualizados na página.";
    });
    return true;
  }

  var grade = document.querySelector(CFG.grade || "#grid,#grade,#colecaoGrade");
  if (!grade) { /* página do painel */
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montarAdmin);
    else montarAdmin();
    window.LojaPlus = { config: config };
    return;
  }

  var sacolaEl = document.querySelector(CFG.sacolaItens || "#bagItems,#itens-sacola,#kitLista");
  var estado = { busca: "", ordem: "relevancia", tamanho: "", soFavoritos: false };
  var favoritos = lerJSON(CHAVE_FAV, []);
  if (!Array.isArray(favoritos)) favoritos = [];
  var cupomAplicado = lerJSON(CHAVE_CUPOM, null);
  if (cupomAplicado && (!config.cupomAtivo || cupomAplicado.codigo !== config.cupomCodigo)) cupomAplicado = null;

  function cartoes() {
    return Array.prototype.slice.call(grade.querySelectorAll(CFG.cartao || ".card,.peca,.produto"));
  }
  function nomeCartao(card) {
    var h = card.querySelector("h3");
    return h ? h.textContent.trim() : "";
  }
  function tamanhosCartao(card) {
    return Array.prototype.map.call(
      card.querySelectorAll(".tam,.sizes button,.tamanho"),
      function (b) { return b.textContent.trim(); }
    );
  }
  function botaoAdicionar(card) {
    return card.querySelector("[data-add],[data-adicionar],.add,.produto-adicionar");
  }

  /* ---------- Selos: cupom, troca fácil e entrega ---------- */
  var selos = document.createElement("div");
  selos.className = "lp-selos";
  selos.id = "lp-selos";
  selos.innerHTML =
    (config.cupomAtivo
      ? "<div class=\"lp-selo\"><strong>Primeira compra com " + config.cupomPct + "% off</strong>" +
        "<span>Use o cupom na sacola e o desconto entra no seu pedido.</span>" +
        "<span class=\"lp-codigo\">" + esc(config.cupomCodigo) + "</span>" +
        "<button type=\"button\" class=\"lp-copiar\" id=\"lp-copiar-cupom\">Copiar cupom</button></div>"
      : "") +
    "<div class=\"lp-selo\"><strong>Troca fácil</strong><span>" + esc(config.troca) + "</span></div>" +
    "<div class=\"lp-selo\"><strong>Entrega do seu jeito</strong><span>" + esc(config.entrega) + "</span></div>";
  grade.parentNode.insertBefore(selos, grade);
  var btnCopiar = selos.querySelector("#lp-copiar-cupom");
  if (btnCopiar) btnCopiar.addEventListener("click", function () {
    var feito = function () { btnCopiar.textContent = "Cupom copiado!"; setTimeout(function () { btnCopiar.textContent = "Copiar cupom"; }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(config.cupomCodigo).then(feito, feito);
    else feito();
  });

  /* ---------- Barra: busca rápida, tamanho, ordenação, favoritos ---------- */
  var barra = document.createElement("div");
  barra.className = "lp-barra";
  barra.id = "lp-barra";
  barra.innerHTML =
    "<label class=\"lp-busca\"><span aria-hidden=\"true\">⌕</span>" +
    "<input id=\"lp-busca\" type=\"search\" placeholder=\"Buscar peça…\" aria-label=\"Buscar peça\"></label>" +
    "<select class=\"lp-select\" id=\"lp-tamanho\" aria-label=\"Filtrar por tamanho\"><option value=\"\">Todos os tamanhos</option></select>" +
    "<select class=\"lp-select\" id=\"lp-ordem\" aria-label=\"Ordenar peças\">" +
    "<option value=\"relevancia\">Ordenar: destaques</option>" +
    "<option value=\"nome\">Nome (A–Z)</option>" +
    "<option value=\"menor\">Menor preço</option>" +
    "<option value=\"maior\">Maior preço</option></select>" +
    "<button type=\"button\" class=\"lp-fav-toggle\" id=\"lp-so-favoritos\" aria-pressed=\"false\">♥ Favoritos</button>";
  grade.parentNode.insertBefore(barra, grade);

  var vazia = document.createElement("p");
  vazia.className = "lp-vazia";
  vazia.id = "lp-vazia";
  vazia.hidden = true;
  vazia.textContent = "Nenhuma peça encontrada com esse filtro. Limpa a busca ou chama a loja no WhatsApp que a gente te mostra as novidades.";
  grade.parentNode.insertBefore(vazia, grade.nextSibling);

  function reconstruirTamanhos() {
    var sel = barra.querySelector("#lp-tamanho");
    var atual = sel.value;
    var vistos = {};
    cartoes().forEach(function (c) { tamanhosCartao(c).forEach(function (t) { vistos[t] = 1; }); });
    var ordem = ["PP", "P", "M", "G", "GG", "XG", "Único"];
    var lista = Object.keys(vistos).sort(function (a, b) {
      var ia = ordem.indexOf(a), ib = ordem.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b, "pt-BR", { numeric: true });
    });
    sel.innerHTML = "<option value=\"\">Todos os tamanhos</option>" +
      lista.map(function (t) { return "<option value=\"" + esc(t) + "\">Tamanho " + esc(t) + "</option>"; }).join("");
    sel.value = lista.indexOf(atual) >= 0 ? atual : "";
    estado.tamanho = sel.value;
  }

  var aplicando = false;
  function aplicarFiltros() {
    if (aplicando) return;
    aplicando = true;
    var lista = cartoes();
    lista.forEach(function (card, i) {
      if (!card.dataset.lpOrdem) card.dataset.lpOrdem = String(i);
    });
    var ordenada = lista.slice();
    if (estado.ordem === "nome") {
      ordenada.sort(function (a, b) { return nomeCartao(a).localeCompare(nomeCartao(b), "pt-BR"); });
    } else if (estado.ordem === "menor" || estado.ordem === "maior") {
      ordenada.sort(function (a, b) {
        var pa = parsePreco(a.textContent), pb = parsePreco(b.textContent);
        if (pa == null && pb == null) return 0;
        if (pa == null) return 1; /* sem preço informado vai pro fim, sem inventar valor */
        if (pb == null) return -1;
        return estado.ordem === "menor" ? pa - pb : pb - pa;
      });
    } else {
      ordenada.sort(function (a, b) { return Number(a.dataset.lpOrdem) - Number(b.dataset.lpOrdem); });
    }
    ordenada.forEach(function (card) { grade.appendChild(card); });

    var visiveis = 0;
    lista.forEach(function (card) {
      var nome = nomeCartao(card);
      var ok = true;
      if (estado.busca && norm(card.textContent).indexOf(norm(estado.busca)) < 0) ok = false;
      if (estado.tamanho && tamanhosCartao(card).indexOf(estado.tamanho) < 0) ok = false;
      if (estado.soFavoritos && favoritos.indexOf(nome) < 0) ok = false;
      card.style.display = ok ? "" : "none";
      if (ok) visiveis++;
    });
    vazia.hidden = visiveis > 0 || lista.length === 0;
    aplicando = false;
  }

  barra.querySelector("#lp-busca").addEventListener("input", function (e) {
    estado.busca = e.target.value;
    aplicarFiltros();
  });
  barra.querySelector("#lp-tamanho").addEventListener("change", function (e) {
    estado.tamanho = e.target.value;
    aplicarFiltros();
  });
  barra.querySelector("#lp-ordem").addEventListener("change", function (e) {
    estado.ordem = e.target.value;
    aplicarFiltros();
  });
  barra.querySelector("#lp-so-favoritos").addEventListener("click", function (e) {
    estado.soFavoritos = !estado.soFavoritos;
    e.currentTarget.setAttribute("aria-pressed", String(estado.soFavoritos));
    aplicarFiltros();
  });

  /* ---------- Favoritos nos cartões ---------- */
  function garantirCoracoes() {
    cartoes().forEach(function (card) {
      if (card.querySelector(".lp-coracao")) return;
      if (getComputedStyle(card).position === "static") card.style.position = "relative";
      var nome = nomeCartao(card);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lp-coracao" + (favoritos.indexOf(nome) >= 0 ? " favorito" : "");
      btn.textContent = favoritos.indexOf(nome) >= 0 ? "♥" : "♡";
      btn.setAttribute("aria-label", "Favoritar " + nome);
      btn.setAttribute("aria-pressed", String(favoritos.indexOf(nome) >= 0));
      btn.addEventListener("click", function () {
        var i = favoritos.indexOf(nome);
        if (i >= 0) favoritos.splice(i, 1); else favoritos.push(nome);
        salvarJSON(CHAVE_FAV, favoritos);
        btn.classList.toggle("favorito", i < 0);
        btn.textContent = i < 0 ? "♥" : "♡";
        btn.setAttribute("aria-pressed", String(i < 0));
        if (estado.soFavoritos) aplicarFiltros();
      });
      card.appendChild(btn);
    });
  }

  /* ---------- Sacola: cupom + complete o look + recuperação ---------- */
  function nomesNaSacola() {
    if (!sacolaEl) return [];
    var nomes = [];
    Array.prototype.forEach.call(sacolaEl.querySelectorAll("strong,b,h3"), function (el) {
      var t = el.textContent.trim();
      if (t && nomes.indexOf(t) < 0) nomes.push(t);
    });
    return nomes;
  }
  function subtotalSacola() {
    if (!sacolaEl) return null;
    var total = 0, achou = false;
    var matches = sacolaEl.textContent.match(/R\$\s*[\d.]+(?:,\d{2})?/g) || [];
    matches.forEach(function (m) { var v = parsePreco(m); if (v != null) { total += v; achou = true; } });
    return achou ? total : null;
  }
  function textoCupomPedido() {
    if (!cupomAplicado) return "";
    var sub = subtotalSacola();
    var linha = "Cupom de primeira compra: " + cupomAplicado.codigo + " (" + cupomAplicado.pct + "% de desconto)";
    if (sub != null) linha += " — desconto de " + moeda(sub * cupomAplicado.pct / 100) + " sobre " + moeda(sub);
    return linha;
  }

  var caixaCupom = null, caixaLook = null;
  function montarCaixasSacola() {
    if (!sacolaEl || document.getElementById("lp-cupom")) return;
    caixaCupom = document.createElement("div");
    caixaCupom.className = "lp-caixa";
    caixaCupom.id = "lp-cupom";
    caixaCupom.innerHTML =
      "<h4>Cupom de primeira compra</h4>" +
      "<p>" + (config.cupomAtivo
        ? "Tem o cupom <strong>" + esc(config.cupomCodigo) + "</strong>? Aplica aqui e o desconto de " + config.cupomPct + "% entra no pedido."
        : "No momento não há cupom ativo.") + "</p>" +
      "<div class=\"lp-cupom-linha\"><input id=\"lp-cupom-input\" placeholder=\"Seu cupom\" aria-label=\"Código do cupom\" value=\"" +
      esc(cupomAplicado ? cupomAplicado.codigo : "") + "\">" +
      "<button type=\"button\" class=\"lp-botao\" id=\"lp-cupom-aplicar\">Aplicar</button></div>" +
      "<p class=\"lp-cupom-status\" id=\"lp-cupom-status\" role=\"status\"></p>";
    sacolaEl.parentNode.insertBefore(caixaCupom, sacolaEl.nextSibling);

    caixaLook = document.createElement("div");
    caixaLook.className = "lp-caixa";
    caixaLook.id = "lp-complete-look";
    caixaCupom.parentNode.insertBefore(caixaLook, caixaCupom.nextSibling);

    caixaCupom.querySelector("#lp-cupom-aplicar").addEventListener("click", function () {
      aplicarCupom(caixaCupom.querySelector("#lp-cupom-input").value);
    });
    atualizarCupom();
    atualizarLook();
  }

  function aplicarCupom(codigo) {
    var status = caixaCupom && caixaCupom.querySelector("#lp-cupom-status");
    codigo = String(codigo || "").trim().toUpperCase();
    if (!config.cupomAtivo) {
      if (status) { status.className = "lp-cupom-status"; status.textContent = "No momento não há cupom ativo."; }
      return false;
    }
    if (codigo !== config.cupomCodigo) {
      cupomAplicado = null;
      salvarJSON(CHAVE_CUPOM, null);
      if (status) { status.className = "lp-cupom-status"; status.textContent = "Esse cupom não vale aqui. Confere o código e tenta de novo."; }
      return false;
    }
    cupomAplicado = { codigo: codigo, pct: config.cupomPct };
    salvarJSON(CHAVE_CUPOM, cupomAplicado);
    atualizarCupom();
    reforcarLinkPedido();
    return true;
  }

  function atualizarCupom() {
    if (!caixaCupom) return;
    var status = caixaCupom.querySelector("#lp-cupom-status");
    if (!cupomAplicado) { status.textContent = ""; return; }
    var sub = subtotalSacola();
    status.className = "lp-cupom-status ok";
    if (sub != null) {
      var desconto = sub * cupomAplicado.pct / 100;
      status.textContent = "Cupom " + cupomAplicado.codigo + " aplicado: −" + moeda(desconto) +
        " (" + cupomAplicado.pct + "% de " + moeda(sub) + "). Total com desconto: " + moeda(sub - desconto) + ".";
    } else {
      status.textContent = "Cupom " + cupomAplicado.codigo + " registrado: " + cupomAplicado.pct +
        "% de desconto na primeira compra. Como o preço é confirmado no WhatsApp, o desconto entra na confirmação do pedido — já vai escrito na mensagem.";
    }
  }

  function atualizarLook() {
    if (!caixaLook) return;
    var naSacola = nomesNaSacola();
    var sugestoes = cartoes().filter(function (card) {
      var btn = botaoAdicionar(card);
      return naSacola.indexOf(nomeCartao(card)) < 0 && btn && !btn.disabled;
    }).slice(0, 3);
    caixaLook.innerHTML = "<h4>Complete o look</h4><p>" +
      (naSacola.length
        ? "Peças que combinam com o que você já separou:"
        : "Separe uma peça e a gente sugere o que combina com ela.") + "</p>" +
      (sugestoes.length
        ? "<div class=\"lp-look-lista\">" + sugestoes.map(function (card, i) {
            var img = card.querySelector("img");
            return "<div class=\"lp-look-item\">" +
              (img && img.src ? "<img src=\"" + esc(img.src) + "\" alt=\"\">" : "") +
              "<span>" + esc(nomeCartao(card)) + "</span>" +
              "<button type=\"button\" data-lp-look=\"" + i + "\">Adicionar</button></div>";
          }).join("") + "</div>"
        : "");
    caixaLook.querySelectorAll("[data-lp-look]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var card = sugestoes[Number(btn.getAttribute("data-lp-look"))];
        var adicionar = card && botaoAdicionar(card);
        if (adicionar) adicionar.click();
      });
    });
  }

  /* Cupom entra na mensagem do WhatsApp (botão que abre wa.me ou link). */
  if (!window.__lpWhatsWrap) {
    window.__lpWhatsWrap = true;
    var abrirOriginal = window.open;
    window.open = function (url) {
      try {
        if (typeof url === "string" && url.indexOf("wa.me/") >= 0 && cupomAplicado &&
            decodeURIComponent(url).indexOf(cupomAplicado.codigo) < 0) {
          var sep = url.indexOf("text=") >= 0 ? "%0A" : "?text=";
          url = url + sep + encodeURIComponent(textoCupomPedido());
        }
      } catch (e) {}
      return abrirOriginal.apply(window, [url].concat(Array.prototype.slice.call(arguments, 1)));
    };
  }
  function reforcarLinkPedido() {
    var link = document.querySelector(CFG.enviarPedido || "#enviarPedido");
    if (!link || link.tagName !== "A" || !cupomAplicado) return;
    try {
      if (link.href.indexOf("wa.me/") >= 0 && decodeURIComponent(link.href).indexOf(cupomAplicado.codigo) < 0) {
        link.href = link.href + (link.href.indexOf("text=") >= 0 ? "%0A" : "?text=") +
          encodeURIComponent(textoCupomPedido());
      }
    } catch (e) {}
  }

  /* Recuperação: sacola salva no aparelho + continuar / lembrete WhatsApp */
  var teveItens = false;
  function salvarSacola() {
    var nomes = nomesNaSacola();
    if (nomes.length) {
      teveItens = true;
      salvarJSON(CHAVE_SACOLA, { itens: nomes, quando: Date.now() });
    } else if (teveItens) {
      teveItens = false;
      try { localStorage.removeItem(CHAVE_SACOLA); } catch (e) {}
    }
    atualizarCupom();
    atualizarLook();
    reforcarLinkPedido();
  }
  function mostrarRecuperacao() {
    var salva = lerJSON(CHAVE_SACOLA, null);
    if (!salva || !salva.itens || !salva.itens.length) return;
    if (nomesNaSacola().length) return; /* sacola já voltou sozinha */
    if (sessionStorage.getItem(prefixo + "-recuperacao-vista")) return;
    var banner = document.createElement("div");
    banner.className = "lp-banner";
    banner.id = "lp-recuperacao";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Sua sacola salva");
    var msgWhats = "Oi! Deixei " + (salva.itens.length === 1 ? "uma peça" : salva.itens.length + " peças") +
      " na sacola da página e quero continuar: " + salva.itens.join(", ") + ". Pode me ajudar?";
    banner.innerHTML =
      "<strong>Sua sacola ficou salva ♡</strong>" +
      "<p>Você separou: " + esc(salva.itens.join(", ")) + ". Quer continuar de onde parou?</p>" +
      "<div class=\"lp-banner-acoes\">" +
      "<button type=\"button\" class=\"lp-banner-continuar\" id=\"lp-continuar-sacola\">Continuar minha sacola</button>" +
      "<a class=\"lp-banner-whats\" target=\"_blank\" rel=\"noopener\" href=\"https://wa.me/" + esc(CFG.whats || "") +
      "?text=" + encodeURIComponent(msgWhats) + "\">Lembrar no WhatsApp</a>" +
      "<button type=\"button\" class=\"lp-banner-fechar\" id=\"lp-fechar-recuperacao\">Agora não</button></div>";
    document.body.appendChild(banner);
    function fechar() {
      try { sessionStorage.setItem(prefixo + "-recuperacao-vista", "1"); } catch (e) {}
      banner.remove();
    }
    banner.querySelector("#lp-fechar-recuperacao").addEventListener("click", fechar);
    banner.querySelector("#lp-continuar-sacola").addEventListener("click", function () {
      salva.itens.forEach(function (nome) {
        var card = cartoes().filter(function (c) { return nomeCartao(c) === nome; })[0];
        var btn = card && botaoAdicionar(card);
        if (btn && !btn.disabled) btn.click();
      });
      fechar();
      var abrir = document.querySelector(CFG.abrirSacola || "#openBag,#abrir-sacola,#abrirCarrinho");
      if (abrir) abrir.click();
    });
  }

  /* ---------- Liga tudo e observa re-renderizações da coleção/sacola ---------- */
  reconstruirTamanhos();
  garantirCoracoes();
  aplicarFiltros();
  montarCaixasSacola();
  salvarSacola();
  setTimeout(mostrarRecuperacao, 600);

  var timerGrade = null;
  new MutationObserver(function () {
    if (aplicando) return;
    clearTimeout(timerGrade);
    timerGrade = setTimeout(function () {
      reconstruirTamanhos();
      garantirCoracoes();
      aplicarFiltros();
      atualizarLook();
    }, 60);
  }).observe(grade, { childList: true });

  if (sacolaEl) {
    var timerSacola = null;
    new MutationObserver(function () {
      clearTimeout(timerSacola);
      timerSacola = setTimeout(salvarSacola, 60);
    }).observe(sacolaEl, { childList: true, subtree: true, characterData: true });
  }
  var linkPedido = document.querySelector(CFG.enviarPedido || "#enviarPedido");
  if (linkPedido && linkPedido.tagName === "A") {
    new MutationObserver(reforcarLinkPedido).observe(linkPedido, { attributes: true, attributeFilter: ["href"] });
  }

  window.LojaPlus = {
    config: config,
    aplicarCupom: aplicarCupom,
    favoritos: function () { return favoritos.slice(); },
    sacolaSalva: function () { return lerJSON(CHAVE_SACOLA, null); }
  };
})();
