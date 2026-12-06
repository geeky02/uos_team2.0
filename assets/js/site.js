(function () {
  "use strict";

  var ja = document.documentElement.lang === "ja";
  var t = {
    open: ja ? "メニューを開く" : "Open menu",
    close: ja ? "メニューを閉じる" : "Close menu",
    sending: ja ? "送信中…" : "Sending…",
    ok: ja ? "送信しました。担当者よりメールでご連絡いたします。" : "Thank you — we'll reply by email soon.",
    error: ja ? "送信できませんでした。時間をおいて再度お試しいただくか、メールでご連絡ください。" : "Something went wrong. Please try again or email us directly."
  };

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".menu-toggle");
  if (toggle) {
    var setMenu = function (open) {
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? t.close : t.open);
    };
    toggle.addEventListener("click", function () {
      setMenu(!document.body.classList.contains("menu-open"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
    document.addEventListener("click", function (e) {
      if (!document.body.classList.contains("menu-open")) return;
      if (!e.target.closest(".site-header")) setMenu(false);
    });
    document.querySelectorAll(".mobile-menu a").forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
  }

  /* ---------- Work filters ---------- */
  var filters = document.querySelectorAll(".filter");
  if (filters.length) {
    var items = document.querySelectorAll(".work-item");
    filters.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var value = btn.dataset.filter;
        filters.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        items.forEach(function (item) {
          item.hidden = value !== "all" && item.dataset.category !== value;
        });
      });
    });
  }

  /* ---------- Contact form (Web3Forms) ---------- */
  var form = document.querySelector("#contact-form");
  if (form) {
    var status = form.querySelector(".form-status");
    var submit = form.querySelector('button[type="submit"]');
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;

      var data = new FormData(form);
      var services = data.getAll("services");
      data.delete("services");
      if (services.length) data.append("services", services.join(", "));

      submit.disabled = true;
      status.className = "form-status";
      status.textContent = t.sending;

      fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data
      })
        .then(function (res) { return res.json(); })
        .then(function (json) {
          if (!json.success) throw new Error(json.message || "Failed");
          form.reset();
          status.className = "form-status is-ok";
          status.textContent = t.ok;
        })
        .catch(function () {
          status.className = "form-status is-error";
          status.textContent = t.error;
        })
        .finally(function () { submit.disabled = false; });
    });
  }

  /* ---------- Cal.com booking (contact page) ----------
     Set CAL_LINK to your Cal.com event, e.g. "miraisoftai/30min".
     While it is empty the booking section and its button stay hidden. */
  var CAL_LINK = "dev-sirius-0hvrep/30min";
  var CAL_ORIGIN = "https://cal.com";

  var booking = document.querySelector("#book");
  if (booking && CAL_LINK) {
    booking.hidden = false;
    document.body.classList.add("has-booking");

    var loadCal = function () {
      (function (C, A, L) {
        var p = function (a, ar) { a.q.push(ar); };
        var d = C.document;
        C.Cal = C.Cal || function () {
          var cal = C.Cal; var ar = arguments;
          if (!cal.loaded) {
            cal.ns = {}; cal.q = cal.q || [];
            d.head.appendChild(d.createElement("script")).src = A;
            cal.loaded = true;
          }
          if (ar[0] === L) {
            var api = function () { p(api, arguments); };
            var namespace = ar[1];
            api.q = api.q || [];
            if (typeof namespace === "string") {
              cal.ns[namespace] = cal.ns[namespace] || api;
              p(cal.ns[namespace], ar);
              p(cal, ["initNamespace", namespace]);
            } else p(cal, ar);
            return;
          }
          p(cal, ar);
        };
      })(window, "https://app.cal.com/embed/embed.js", "init");

      var config = { layout: "month_view", theme: "light" };
      var nameField = document.querySelector("#f-name");
      var emailField = document.querySelector("#f-email");
      if (nameField && nameField.value) config.name = nameField.value;
      if (emailField && emailField.value) config.email = emailField.value;

      window.Cal("init", "booking", { origin: CAL_ORIGIN });
      window.Cal.ns.booking("inline", { elementOrSelector: "#cal-inline", calLink: CAL_LINK, config: config });
      window.Cal.ns.booking("ui", {
        theme: "light",
        layout: "month_view",
        hideEventTypeDetails: false,
        cssVarsPerTheme: { light: { "cal-brand": "#3b3bf5" } }
      });
    };

    if ("IntersectionObserver" in window && location.hash !== "#book") {
      var calIo = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { calIo.disconnect(); loadCal(); }
      }, { rootMargin: "400px 0px" });
      calIo.observe(booking);
    } else {
      loadCal();
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }
})();
