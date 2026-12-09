/* Christmas 2026, variant B: the page itself is the order form.
   Step 1 product cards (steppers) -> step 2 flavour/topper per chosen item -> step 3 fulfilment
   -> step 4 details -> step 5 review. Live summary in the sidebar (desktop) and bottom bar (mobile).
   Sending is done by formly-config.js.

   ======================  CUT-OFF DATES: EDIT HERE  ======================
   All times are UK time (Europe/London), format 'YYYY-MM-DD HH:MM'.
   earlyBirdEnd     free "Merry Christmas" topper offer ends (exclusive)
   fri18End         Fri 18 Dec early collection can no longer be chosen
   deadlineEnd      public deadline "Orders close Sun 20 Dec": normal ordering ends,
                    then LAST-MINUTE mode starts (form open, subject to availability,
                    paid in full, no deposit)
   lastMinuteEnd    page switches to "Christmas orders are closed"
   To move a date, change it here (and the public wording on the page if needed).
   Preview any moment with ?xmas_date=2026-12-21 or ?xmas_date=2026-12-22T12:30
   ======================================================================== */
(function(){
  'use strict';

  var CUTOFFS = {
    earlyBirdEnd:  '2026-12-12 00:00',
    fri18End:      '2026-12-15 00:00',
    deadlineEnd:   '2026-12-21 00:00',
    lastMinuteEnd: '2026-12-22 12:00'
  };
  var PRODUCTS = {
    tree:    { name: 'Christmas Tree Cake', price: 90, cake: true, deposit: true },
    classic: { name: 'Christmas Classic 6"', price: 75, cake: true, deposit: true },
    bento:   { name: 'Christmas Bento 4"', price: 35, cake: true, deposit: false },
    cup6:    { name: 'Christmas Cupcakes, box of 6', price: 25, cake: false, deposit: false },
    cup12:   { name: 'Christmas Cupcakes, box of 12', price: 44, cake: false, deposit: false }
  };
  var ORDER = ['tree', 'classic', 'bento', 'cup6', 'cup12'];
  var TOPPER_PRICE = { none: 0, merry: 5, personal: 10 };
  var ZONES = {
    free: { label: 'Brampton / central Huntingdon', fee: 0 },
    six: { label: 'St Neots / St Ives', fee: 6 },
    twelve: { label: 'Cambridge / Peterborough', fee: 12 },
    check: { label: 'Not sure / elsewhere', fee: null }
  };
  var SLOTS = {
    '23': ['10:00–11:00', '11:00–12:00', '12:00–13:00', '13:00–14:00'],
    '24': ['09:00–10:00', '10:00–11:00', '11:00–12:00'],
    '18': ['Time arranged with you']
  };
  var DELIVERY_WINDOW = {
    '23': 'Wed 23 Dec, between 14:00 and 18:00 (I’ll confirm a 2-hour window by Tue 22 Dec)',
    '24': 'Thu 24 Dec, between 12:00 and 15:00 (I’ll confirm a 2-hour window by Tue 22 Dec)'
  };
  var MAX_QTY = 10;

  function $(sel, root){ return (root || document).querySelector(sel); }
  function $all(sel, root){ return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function money(n){ return '£' + Number(n || 0).toFixed(2); }
  function dayKey(day){ return day === 'Fri 18 December' ? '18' : (day === 'Thu 24 December' ? '24' : (day === 'Wed 23 December' ? '23' : '')); }

  // Current UK time as 'YYYY-MM-DD HH:MM' (independent of the visitor's own time zone)
  function londonNow(){
    try {
      var o = new URLSearchParams(window.location.search).get('xmas_date');
      if(o && /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2})?$/.test(o)) return o.length === 10 ? o + ' 09:00' : o.replace('T', ' ');
    } catch(e){}
    try {
      var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date()).forEach(function(x){ p[x.type] = x.value; });
      return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute;
    } catch(e2){
      var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
    }
  }
  var NOW = londonNow();
  var STATE = {
    earlyBird: NOW < CUTOFFS.earlyBirdEnd,
    fri18: NOW < CUTOFFS.fri18End,
    lastMinute: NOW >= CUTOFFS.deadlineEnd && NOW < CUTOFFS.lastMinuteEnd,
    closed: NOW >= CUTOFFS.lastMinuteEnd
  };

  function applyDateStates(){
    $all('[data-xmas-show]').forEach(function(el){ el.hidden = !STATE[el.getAttribute('data-xmas-show')]; });
    $all('[data-xmas-hide]').forEach(function(el){ el.hidden = !!STATE[el.getAttribute('data-xmas-hide')]; });
    // public-deadline wording ("Orders close Sun 20 Dec") only before the deadline
    $all('[data-xmas-normal]').forEach(function(el){ el.hidden = STATE.lastMinute || STATE.closed; });
    $all('[data-xmas-lastminute]').forEach(function(el){ el.hidden = !STATE.lastMinute; });
    $all('[data-xmas-closed]').forEach(function(el){ el.hidden = !STATE.closed; });
    if(STATE.closed){
      $all('[data-xmas-open]').forEach(function(el){ el.hidden = true; });
      var bar = $('[data-bar]'); if(bar) bar.style.display = 'none';
      $all('[data-xmas-closed-swap]').forEach(function(a){ a.setAttribute('href', '/Bespoke-Order/'); a.textContent = 'Order a birthday cake'; });
    }
    if(STATE.lastMinute){
      var v = document.querySelector('input[name="form_version"]'); if(v) v.value += '-lastminute';
    }
  }

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function captureUtm(form){
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem('dc_xmas_utm') || '{}') || {}; } catch(e){}
    var params; try { params = new URLSearchParams(window.location.search); } catch(e2){ params = null; }
    var fresh = {};
    if(params){ UTM_KEYS.forEach(function(k){ var v = params.get(k); if(v) fresh[k] = v.slice(0, 120); }); }
    if(Object.keys(fresh).length){
      stored = fresh; stored.landing_url = window.location.href.slice(0, 300);
      try { sessionStorage.setItem('dc_xmas_utm', JSON.stringify(stored)); } catch(e3){}
    }
    UTM_KEYS.concat(['landing_url']).forEach(function(k){
      var f = form.querySelector('input[name="' + k + '"]'); if(f && stored[k]) f.value = stored[k];
    });
    var heard = form.querySelector('select[name="heard_from"]');
    var src = String(stored.utm_source || '').toLowerCase(), med = String(stored.utm_medium || '').toLowerCase(), map = null;
    if(src === 'instagram') map = 'Instagram';
    else if(src === 'facebook') map = med.indexOf('group') !== -1 ? 'Facebook group' : 'Facebook';
    else if(src === 'google' || src === 'gbp') map = 'Google';
    else if(src === 'whatsapp') map = 'WhatsApp message from me';
    if(heard && map && !heard.value) heard.value = map;
  }

  function init(){
    applyDateStates();
    var form = document.getElementById('order');
    if(!form || STATE.closed) return;
    captureUtm(form);

    var qty = {}; ORDER.forEach(function(k){ qty[k] = 0; });
    var friWrap = $('[data-fri18-option]', form), friInput = friWrap ? $('input', friWrap) : null;
    var friMsg = $('[data-fri18-msg]', form), friHint = $('[data-fri18-hint]', form);
    var collectBox = $('[data-collect-box]', form), deliveryBox = $('[data-delivery-box]', form);
    var slotSelect = $('select[name="collection_slot"]', form), windowNote = $('[data-delivery-window]', form);
    var allergyBox = $('[data-allergy-box]', form), errorBox = $('[data-order-error]', form);
    var bar = $('[data-bar]'), barTotal = $('[data-bar-total]'), barMeta = $('[data-bar-meta]'), barBtn = $('[data-bar-btn]');
    var pc = form.querySelector('input[name="postcode"]');

    function radioVal(name){ var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
    function setHidden(name, value){ var f = form.querySelector('input[type="hidden"][name="' + name + '"]'); if(f) f.value = value; }
    function count(){ var c = 0; ORDER.forEach(function(k){ c += qty[k]; }); return c; }
    function onlySmallItems(){
      var any = false, ok = true;
      ORDER.forEach(function(k){ if(qty[k] > 0){ any = true; if(PRODUCTS[k].deposit) ok = false; } });
      return any && ok;
    }

    function syncProducts(){
      ORDER.forEach(function(k){
        var n = qty[k];
        var box = form.querySelector('[data-qty="' + k + '"]');
        if(box){
          $('output', box).textContent = String(n);
          if(n > 0) box.removeAttribute('data-zero'); else box.setAttribute('data-zero', '');
          $('[data-step="1"]', box).disabled = n >= MAX_QTY;
        }
        var opt = form.querySelector('[data-opt="' + k + '"]'); if(opt) opt.classList.toggle('is-on', n > 0);
        var cfg = form.querySelector('[data-config="' + k + '"]');
        if(cfg){
          cfg.disabled = n <= 0;
          var q = $('[data-config-qty="' + k + '"]', cfg); if(q) q.textContent = String(n);
          var multi = $('[data-multi-note]', cfg); if(multi) multi.hidden = n < 2;
          var big = $('[data-big-note]', cfg); if(big) big.hidden = n <= 5;
          var offer = $('[data-offer-note]', cfg); if(offer) offer.hidden = n < 8;
          var topper = form.querySelector('input[name="' + k + '_topper"]:checked');
          var words = $('[data-topper-words]', cfg);
          if(words){
            var on = n > 0 && topper && topper.value === 'personal';
            words.hidden = !on;
            var inp = $('input', words); if(inp){ inp.disabled = !on; inp.required = !!on; }
          }
        }
      });
      $all('[data-card]', form).forEach(function(card){
        var keys = card.getAttribute('data-card').split(' '), n = 0;
        keys.forEach(function(k){ n += qty[k] || 0; });
        card.classList.toggle('is-on', n > 0);
        var chk = $('[data-card-check]', card); if(chk) chk.textContent = '✓ ' + n + ' added';
      });
      var empty = $('[data-config-empty]', form); if(empty) empty.hidden = count() > 0;
    }

    function syncFulfilment(){
      var f = radioVal('fulfilment'), day = radioVal('day');
      form.setAttribute('data-ful', f || '');
      var friOk = STATE.fri18 && f !== 'delivery' && (count() === 0 || onlySmallItems());
      if(friWrap){
        friWrap.hidden = !STATE.fri18;
        if(friInput){
          friInput.disabled = !friOk;
          if(!friOk && friInput.checked){ friInput.checked = false; day = ''; if(friMsg) friMsg.hidden = false; }
        }
      }
      if(friMsg && friOk) friMsg.hidden = true;
      if(friHint) friHint.hidden = !STATE.fri18;
      if(collectBox){ var c = f === 'collect'; collectBox.hidden = !c; collectBox.disabled = !c; }
      if(deliveryBox){ var d = f === 'delivery'; deliveryBox.hidden = !d; deliveryBox.disabled = !d; }
      if(slotSelect){
        var key = dayKey(day), want = key ? SLOTS[key] : [], sig = want.join('|'), current = slotSelect.value;
        if(slotSelect.getAttribute('data-sig') !== sig){
          slotSelect.innerHTML = '';
          var ph = document.createElement('option'); ph.value = ''; ph.disabled = true; ph.textContent = key ? 'Choose a time' : 'Choose a day first';
          slotSelect.appendChild(ph);
          want.forEach(function(s){ var o = document.createElement('option'); o.value = s; o.textContent = s; slotSelect.appendChild(o); });
          slotSelect.value = want.indexOf(current) !== -1 ? current : (want.length === 1 ? want[0] : '');
          if(!slotSelect.value) ph.selected = true;
          slotSelect.setAttribute('data-sig', sig);
        }
      }
      var wk = dayKey(day);
      if(windowNote) windowNote.textContent = DELIVERY_WINDOW[wk] || 'Choose a day above to see your delivery window.';
      setHidden('delivery_window', f === 'delivery' && DELIVERY_WINDOW[wk] ? DELIVERY_WINDOW[wk] : '');
    }

    function syncAllergy(){
      if(!allergyBox) return;
      var yes = radioVal('allergies') === 'Yes'; allergyBox.hidden = !yes; allergyBox.disabled = !yes;
    }

    function itemLine(k){
      var p = PRODUCTS[k], n = qty[k], bits = [];
      var fl = radioVal(k + '_flavour'); if(fl) bits.push(fl);
      var fl2 = form.querySelector('select[name="' + k + '_flavour2"]');
      if(fl2 && fl2.value && fl2.value !== 'Same flavour' && fl2.value !== fl) bits[bits.length ? bits.length - 1 : 0] = (fl || '?') + ' / ' + fl2.value;
      var t = radioVal(k + '_topper'), tPrice = 0;
      if(p.cake && t && t !== 'none'){
        tPrice = TOPPER_PRICE[t] || 0;
        // early bird: the "Merry Christmas" topper is free, so it is not added to the total
        if(t === 'merry' && STATE.earlyBird) tPrice = 0;
        if(t === 'merry') bits.push('“Merry Christmas” topper (' + (STATE.earlyBird ? 'FREE early-bird offer, if paid by Fri 11 Dec; otherwise +£5' : '+£5') + ')');
        else { var w = form.querySelector('input[name="' + k + '_topper_text"]'); bits.push('Personalised topper' + (w && w.value.trim() ? ' “' + w.value.trim() + '”' : '')); }
      }
      return { text: n + ' × ' + p.name + (bits.length ? ' – ' + bits.join(' – ') : ''), amount: n * (p.price + tPrice), topper: t };
    }

    function syncRail(){
      var done = {
        1: count() > 0,
        2: count() > 0 && ORDER.every(function(k){ return qty[k] < 1 || !!radioVal(k + '_flavour'); }),
        3: !!radioVal('fulfilment') && !!radioVal('day'),
        4: ['name', 'phone', 'email'].every(function(n){ var f = form.querySelector('[name="' + n + '"]'); return f && f.value.trim(); }) && !!radioVal('allergies'),
        5: false
      };
      $all('[data-rail]').forEach(function(a){ a.classList.toggle('is-done', !!done[a.getAttribute('data-rail')]); });
      return done;
    }

    function update(){
      syncProducts(); syncFulfilment(); syncAllergy();
      var lines = [], subtotal = 0, hasDeposit = false, hasMerry = false;
      ORDER.forEach(function(k){
        if(qty[k] < 1) return;
        var L = itemLine(k); lines.push(L); subtotal += L.amount;
        if(PRODUCTS[k].deposit) hasDeposit = true;
        if(L.topper === 'merry') hasMerry = true;
      });
      var freeBoxes = Math.floor(qty.cup12 / 8);
      var f = radioVal('fulfilment'), zk = radioVal('delivery_zone');
      var zone = f === 'delivery' && zk ? ZONES[zk] : null, fee = zone ? zone.fee : 0, feeUnknown = !!zone && zone.fee === null;
      var total = subtotal + (fee || 0);
      var useDeposit = hasDeposit && !STATE.lastMinute;
      var payNow = useDeposit ? Math.round(total * 50) / 100 : total, balance = total - payNow;

      // summary HTML (sidebar + review step)
      var esc = function(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var html = '<h3>Your order</h3>';
      if(!lines.length){
        html += '<p class="x-empty">Nothing chosen yet. Tap <strong>+</strong> on a cake or cupcake box.</p>';
      } else {
        html += '<ul>';
        lines.forEach(function(L){ html += '<li><span>' + esc(L.text) + '</span><span>' + money(L.amount) + '</span></li>'; });
        if(freeBoxes > 0) html += '<li><span>🎁 Office offer: ' + freeBoxes + ' extra box' + (freeBoxes > 1 ? 'es' : '') + ' of 12</span><span>Free</span></li>';
        if(f === 'delivery') html += '<li><span>Delivery' + (zone ? ' – ' + esc(zone.label) : '') + '</span><span>' + (!zone ? 'choose area' : (feeUnknown ? 'to confirm' : (fee === 0 ? 'Free' : money(fee)))) + '</span></li>';
        else if(f === 'collect') html += '<li><span>Collection from Brampton</span><span>Free</span></li>';
        html += '</ul>';
        html += '<div class="x-total"><span>Estimated total' + (feeUnknown ? ' + delivery' : '') + '</span><span>' + money(total) + '</span></div>';
        html += useDeposit
          ? '<div class="x-paynow">To pay now (50% deposit): ' + money(payNow) + '<br><span class="x-small">Balance by Sun 20 Dec: ' + money(balance) + '</span></div>'
          : '<div class="x-paynow">To pay now (full amount): ' + money(payNow) + (STATE.lastMinute ? '<br><span class="x-small">Last-minute order: subject to availability, paid in full once I confirm.</span>' : '') + '</div>';
        if(hasMerry && STATE.earlyBird) html += '<p class="x-hint x-hint--offer">🎁 Pay by Fri 11 Dec and your “Merry Christmas” topper is free.</p>';
        html += '<p class="x-small" style="margin:0">Final price confirmed on your invoice.</p>';
      }
      $all('[data-summary]').forEach(function(el){ el.innerHTML = html; });

      // mobile bar
      var c = count(), done = syncRail();
      if(barTotal) barTotal.textContent = lines.length ? money(total) : 'Start your order';
      if(barMeta) barMeta.textContent = lines.length ? c + ' item' + (c === 1 ? '' : 's') + (useDeposit ? ' · pay ' + money(payNow) + ' now' : '') : 'Tap + on a cake to add it';
      if(barBtn){
        var next = !done[1] ? 1 : (!done[2] ? 2 : (!done[3] ? 3 : (!done[4] ? 4 : 5)));
        barBtn.setAttribute('href', '#step-' + next);
        barBtn.textContent = ['', 'Choose a cake', 'Pick flavour', 'Choose a day', 'Your details', 'Review & send'][next];
      }

      // hidden fields for the email
      var summaryText = lines.map(function(L){ return L.text + ' = ' + money(L.amount); });
      if(freeBoxes > 0) summaryText.push('Office offer: +' + freeBoxes + ' free box(es) of 12');
      if(f === 'delivery') summaryText.push('Delivery: ' + (zone ? zone.label + ' (' + (feeUnknown ? 'price to confirm' : (fee === 0 ? 'free' : money(fee))) + ')' : 'area not chosen'));
      setHidden('order_summary', summaryText.length ? summaryText.join('\n') : 'No products selected');
      setHidden('estimated_total', lines.length ? money(total) + (feeUnknown ? ' + delivery to confirm' : '') : '');
      setHidden('pay_now', lines.length ? money(payNow) + (useDeposit ? ' (50% deposit)' : (STATE.lastMinute ? ' (full amount, LAST-MINUTE order, subject to availability)' : ' (full amount)')) : '');
      setHidden('balance_due', lines.length && useDeposit ? money(balance) + ' by Sun 20 Dec' : '');
      setHidden('early_bird', lines.length && hasMerry ? (STATE.earlyBird ? 'Eligible if paid by Fri 11 Dec' : 'Not eligible (ordered after 11 Dec)') : '');
      if(c > 0 && errorBox) errorBox.classList.remove('is-visible');
    }

    // steppers on product cards
    form.addEventListener('click', function(ev){
      var btn = ev.target.closest && ev.target.closest('[data-step]');
      if(!btn) return;
      var box = btn.closest('[data-qty]'); if(!box) return;
      var k = box.getAttribute('data-qty'), before = qty[k];
      qty[k] = Math.max(0, Math.min(MAX_QTY, qty[k] + Number(btn.getAttribute('data-step'))));
      update();
      // first time a product is added: gently show step 2 on small screens? keep the user in place, just pulse the bar.
      if(before === 0 && qty[k] === 1 && bar){ bar.classList.remove('xb-pulse'); void bar.offsetWidth; bar.classList.add('xb-pulse'); }
    });
    form.addEventListener('change', update);
    form.addEventListener('input', function(ev){
      var t = ev.target;
      if(t && t.matches && t.matches('[data-count]')){
        var cnt = form.querySelector('[data-counter-for="' + t.name + '"]'); if(cnt) cnt.textContent = t.value.length + ' / ' + t.maxLength;
      }
      if(t && (t.name === 'postcode' || t.name === 'phone')) t.setCustomValidity('');
      update();
    });
    if(pc) pc.addEventListener('blur', function(){ pc.value = pc.value.toUpperCase().replace(/\s+/g, ' ').trim(); });

    // smooth scroll for step links (account for the fixed header + rail)
    document.addEventListener('click', function(ev){
      var a = ev.target.closest && ev.target.closest('a[href^="#step-"]');
      if(!a) return;
      var target = document.getElementById(a.getAttribute('href').slice(1)); if(!target) return;
      ev.preventDefault();
      var y = target.getBoundingClientRect().top + window.pageYOffset - 120;
      window.scrollTo({ top: y, behavior: 'smooth' });
    });

    // mobile bar visible once the hero is scrolled past
    var hero = document.getElementById('top');
    if(bar && hero && 'IntersectionObserver' in window){
      new IntersectionObserver(function(entries){
        entries.forEach(function(en){ bar.classList.toggle('is-visible', !en.isIntersecting); document.body.classList.toggle('xb-has-bar', !en.isIntersecting); });
      }, { threshold: 0 }).observe(hero);
    }

    // ?product=tree preselect (links from Instagram/ads)
    try {
      var pre = new URLSearchParams(window.location.search).get('product');
      var alias = { cupcakes6: 'cup6', cupcakes12: 'cup12' };
      pre = alias[pre] || pre;
      if(pre && PRODUCTS[pre]) qty[pre] = 1;
    } catch(e){}

    form.addEventListener('submit', function(ev){
      update();
      var problem = '';
      if(count() < 1) problem = 'Please choose at least one cake or cupcake box in step 1.';
      if(!problem && radioVal('day') === 'Fri 18 December' && !onlySmallItems()) problem = 'Fri 18 Dec is for bento and cupcakes only, so please choose 23 or 24 December.';
      var phone = form.querySelector('input[name="phone"]');
      if(!problem && phone){
        var digits = phone.value.replace(/[\s()-]/g, '');
        if(!/^(07\d{9}|\+447\d{9}|447\d{9})$/.test(digits)){
          phone.setCustomValidity('Please enter a UK mobile number so I can confirm your slot'); phone.reportValidity(); ev.preventDefault(); return;
        }
      }
      if(!problem && pc && !pc.disabled && radioVal('fulfilment') === 'delivery' && !/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(pc.value.trim())){
        pc.setCustomValidity('Please check your postcode, e.g. PE28 4SU'); pc.reportValidity(); ev.preventDefault(); return;
      }
      if(problem){
        ev.preventDefault();
        if(errorBox){ errorBox.textContent = problem; errorBox.classList.add('is-visible'); try { errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(e2){} }
        return;
      }
      setHidden('submitted_at', new Date().toISOString());
    });

    update();
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
