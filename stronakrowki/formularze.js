/*
 * Formularze: wycena, rezerwacja wycieczki, próbka.
 *
 * USTAWIENIA (jedyne miejsce do zmiany):
 * - email: adres, na który mają trafiać zgłoszenia, gdy klucz jest pusty,
 * - klucz: klucz z web3forms.com. Zakłada się go na adres, który ma dostawać zgłoszenia.
 *
 * Bez klucza formularz otwiera program pocztowy klienta z gotową wiadomością.
 * Z kluczem wysyła zgłoszenie bezpośrednio, bez opuszczania strony.
 */
(function () {
  "use strict";

  var USTAWIENIA = {
    wycena:    { email: "sklep@krowki24.pl", klucz: "", temat: "Zapytanie o wycenę krówek dla firmy" },
    wycieczka: { email: "sklep@krowki24.pl", klucz: "", temat: "Prośba o rezerwację wycieczki" },
    probka:    { email: "sklep@krowki24.pl", klucz: "", temat: "Prośba o darmową próbkę krówek" }
  };
  var ADRES_WYSYLKI = "https://api.web3forms.com/submit";

  // Do analityki trafia tylko nazwa formularza, nigdy dane z pól.
  function track(event, name) {
    (window.dataLayer = window.dataLayer || []).push({ event: event, form_name: name });
  }

  function isoToday() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function label(input) {
    var s = input.closest("label").querySelector("span").cloneNode(true);
    s.querySelectorAll("small").forEach(function (x) { x.remove(); });
    return s.textContent.replace("*", "").trim();
  }

  function rows(form) {
    return Array.prototype.filter.call(form.elements, function (el) {
      return el.name && el.name !== "botcheck" && el.name !== "zgoda" && el.value.trim();
    }).map(function (el) { return [label(el), el.value.trim()]; });
  }

  document.querySelectorAll("form[data-krowki-form]").forEach(function (form) {
    var name = form.dataset.krowkiForm, cfg = USTAWIENIA[name];
    var status = form.querySelector(".kform-status"), btn = form.querySelector("button[type=submit]");

    form.querySelectorAll("[data-min-today]").forEach(function (el) { el.min = isoToday(); });
    form.querySelectorAll("[data-weekdays]").forEach(function (el) {
      el.addEventListener("input", function () {
        var day = el.value ? new Date(el.value + "T12:00").getDay() : 1;
        el.setCustomValidity(day === 0 || day === 6 ? "Wycieczki odbywają się od poniedziałku do piątku. Wybierz inny dzień." : "");
      });
    });

    function say(text, kind) { status.textContent = text; status.className = "kform-status " + (kind || ""); }

    function mailto() {
      var body = rows(form).map(function (r) { return r[0] + ": " + r[1]; }).join("\n");
      window.location.href = "mailto:" + cfg.email + "?subject=" + encodeURIComponent(cfg.temat) + "&body=" + encodeURIComponent(body.replace(/\n/g, "\r\n"));
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.botcheck.checked) return;

      if (!cfg.klucz) {
        mailto();
        say("Zgłoszenie nie jest jeszcze wysłane. Otworzyliśmy Twój program pocztowy z gotową wiadomością, kliknij w nim „Wyślij”. Jeśli nic się nie otworzyło, napisz na " + cfg.email + ".", "info");
        track("form_mail_open", name);
        return;
      }

      var data = { access_key: cfg.klucz, subject: cfg.temat, from_name: "Strona krowki.pl", replyto: form.elements.email.value };
      rows(form).forEach(function (r) { data[r[0]] = r[1]; });
      data["Zgoda na przetwarzanie danych"] = "tak";
      btn.disabled = true;
      say("Wysyłamy…");
      fetch(ADRES_WYSYLKI, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().then(function (j) { if (!r.ok || !j.success) throw new Error("form"); });
      }).then(function () {
        form.reset();
        say("Dziękujemy, zgłoszenie dotarło. Odpowiemy e-mailem lub telefonicznie.", "ok");
        track("form_sent_" + name, name);
      }).catch(function () {
        say("Nie udało się wysłać zgłoszenia. Spróbuj ponownie albo napisz na " + cfg.email + ".", "err");
      }).then(function () { btn.disabled = false; });
    });
  });
})();
