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
