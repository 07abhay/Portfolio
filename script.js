(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Footer year ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Mobile menu ---------- */
  var menuToggle = document.getElementById('menuToggle');
  var mobileNav = document.getElementById('mobileNav');
  function setMenu(open) {
    if (!menuToggle || !mobileNav) return;
    mobileNav.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', function () { setMenu(mobileNav.hidden); });
    mobileNav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- Copy email ---------- */
  var copyBtn = document.getElementById('copyEmail');
  var emailText = document.getElementById('emailText');
  if (copyBtn && emailText) {
    copyBtn.addEventListener('click', function () {
      var text = emailText.textContent.trim();
      function done(label) {
        copyBtn.textContent = label;
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1800);
      }
      function selectText() {
        var range = document.createRange();
        range.selectNodeContents(emailText);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        done('Press Ctrl+C');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done('Copied'); }, selectText);
      } else {
        selectText();
      }
    });
  }

  /* ---------- 3D scroll reveal ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Active nav link ---------- */
  var links = document.querySelectorAll('.nav-link[href^="#"]');
  var linkMap = {};
  links.forEach(function (a) { linkMap[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = linkMap[entry.target.id];
        if (link && entry.isIntersecting) {
          links.forEach(function (a) { a.classList.remove('is-active'); });
          link.classList.add('is-active');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 3D tilt cards (mouse and pen only) ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach(function (card) {
      var max = card.classList.contains('about-card') || card.classList.contains('contact-list') ? 4 : 8;
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        card.style.transform =
          'perspective(900px) rotateX(' + ((0.5 - py) * max * 2).toFixed(2) + 'deg) rotateY(' +
          ((px - 0.5) * max * 2).toFixed(2) + 'deg) translateZ(6px)';
      });
      card.addEventListener('pointerleave', function () {
        card.classList.remove('is-tilting');
        card.style.transform = '';
      });
    });
  }

  /* ---------- Shared pointer and scroll state ---------- */
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var scroll = { cur: 0, target: 0 };
  var heroInner = document.getElementById('heroInner');
  var progress = document.getElementById('progress');

  function readScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    scroll.target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();
  scroll.cur = scroll.target;

  window.addEventListener('pointermove', function (e) {
    mouse.tx = e.clientX / window.innerWidth - 0.5;
    mouse.ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  /* ---------- Three.js scene ---------- */
  var canvas = document.getElementById('scene');
  var scene = null;

  function initScene() {
    if (!window.THREE || !canvas) return null;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      canvas.style.display = 'none';
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    var narrow = window.innerWidth < 768;
    var three = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    three.add(new THREE.AmbientLight(0xffffff, 0.65));
    var sun = new THREE.DirectionalLight(0xffffff, 0.95);
    sun.position.set(5, 8, 6);
    three.add(sun);

    var STEP_Y = 9; /* vertical distance between stations the camera passes */

    /* Animated bar chart: the hero object */
    var N = narrow ? 5 : 7;
    var GAP = 0.62;
    var barGeo = new THREE.BoxGeometry(0.44, 1, 0.44);
    barGeo.translate(0, 0.5, 0);
    var bars = new THREE.Group();
    var barList = [];
    for (var ix = 0; ix < N; ix++) {
      for (var iz = 0; iz < N; iz++) {
        var mat = new THREE.MeshStandardMaterial({ color: 0x3b5bdb, roughness: 0.45, metalness: 0.15, transparent: true });
        var m = new THREE.Mesh(barGeo, mat);
        m.position.set((ix - (N - 1) / 2) * GAP, 0, (iz - (N - 1) / 2) * GAP);
        bars.add(m);
        barList.push({ mesh: m, ix: ix, iz: iz });
      }
    }
    three.add(bars);

    /* Wireframe shapes the camera drifts past while scrolling */
    function wire(geometry) {
      var mat = new THREE.MeshBasicMaterial({ color: 0x8fb0ff, wireframe: true, transparent: true, opacity: 0.5 });
      var mesh = new THREE.Mesh(geometry, mat);
      three.add(mesh);
      return mesh;
    }
    var ico = wire(new THREE.IcosahedronGeometry(2.2, 1));
    var knot = wire(new THREE.TorusKnotGeometry(1.6, 0.45, 120, 14));
    var octa = wire(new THREE.OctahedronGeometry(2.3, 0));
    var shapes = [ico, knot, octa];

    /* Particles */
    function dot() {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var g = c.getContext('2d');
      var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    }
    var COUNT = narrow ? 320 : 760;
    var pos = new Float32Array(COUNT * 3);
    for (var i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = -Math.random() * 34 + 6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22 - 4;
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pMat = new THREE.PointsMaterial({ size: 0.14, map: dot(), transparent: true, opacity: 0.8, depthWrite: false, color: 0x8fb0ff });
    var points = new THREE.Points(pGeo, pMat);
    three.add(points);

    /* Theme colours */
    var palette = {};
    function applyTheme() {
      var dark = root.classList.contains('dark');
      palette.low = new THREE.Color(dark ? 0x2f4fc4 : 0x1b2a4e);
      palette.high = new THREE.Color(dark ? 0xa9c2ff : 0x6f8cf0);
      var wireColor = dark ? 0x8fb0ff : 0x1f3f8f;
      shapes.forEach(function (s) { s.material.color.setHex(wireColor); });
      pMat.color.setHex(wireColor);
      pMat.opacity = dark ? 0.8 : 0.55;
    }
    applyTheme();

    /* Layout depends on viewport width */
    var wireOpacity = 0.5;
    function layout() {
      var w = window.innerWidth, h = window.innerHeight;
      narrow = w < 768;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      var visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      var visW = visH * camera.aspect;

      if (narrow) {
        bars.position.set(0, -visH * 0.3, -2);
        bars.scale.setScalar(0.62);
        wireOpacity = 0.28;
        ico.position.set(-visW * 0.25, -STEP_Y, -2); ico.scale.setScalar(0.7);
        knot.position.set(visW * 0.25, -STEP_Y * 2, -2); knot.scale.setScalar(0.7);
        octa.position.set(-visW * 0.2, -STEP_Y * 3, -2); octa.scale.setScalar(0.7);
        barList.forEach(function (b) { b.mesh.material.opacity = 0.55; });
      } else {
        bars.position.set(visW * 0.24, -0.2, 0);
        bars.scale.setScalar(Math.min(1.15, visW / 20));
        wireOpacity = 0.5;
        ico.position.set(-visW * 0.34, -STEP_Y, -1); ico.scale.setScalar(1);
        knot.position.set(visW * 0.34, -STEP_Y * 2, -1); knot.scale.setScalar(1);
        octa.position.set(-visW * 0.32, -STEP_Y * 3, -1); octa.scale.setScalar(1);
        barList.forEach(function (b) { b.mesh.material.opacity = 0.96; });
      }
      shapes.forEach(function (s) { s.material.opacity = wireOpacity; });
    }
    layout();
    window.addEventListener('resize', function () { layout(); if (reduceMotion) draw(0); });

    function draw(t) {
      /* bars rise and fall like a live chart */
      for (var k = 0; k < barList.length; k++) {
        var b = barList[k];
        var wave = Math.sin(t * 1.1 + b.ix * 0.75) + Math.cos(t * 0.9 + b.iz * 0.8) + Math.sin(t * 0.6 + (b.ix + b.iz) * 0.5);
        var hgt = 0.45 + (wave + 3) * 0.42;
        b.mesh.scale.y = hgt;
        b.mesh.material.color.copy(palette.low).lerp(palette.high, Math.min(1, (hgt - 0.45) / 2.6));
      }
      bars.rotation.x = 0.5 - mouse.y * 0.35;
      bars.rotation.y = -0.65 + t * 0.12 + mouse.x * 0.6;

      ico.rotation.set(t * 0.18, t * 0.24, 0);
      knot.rotation.set(t * 0.2, t * 0.14, t * 0.06);
      octa.rotation.set(t * 0.12, t * 0.26, t * 0.1);
      points.rotation.y = t * 0.015;

      /* scroll moves the camera down through the stations */
      camera.position.y = -scroll.cur * STEP_Y * 3;
      camera.position.x = mouse.x * 0.8;
      camera.rotation.y = -mouse.x * 0.05;
      camera.rotation.x = -mouse.y * 0.04;

      renderer.render(three, camera);
    }

    return { draw: draw, applyTheme: applyTheme };
  }

  scene = initScene();

  /* ---------- Theme toggle ---------- */
  var themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var dark = root.classList.toggle('dark');
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
      if (scene) {
        scene.applyTheme();
        if (reduceMotion) scene.draw(0);
      }
    });
  }

  /* ---------- Animation loop ---------- */
  var start = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;

    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    scroll.cur += (scroll.target - scroll.cur) * 0.07;

    if (progress) progress.style.transform = 'scaleX(' + scroll.cur.toFixed(4) + ')';

    if (heroInner && finePointer) {
      heroInner.style.setProperty('--rx', (-mouse.y * 5).toFixed(2) + 'deg');
      heroInner.style.setProperty('--ry', (mouse.x * 7).toFixed(2) + 'deg');
    }

    if (scene) scene.draw((now - start) / 1000);
  }

  if (reduceMotion) {
    if (scene) scene.draw(0);
    if (progress) progress.style.transform = 'scaleX(0)';
    window.addEventListener('scroll', function () {
      if (progress) progress.style.transform = 'scaleX(' + scroll.target.toFixed(4) + ')';
    }, { passive: true });
  } else {
    requestAnimationFrame(frame);
  }
})();
