/* Lettura degli esami incollati (libretto Esse3, piano di studi, PDF).
   Stessa logica dell'app Laureando (lib/data/importa_piano.dart), tradotta in JavaScript. */
(function (root) {
  'use strict';
  var R = {};
  try {
    R.cfu = /(\d{1,2})(?:[.,]0)?\s*(?:cfu|crediti|ects|c\.f\.u\.)\b/i;
    R.cfuPrima = /\b(?:cfu|crediti|ects)\s*[:=]?\s*(\d{1,2})\b/i;
    R.lode = /\b30\s*(?:e\s*lode|con\s*lode|cum\s*laude|l|e\s*l\.?)(?![a-z])|\b30\s*\/\s*30\s*(?:e\s*)?l(?:ode)?\b|\b30L\b/i;
    R.votoTrentesimi = /\b(1[89]|2\d|30)\s*\/\s*30\b/;
    R.data = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/;
    R.dataG = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/g;
    R.ssdG = /\b[A-Z]{1,5}(?:-[A-Z]{1,5})?\s*\/\s*\d{2}\b/g;
    R.esitoOk = /\b(idone[oa]|superat[oa]|approvat[oa]|giudizio\s*positivo|passed|sup)\b/i;
    R.tipoIdoneita = /idoneit(?:à|a'|a\b)|\bido\b/i;
    R.anno = /\b(?:([1-6])\s*°?\s*anno|anno\s*(?:di\s*corso\s*)?[:]?\s*([1-6])|(I{1,3}|IV|V|VI)\s+anno|(primo|secondo|terzo|quarto|quinto|sesto)\s+anno)(?:\s+di\s+corso)?\b/i;
    R.periodoSrc = "\\b\\d\\s*°?\\s*(?:ciclo|semestre|periodo|trimestre|quadrimestre)\\b(?:\\s+(?:semestrale|annuale|trimestrale))?|\\b(?:primo|secondo|terzo)\\s+(?:ciclo|semestre|periodo|trimestre)\\b|\\b(?:ciclo\\s+)?(?:annuale|semestrale)(?:\\s+unico)?\\b";
    R.periodo = new RegExp(R.periodoSrc, 'i');
    R.periodoG = new RegExp(R.periodoSrc, 'gi');
    R.codice = /^\s*(?:[A-Z]{0,4}\d{3,}[A-Z0-9]*|\d{2,}[A-Z]\w*)\s*[-–:·|]?\s*/;
    R.numeroG = new RegExp('(?<![\\w/.,-])(\\d{1,2})(?:[.,]0)?(?![\\w/.,-])', 'g');
    R.nonNome = new RegExp("^(?:(?:cfu|crediti|ects|anno|anni|ore|lode|ciclo|annuale|periodo|voto|ssd|tipo|sup|freq|" +
      "gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic|gennaio|febbraio|marzo|aprile|maggio|giugno|" +
      "luglio|agosto|settembre|ottobre|novembre|dicembre)(?![A-Za-zÀ-ÿ])|" +
      "superat|idone|approvat|pianificat|frequentat|obbligator|semestr|sostenut)", 'i');
    R.colonneG = new RegExp("(?<=\\s)(\\d{1,2})\\s+(?=([A-ZÀ-Ý](?:[A-Za-zÀ-ÿ'’]{2,}|\\s+[a-zà-ÿ]{3,})))", 'g');
    R.indirizzo = new RegExp("^\\s*(via|viale|piazza|piazzale|largo|vicolo|strada|località|loc\\.)\\s" +
      "|\\b(via|viale|piazza|piazzale|corso|largo)\\s+[A-Za-zÀ-ÿ'.]+.*\\b\\d{5}\\b" +
      "|\\b\\d{5}\\s+[A-Za-zÀ-ÿ' ]+\\(?[A-Z]{2}\\)" +
      "|\\b(tel|telefono|fax|p\\.?\\s?iva|partita iva|c\\.f\\.|codice fiscale|cookie policy|copyright)\\b|©", 'i');
  } catch (e) {
    root.LaureandoImporta = null; // browser troppo vecchio: il riquadro non viene mostrato
    return;
  }

  var righeDaSaltare = ['attività obbligatorie', 'attivita obbligatorie', 'attività a scelta', 'attivita a scelta',
    'corsi a libera scelta', 'insegnamenti a scelta', 'insegnamenti opzionali', 'non attivo',
    'piano didattico', 'piano di studio', 'manifesto degli studi',
    "erogato nell'ateneo", 'erogato nell’ateneo', 'totale cfu'];
  var paroleIntestazione = ['insegnamento', 'attività didattica', 'attivita didattica', 'denominazione',
    'totale', 'media', 'libretto', 'piano di studi', 'anno accademico',
    'crediti acquisiti', 'cfu totali', 'esami sostenuti'];
  var paroleDaTogliere = ['obbligatorio', 'obbligatoria', 'a scelta', 'a libera scelta', 'opzionale',
    'superato', 'superata', 'idoneo', 'idonea', 'approvato', 'approvata',
    'frequentato', 'frequentata', 'pianificato', 'pianificata', 'in corso',
    'da sostenere', 'non sostenuto', 'voto', 'data esame', 'esame',
    'sup.', 'sup', 'freq.', 'freq'];
  var reTogliere = paroleDaTogliere.map(function (p) {
    return new RegExp('(?<![A-Za-zÀ-ÿ])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-zÀ-ÿ])', 'gi');
  });

  function romano(s) { return ({ I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 })[s.toUpperCase()] || 0; }
  function annoDa(m) {
    var n = parseInt(m[1] || m[2] || '', 10);
    if (!isNaN(n)) return n;
    if (m[3]) return romano(m[3]);
    return ({ primo: 1, secondo: 2, terzo: 3, quarto: 4, quinto: 5, sesto: 6 })[(m[4] || '').toLowerCase()] || 0;
  }
  function contiene(basso, lista) { return lista.some(function (p) { return basso.indexOf(p) >= 0; }); }

  function titoloSezione(riga, sez) {
    var resto = riga.replace(sez[0], '').replace(/[:\-–]/g, '').trim().toLowerCase();
    if (resto.length <= 1) return true;
    if (riga.length > 60 || /\d/.test(resto) || R.cfu.test(riga)) return false;
    return /^(attivit[àa]|insegnament|esami|corsi|discipline|piano)/.test(resto);
  }

  function continuaNome(prima, riga) {
    if (/\d/.test(riga) || riga.indexOf('\t') >= 0 || riga.length > 60) return false;
    var p = prima.trim();
    if (/(?:^|\s)(e|ed|di|del|dello|della|delle|dei|degli|dell'|dell’|per|con|a|al|alla|in|nel|nella|tra|fra|and|of|for)$|[,\-–]$/i.test(p)) return true;
    function maiuscolo(t) { return t === t.toUpperCase() && /[A-Z]/.test(t); }
    var paroleIPrima = p.replace(R.codice, '').split(/\s+/).filter(function (w) { return w.length > 1; }).length;
    var lettere = (riga.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    return maiuscolo(p) && maiuscolo(riga) && paroleIPrima >= 2 && lettere >= 4 && riga.split(/\s+/).length <= 4;
  }

  function intestazionePagina(r) {
    if (/^pag(ina|\.)?\s*:?\s*\d+(\s*(di|\/|of)\s*\d+)?$/i.test(r)) return true;
    var m = /^(\d{1,3})\s+\S.*\s(\d{1,3})$/.exec(r);
    return !!m && m[1] === m[2] && r.indexOf('\t') < 0;
  }

  function frase(r) {
    if (r.indexOf('\t') >= 0) return false;
    var parole = r.split(/\s+/).filter(function (p) { return /[A-Za-zÀ-ÿ]{2,}/.test(p); }).length;
    return parole > 14 || (parole > 8 && /[.!?]\s+[A-ZÀ-Ý]/.test(r));
  }

  function dividiColonne(r) {
    if (r.indexOf('\t') >= 0) return [r];
    var punti = [], m;
    R.colonneG.lastIndex = 0;
    while ((m = R.colonneG.exec(r)) !== null) {
      var n = parseInt(m[1], 10);
      if (n < 3 || n > 30) continue;
      if (R.nonNome.test(m[2])) continue;
      var inizio = punti.length ? punti[punti.length - 1] : 0;
      if ((r.substring(inizio, m.index).match(/[A-Za-zÀ-ÿ]/g) || []).length < 3) continue;
      punti.push(m.index + m[1].length);
    }
    if (!punti.length) return [r];
    var out = [], da = 0;
    punti.forEach(function (p) { out.push(r.substring(da, p).trim()); da = p; });
    var resto = r.substring(da).trim();
    if (resto) out.push(resto);
    return out;
  }

  function nomeValido(nome) {
    if ((nome.match(/[A-Za-zÀ-ÿ]/g) || []).length < 3) return false;
    var basso = nome.toLowerCase();
    if (/\b(cfu|crediti|ects)\b/.test(basso)) return false;
    return !paroleIntestazione.some(function (p) {
      return basso === p || (basso.indexOf(p + ' ') === 0 && basso.length < p.length + 6);
    });
  }

  function maiuscolaIniziale(t) {
    var parole = t.toLowerCase().split(' ');
    for (var i = 0; i < parole.length; i++) {
      var p = parole[i], ultima = i === parole.length - 1;
      if (/^(ii|iii|iv|vi)$/.test(p) || /^[a-z]-?\d{1,2}$/.test(p) || (ultima && i > 0 && /^(i|v|[b-df-hj-np-z])$/.test(p))) {
        parole[i] = p.toUpperCase();
      } else if (i === 0 && p) {
        parole[i] = p[0].toUpperCase() + p.substring(1);
      }
    }
    return parole.join(' ');
  }

  function pulisciNome(s) {
    var t = ' ' + s.replace(/\t/g, ' ') + ' ';
    reTogliere.forEach(function (re) { t = t.replace(re, ' '); });
    t = t.replace(R.ssdG, ' ').replace(R.codice, ' ').replace(R.periodoG, ' ');
    t = t.replace(/[|·•;_*]+/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    t = t.replace(/^[-–:,.()\s]+|[-–:,.(\s]+$/g, '').trim();
    if (t.length > 2 && t === t.toUpperCase() && /[A-Z]/.test(t)) t = maiuscolaIniziale(t);
    return t;
  }

  function tuttiNumeri(riga) {
    var out = [], m;
    R.numeroG.lastIndex = 0;
    while ((m = R.numeroG.exec(riga)) !== null) out.push({ start: m.index, end: m.index + m[0].length, v: parseInt(m[1], 10), txt: m[1] });
    return out;
  }

  function leggiRiga(rigaOriginale) {
    var riga = rigaOriginale;
    if (R.indirizzo.test(riga)) return null;
    var basso = riga.toLowerCase();
    if (paroleIntestazione.some(function (p) { return basso.indexOf(p) === 0; }) && !R.cfu.test(riga) && !tuttiNumeri(riga).length) return null;
    riga = riga.replace(R.periodoG, ' ');
    if (riga.indexOf('\t') >= 0) riga = riga.split('\t').map(function (c) { return /^\s*[A-FR]\s*$/.test(c) ? '' : c; }).join('\t');

    var data = null, md = R.data.exec(riga);
    if (md) {
      var a = parseInt(md[3], 10); if (a < 100) a += 2000;
      var g = parseInt(md[1], 10), me = parseInt(md[2], 10);
      if (g >= 1 && g <= 31 && me >= 1 && me <= 12) data = new Date(a, me - 1, g);
      riga = riga.replace(R.dataG, ' ');
    }

    var anno = 0, ma = R.anno.exec(riga);
    if (ma) { anno = annoDa(ma); riga = riga.replace(ma[0], ' '); }

    if (anno === 0 && riga.indexOf('\t') >= 0) {
      var celle = riga.split('\t'), numeriche = [];
      for (var i = 0; i < celle.length; i++) if (/^\s*\d{1,2}\s*$/.test(celle[i])) numeriche.push(i);
      if (numeriche.length >= 2) {
        var primo = parseInt(celle[numeriche[0]].trim(), 10), secondo = parseInt(celle[numeriche[1]].trim(), 10);
        if (primo >= 1 && primo <= 6 && (numeriche.length >= 3 || secondo < 18)) {
          anno = primo; celle[numeriche[0]] = ''; riga = celle.join('\t');
        }
      }
    }

    riga = riga.replace(R.ssdG, ' ').replace(/\b\d{4}\s*\/\s*\d{2,4}\b/g, ' ');

    var lode = false, voto = null, ml = R.lode.exec(riga);
    if (ml) { lode = true; voto = 30; riga = riga.replace(ml[0], ' '); }
    else {
      var mv = R.votoTrentesimi.exec(riga);
      if (mv) { voto = parseInt(mv[1], 10); riga = riga.replace(mv[0], ' '); }
    }
    var esitoOk = R.esitoOk.test(riga);
    var senzaVoto = voto === null && (R.tipoIdoneita.test(riga) || /\bidone[oa]\b/i.test(riga));

    var cfu = null, mc = R.cfu.exec(riga) || R.cfuPrima.exec(riga);
    if (mc) { cfu = parseInt(mc[1], 10); riga = riga.replace(mc[0], ' '); }

    riga = riga.replace(R.codice, '');

    var numeri = tuttiNumeri(riga), usati = [];
    if (cfu === null && numeri.length >= 2) {
      var na = numeri[numeri.length - 2], nb = numeri[numeri.length - 1];
      if (voto === null && !senzaVoto && nb.v >= 18 && nb.v <= 30 && na.v < 18) { cfu = na.v; voto = nb.v; usati.push(na, nb); }
      else { cfu = nb.v; usati.push(nb); }
    } else if (cfu === null && numeri.length) {
      cfu = numeri[numeri.length - 1].v; usati.push(numeri[numeri.length - 1]);
    } else if (cfu !== null && voto === null && !senzaVoto && numeri.length) {
      var v = numeri[numeri.length - 1];
      var celleO = rigaOriginale.split('\t').map(function (c) { return c.trim(); }).filter(function (c) { return c; });
      var colonnaVoto = celleO.length >= 3 && celleO[celleO.length - 1] === v.txt;
      if (v.v >= 18 && v.v <= 30 && (data !== null || colonnaVoto)) { voto = v.v; usati.push(v); }
    }
    usati.sort(function (x, y) { return y.start - x.start; }).forEach(function (u) {
      riga = riga.substring(0, u.start) + ' ' + riga.substring(u.end);
    });

    var idoneita = voto === null && senzaVoto;
    if (cfu === null || cfu < 1 || cfu > 30) return null;
    var aScelta = /a\s+(libera\s+)?scelta\s+dello\s+studente/i.test(rigaOriginale);
    var nome = pulisciNome(riga);
    if (rigaOriginale.indexOf('\t') >= 0) {
      var cc = rigaOriginale.split('\t');
      for (var k = 0; k < cc.length; k++) {
        if (R.data.test(cc[k]) || R.periodo.test(cc[k])) continue;
        var nn = pulisciNome(cc[k]);
        if (nomeValido(nn) && /[A-Za-zÀ-ÿ]{3,}/.test(nn)) { nome = nn; break; }
      }
    }
    return { nome: aScelta ? 'A scelta dello studente' : nome, cfu: cfu, voto: voto, lode: lode, idoneita: idoneita,
      superato: voto !== null || (esitoOk && voto === null), data: data, anno: anno };
  }

  function leggi(testo) {
    var righe = [];
    testo.replace(/\r/g, '\n').split('\n').map(function (r) { return r.replace(/\u00a0/g, ' ').trim(); })
      .filter(function (r) { return r && !intestazionePagina(r) && !frase(r); })
      .forEach(function (r) { righe = righe.concat(dividiColonne(r)); });
    var trovati = [], nomeInAttesa = null, grezzoInAttesa = '', annoSezione = 0;
    righe.forEach(function (riga) {
      var sez = R.anno.exec(riga);
      if (sez && titoloSezione(riga, sez)) { annoSezione = annoDa(sez); nomeInAttesa = null; return; }
      if (contiene(riga.toLowerCase(), righeDaSaltare)) { nomeInAttesa = null; return; }
      var letto = leggiRiga(riga);
      if (letto && letto.anno === 0) letto.anno = annoSezione;
      if (!letto) {
        if (/^[A-Z]{0,4}\d{3,}[A-Z0-9]*$/.test(riga.trim())) { nomeInAttesa = null; grezzoInAttesa = ''; return; }
        var nome = pulisciNome(riga);
        if (nomeInAttesa !== null && continuaNome(grezzoInAttesa, riga) && nome) {
          grezzoInAttesa = grezzoInAttesa + ' ' + riga; nomeInAttesa = pulisciNome(grezzoInAttesa); return;
        }
        if (nomeValido(nome)) { nomeInAttesa = nome; grezzoInAttesa = riga; }
        return;
      }
      if (!letto.nome) { if (nomeInAttesa === null) return; letto.nome = nomeInAttesa; }
      nomeInAttesa = null;
      if (nomeValido(letto.nome)) trovati.push(letto);
    });
    var perNome = {}, ordine = [];
    trovati.forEach(function (e) {
      var k = e.nome.toLowerCase(), prima = perNome[k];
      if (!prima) ordine.push(k);
      if (!prima || (!prima.superato && e.superato)) perNome[k] = e;
    });
    return ordine.map(function (k) { return perNome[k]; });
  }

  root.LaureandoImporta = { leggi: leggi };
})(typeof window !== 'undefined' ? window : globalThis);
