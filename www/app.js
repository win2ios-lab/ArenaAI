"use strict";

/* ArenaAI — logica della schermata locale (caricamento / offline / errore).
   Questa pagina viene mostrata dalla WebView quando il sito ufficiale non è
   raggiungibile (server.errorPath di Capacitor). Nessuna chiamata di rete verso
   servizi terzi: l'unico indirizzo contattato è https://arena.ai. */

(function () {
  var SITO_UFFICIALE = "https://arena.ai";
  var URL_SONDA = "https://arena.ai/favicon.ico";
  var TIMEOUT_SONDA_MS = 8000;
  var ATTESA_MINIMA_CARICAMENTO_MS = 500;

  var istanteAvvio = Date.now();
  var verificaInCorso = false;

  var pannelli = {
    caricamento: document.getElementById("pannello-caricamento"),
    offline: document.getElementById("pannello-offline"),
    errore: document.getElementById("pannello-errore")
  };

  var regioneAnnunci = document.getElementById("annunci");
  var pulsantiRiprova = document.querySelectorAll("[data-azione=\"riprova\"]");

  function annuncia(messaggio) {
    if (!regioneAnnunci) {
      return;
    }
    regioneAnnunci.textContent = "";
    window.setTimeout(function () {
      regioneAnnunci.textContent = messaggio;
    }, 60);
  }

  function mostra(nomePannello) {
    Object.keys(pannelli).forEach(function (chiave) {
      var elemento = pannelli[chiave];
      if (elemento) {
        elemento.hidden = chiave !== nomePannello;
      }
    });
    document.body.setAttribute("data-stato", nomePannello);
  }

  function attesaMinima() {
    var trascorso = Date.now() - istanteAvvio;
    var resto = ATTESA_MINIMA_CARICAMENTO_MS - trascorso;
    if (resto <= 0) {
      return Promise.resolve();
    }
    return new Promise(function (risolvi) {
      window.setTimeout(risolvi, resto);
    });
  }

  function sondaConnessione() {
    if (navigator.onLine === false) {
      return Promise.resolve(false);
    }

    return new Promise(function (risolvi) {
      var concluso = false;
      var timer = null;
      var controller = null;

      function concludi(esito) {
        if (concluso) {
          return;
        }
        concluso = true;
        if (timer !== null) {
          window.clearTimeout(timer);
        }
        risolvi(esito);
      }

      try {
        if (typeof AbortController === "function") {
          controller = new AbortController();
        }

        timer = window.setTimeout(function () {
          if (controller) {
            controller.abort();
          }
          concludi(false);
        }, TIMEOUT_SONDA_MS);

        window.fetch(URL_SONDA + "?verifica=" + Date.now(), {
          method: "GET",
          mode: "no-cors",
          cache: "no-store",
          redirect: "follow",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: controller ? controller.signal : undefined
        }).then(function () {
          concludi(true);
        }).catch(function () {
          concludi(false);
        });
      } catch (errore) {
        concludi(false);
      }
    });
  }

  function aggiornaStato() {
    if (verificaInCorso) {
      return;
    }
    verificaInCorso = true;
    mostra("caricamento");
    annuncia("Verifica della connessione in corso.");

    sondaConnessione().then(function (raggiungibile) {
      return attesaMinima().then(function () {
        return raggiungibile;
      });
    }).then(function (raggiungibile) {
      if (navigator.onLine === false) {
        mostra("offline");
        annuncia("Sei offline. Attiva una connessione a internet e tocca Riprova.");
      } else if (raggiungibile) {
        mostra("errore");
        annuncia("Arena AI non ha risposto. Tocca Riprova per riaprire il sito.");
      } else {
        mostra("errore");
        annuncia("Arena AI non è raggiungibile. Tocca Riprova per riprovare.");
      }
      verificaInCorso = false;
    }).catch(function () {
      mostra(navigator.onLine === false ? "offline" : "errore");
      verificaInCorso = false;
    });
  }

  function riprova() {
    if (navigator.onLine === false) {
      mostra("offline");
      annuncia("Sei offline. Attiva una connessione a internet e tocca Riprova.");
      return;
    }
    mostra("caricamento");
    annuncia("Riapertura di Arena AI.");
    window.setTimeout(function () {
      window.location.replace(SITO_UFFICIALE);
    }, 150);
  }

  Array.prototype.forEach.call(pulsantiRiprova, function (pulsante) {
    pulsante.addEventListener("click", riprova);
  });

  window.addEventListener("offline", function () {
    mostra("offline");
    annuncia("Connessione assente. Sei offline.");
  });

  window.addEventListener("online", function () {
    annuncia("Connessione ripristinata. Verifico Arena AI.");
    aggiornaStato();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && navigator.onLine === false) {
      mostra("offline");
    }
  });

  aggiornaStato();
})();
