// DigiStart.sk – menu, hlavička, kontaktný formulár, galéria

(function(){
  // Menu na mobile
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('mainNav');
  if(toggle && nav){
    toggle.addEventListener('click', function(){
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', function(){
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Tieň hlavičky po posunutí
  var header = document.querySelector('.site-header');
  if(header){
    var onScroll = function(){ header.classList.toggle('scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, {passive:true});
    onScroll();
  }

  // Kontaktný formulár (Web3Forms)
  var form = document.getElementById('contactForm');
  if(form){
    var status = document.getElementById('cf-status');
    var submit = document.getElementById('cf-submit');
    var show = function(kind, text){
      status.className = 'form-status show ' + kind;
      status.textContent = text;
    };
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      if(!form.reportValidity()) return;
      var email = form.elements.email.value.trim();
      var phone = form.elements.phone.value.trim();
      if(!email && !phone){
        show('error', 'Prosím, vyplňte e-mail alebo telefón, aby sme vám mohli odpovedať.');
        form.elements.email.focus();
        return;
      }
      show('sending', 'Odosielam správu…');
      submit.disabled = true;
      try{
        var res = await fetch('https://api.web3forms.com/submit', {
          method:'POST', headers:{'Accept':'application/json'}, body:new FormData(form)
        });
        var result = await res.json();
        if(result.success){
          show('success', 'Ďakujeme, správa bola odoslaná. Ozveme sa vám čo najskôr.');
          form.reset();
        } else {
          show('error', 'Správu sa nepodarilo odoslať. Skúste to znova alebo nám zavolajte na 0951 516 615.');
        }
      } catch(err){
        show('error', 'Správu sa nepodarilo odoslať. Skontrolujte pripojenie alebo nám zavolajte na 0951 516 615.');
      } finally {
        submit.disabled = false;
      }
    });
  }

  // Galéria s väčším náhľadom
  var gallery = document.querySelector('.gallery');
  var lb = document.getElementById('lightbox');
  if(gallery && lb){
    var items = Array.prototype.slice.call(gallery.querySelectorAll('button'));
    var img = lb.querySelector('img');
    var count = lb.querySelector('.lb-count');
    var current = 0, lastFocus = null;
    var openAt = function(i){
      current = (i + items.length) % items.length;
      var src = items[current].querySelector('img');
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      count.textContent = (current + 1) + ' / ' + items.length;
    };
    items.forEach(function(btn, i){
      btn.addEventListener('click', function(){
        lastFocus = btn;
        openAt(i);
        lb.classList.add('open');
        lb.querySelector('.lb-close').focus();
      });
    });
    var close = function(){
      lb.classList.remove('open');
      if(lastFocus) lastFocus.focus();
    };
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', function(){ openAt(current - 1); });
    lb.querySelector('.lb-next').addEventListener('click', function(){ openAt(current + 1); });
    lb.addEventListener('click', function(e){ if(e.target === lb) close(); });
    document.addEventListener('keydown', function(e){
      if(!lb.classList.contains('open')) return;
      if(e.key === 'Escape') close();
      if(e.key === 'ArrowLeft') openAt(current - 1);
      if(e.key === 'ArrowRight') openAt(current + 1);
    });
  }
})();

// Hodnotenia účastníkov – po troch, samy sa striedajú, dajú sa prepínať aj ručne
(function(){
  var box = document.querySelector('[data-quotes]');
  if(!box) return;
  var grid = box.querySelector('.pads-grid');
  var pads = Array.prototype.slice.call(box.querySelectorAll('.pad'));
  var count = box.querySelector('.q-count');
  var pauseBtn = box.querySelector('.q-pause');
  var per = 3, pages = Math.ceil(pads.length / per), page = 0, colors = ['pad-y','pad-b','pad-g'];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timer = null, stopped = false, busy = false, DELAY = 10000, FADE = 600;
  try{ if(/[?&]upravit/.test(location.search) || sessionStorage.getItem('ds-edit') === '1') stopped = true; }catch(e){}
  var render = function(){
    pads.forEach(function(p){ p.hidden = true; p.classList.remove('pad-y','pad-b','pad-g'); });
    for(var k = 0; k < per; k++){
      var p = pads[(page * per + k) % pads.length];
      p.hidden = false; p.classList.add(colors[k]); grid.appendChild(p);
    }
    count.textContent = (page + 1) + ' / ' + pages;
  };
  var go = function(n){
    if(busy) return;
    var target = (n + pages) % pages;
    if(reduce){ page = target; render(); return; }
    busy = true;
    grid.classList.add('fading');
    setTimeout(function(){
      page = target; render();
      grid.classList.remove('fading');
      busy = false;
    }, FADE);
  };
  var start = function(){ if(!reduce && !stopped && !timer) timer = setInterval(function(){ go(page + 1); }, DELAY); };
  var stop = function(){ clearInterval(timer); timer = null; };
  var restart = function(){ stop(); start(); };
  box.querySelector('.q-next').addEventListener('click', function(){ go(page + 1); restart(); });
  box.querySelector('.q-prev').addEventListener('click', function(){ go(page - 1); restart(); });
  pauseBtn.addEventListener('click', function(){
    stopped = !stopped;
    pauseBtn.textContent = stopped ? 'Spustiť' : 'Zastaviť';
    stopped ? stop() : start();
  });
  grid.addEventListener('mouseenter', stop);
  grid.addEventListener('mouseleave', start);
  box.addEventListener('focusin', stop);
  box.addEventListener('focusout', function(e){ if(!box.contains(e.relatedTarget)) start(); });
  document.addEventListener('visibilitychange', function(){ document.hidden ? stop() : start(); });
  render();
  start();
})();

// Režim úprav textov (stránka.html?upravit) – editor sa načíta len vtedy
(function(){
  try{
    if(/[?&]upravit(=|&|$)/.test(location.search)) sessionStorage.setItem('ds-edit', '1');
    if(sessionStorage.getItem('ds-edit') !== '1') return;
  }catch(e){ return; }
  var s = document.createElement('script');
  s.type = 'module';
  s.src = 'assets/js/editor.js?v=' + Date.now();
  document.head.appendChild(s);
})();
