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
     Step 1: pick a date  →  Step 2: pick a time  →  Step 3: Cal.com confirm form.
     Availability comes from Cal.com's public slots API; the final booking is made
     in Cal.com's embedded form, opened directly on the chosen slot.
     Set CAL_USER / CAL_EVENT to your Cal.com link (cal.com/CAL_USER/CAL_EVENT).
     While CAL_USER is empty the booking section and its button stay hidden. */
  var CAL_USER = "dev-sirius-0hvrep";
  var CAL_EVENT = "30min";
  var CAL_ORIGIN = "https://cal.com";
  var CAL_API = "https://api.cal.com/v2/slots";

  if (CAL_USER) document.body.classList.add("has-booking");
  var booking = document.querySelector("#book");
  var picker = document.querySelector("#cal-picker");
  if (booking && picker && CAL_USER) {
    booking.hidden = false;
    document.body.classList.add("has-booking");

    var locale = ja ? "ja-JP" : "en-US";
    var tz = "UTC";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) {}

    var L = ja ? {
      prev: "前の月", next: "次の月", pickDate: "ご希望の日付を選択してください",
      pickTime: "ご希望の時間を選択してください", changeDate: "日付を変更", changeTime: "時間を変更",
      loading: "空き状況を確認しています…", none: "この月に空きはありません。",
      nextAvail: "次の月を見る", error: "空き状況を読み込めませんでした。",
      openCal: "Cal.comで予約する", tz: "タイムゾーン"
    } : {
      prev: "Previous month", next: "Next month", pickDate: "Choose a date",
      pickTime: "Choose a time", changeDate: "Change date", changeTime: "Change time",
      loading: "Checking availability…", none: "No times available this month.",
      nextAvail: "See next month", error: "We couldn't load availability.",
      openCal: "Book on Cal.com", tz: "Time zone"
    };

    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var keyOf = function (y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

    var today = new Date();
    var todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
    var state = { year: today.getFullYear(), month: today.getMonth(), slots: {}, date: null, cache: {} };

    var fmtMonth = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" });
    var fmtDay = ja
      ? { format: function (dt) { return (dt.getMonth() + 1) + "月" + dt.getDate() + "日（" + new Intl.DateTimeFormat("ja-JP", { weekday: "short" }).format(dt) + "）"; } }
      : new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" });
    var fmtTime = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: tz });
    var weekdays = [];
    for (var w = 0; w < 7; w++) {
      weekdays.push(new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2026, 1, 1 + w)));
    }
    var dateFromKey = function (k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };

    var fetchMonth = function (year, month) {
      var ck = year + "-" + month;
      if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
      var start = keyOf(year, month, 1);
      if (start < todayKey) start = todayKey;
      var end = keyOf(year, month, new Date(year, month + 1, 0).getDate());
      var url = CAL_API + "?eventTypeSlug=" + encodeURIComponent(CAL_EVENT) +
        "&username=" + encodeURIComponent(CAL_USER) +
        "&start=" + start + "&end=" + end + "&timeZone=" + encodeURIComponent(tz);
      return fetch(url, { headers: { "cal-api-version": "2024-09-04" } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (json) { state.cache[ck] = json.data || {}; return state.cache[ck]; });
    };

    var tzNote = '<p class="picker__tz">' + L.tz + ": " + esc(tz.replace(/_/g, " ")) + "</p>";

    var renderLoading = function () {
      picker.innerHTML = '<div class="picker__status">' + L.loading + "</div>";
    };

    var renderError = function () {
      picker.innerHTML = '<div class="picker__status"><p>' + L.error + '</p>' +
        '<a class="btn btn--blue" href="' + CAL_ORIGIN + "/" + CAL_USER + "/" + CAL_EVENT +
        '" target="_blank" rel="noopener">' + L.openCal + ' <span class="arrow" aria-hidden="true">→</span></a></div>';
    };

    var isCurrentMonth = function () { return state.year === today.getFullYear() && state.month === today.getMonth(); };

    var renderDates = function () {
      var y = state.year, m = state.month;
      var first = new Date(y, m, 1).getDay();
      var days = new Date(y, m + 1, 0).getDate();
      var any = false;
      var cells = "";
      for (var i = 0; i < first; i++) cells += '<span class="picker__day is-empty" aria-hidden="true"></span>';
      for (var d = 1; d <= days; d++) {
        var k = keyOf(y, m, d);
        var open = state.slots[k] && state.slots[k].length;
        if (open) any = true;
        cells += open
          ? '<button type="button" class="picker__day is-open' + (k === todayKey ? " is-today" : "") + '" data-date="' + k + '" aria-label="' + esc(fmtDay.format(dateFromKey(k))) + '">' + d + "</button>"
          : '<span class="picker__day' + (k === todayKey ? " is-today" : "") + '">' + d + "</span>";
      }
      picker.innerHTML =
        '<div class="picker__head">' +
          '<p class="picker__step">' + L.pickDate + "</p>" +
          '<div class="picker__month">' +
            '<button type="button" class="picker__nav" data-nav="-1" aria-label="' + L.prev + '"' + (isCurrentMonth() ? " disabled" : "") + '>‹</button>' +
            '<h3 aria-live="polite">' + esc(fmtMonth.format(new Date(y, m, 1))) + "</h3>" +
            '<button type="button" class="picker__nav" data-nav="1" aria-label="' + L.next + '">›</button>' +
          "</div>" +
        "</div>" +
        '<div class="picker__grid picker__weekdays" aria-hidden="true">' + weekdays.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") + "</div>" +
        '<div class="picker__grid">' + cells + "</div>" +
        (any ? "" : '<div class="picker__empty"><p>' + L.none + '</p><button type="button" class="btn btn--white" data-nav="1">' + L.nextAvail + ' <span class="arrow" aria-hidden="true">→</span></button></div>') +
        tzNote;
    };

    var renderTimes = function () {
      var list = state.slots[state.date] || [];
      picker.innerHTML =
        '<div class="picker__head">' +
          '<button type="button" class="picker__back" data-back="dates"><span aria-hidden="true">←</span> ' + L.changeDate + "</button>" +
          '<p class="picker__step">' + L.pickTime + "</p>" +
          '<h3 class="picker__date">' + esc(fmtDay.format(dateFromKey(state.date))) + "</h3>" +
        "</div>" +
        '<div class="picker__times">' +
          list.map(function (s) {
            return '<button type="button" class="picker__time" data-slot="' + esc(s.start) + '">' + esc(fmtTime.format(new Date(s.start))) + "</button>";
          }).join("") +
        "</div>" + tzNote;
      var firstTime = picker.querySelector(".picker__time");
      if (firstTime) firstTime.focus({ preventScroll: true });
    };

    var calReady = false;
    var loadCalScript = function () {
      if (calReady) return;
      calReady = true;
      (function (C, A, Lx) {
        var p = function (a, ar) { a.q.push(ar); };
        var d = C.document;
        C.Cal = C.Cal || function () {
          var cal = C.Cal; var ar = arguments;
          if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement("script")).src = A; cal.loaded = true; }
          if (ar[0] === Lx) {
            var api = function () { p(api, arguments); };
            var namespace = ar[1];
            api.q = api.q || [];
            if (typeof namespace === "string") { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ["initNamespace", namespace]); }
            else p(cal, ar);
            return;
          }
          p(cal, ar);
        };
      })(window, "https://app.cal.com/embed/embed.js", "init");
      window.Cal("init", "booking", { origin: CAL_ORIGIN });
      window.Cal.ns.booking("ui", { theme: "light", hideEventTypeDetails: true, cssVarsPerTheme: { light: { "cal-brand": "#3b3bf5" } } });
    };

    var embedSeq = 0;
    var renderConfirm = function (slotStart) {
      loadCalScript();
      var start = new Date(slotStart);
      var id = "cal-inline-" + (++embedSeq);
      picker.innerHTML =
        '<div class="picker__head">' +
          '<button type="button" class="picker__back" data-back="times"><span aria-hidden="true">←</span> ' + L.changeTime + "</button>" +
          '<h3 class="picker__date">' + esc(fmtDay.format(dateFromKey(state.date))) + " · " + esc(fmtTime.format(start)) + "</h3>" +
        "</div>" +
        '<div class="picker__embed" id="' + id + '"></div>';
      var config = {
        date: state.date,
        month: state.date.slice(0, 7),
        slot: start.toISOString(),
        timezone: tz,
        theme: "light"
      };
      var nameField = document.querySelector("#f-name");
      var emailField = document.querySelector("#f-email");
      if (nameField && nameField.value) config.name = nameField.value;
      if (emailField && emailField.value) config.email = emailField.value;
      window.Cal.ns.booking("inline", { elementOrSelector: "#" + id, calLink: CAL_USER + "/" + CAL_EVENT, config: config });
    };

    var showMonth = function (year, month) {
      state.year = year; state.month = month; state.date = null;
      renderLoading();
      fetchMonth(year, month)
        .then(function (slots) { state.slots = slots; renderDates(); })
        .catch(renderError);
    };

    picker.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.nav) {
        var dir = +btn.dataset.nav;
        var nd = new Date(state.year, state.month + dir, 1);
        showMonth(nd.getFullYear(), nd.getMonth());
      } else if (btn.dataset.date) {
        state.date = btn.dataset.date;
        renderTimes();
        loadCalScript();
      } else if (btn.dataset.slot) {
        renderConfirm(btn.dataset.slot);
      } else if (btn.dataset.back === "dates") {
        state.date = null;
        renderDates();
      } else if (btn.dataset.back === "times") {
        renderTimes();
      }
    });

    showMonth(state.year, state.month);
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
