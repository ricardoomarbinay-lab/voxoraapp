/* Voxora · Crystal landing page — interactions */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ----------------------------------------------------------
     Small helpers
     ---------------------------------------------------------- */
  let toastTimer = 0;
  const toastEl = $("#toast");
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      area.remove();
      return ok;
    }
  }

  function trackPointer(element) {
    element.addEventListener("pointermove", (event) => {
      const rect = element.getBoundingClientRect();
      element.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      element.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  }

  /* ----------------------------------------------------------
     Navigation, scroll progress, cursor glow
     ---------------------------------------------------------- */
  const nav = $("#nav");
  const progress = $(".scroll-progress span");
  const glow = $(".cursor-glow");

  function onScroll() {
    const y = window.scrollY;
    nav?.classList.toggle("scrolled", y > 24);
    if (progress) {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = height > 0 ? Math.min(1, y / height) : 0;
      progress.style.transform = `scaleX(${ratio})`;
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (finePointer.matches && glow) {
    document.body.classList.add("has-pointer");
    let gx = window.innerWidth / 2;
    let gy = window.innerHeight / 2;
    let cx = gx;
    let cy = gy;
    let raf = 0;
    const drawGlow = () => {
      cx += (gx - cx) * 0.12;
      cy += (gy - cy) * 0.12;
      glow.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
      if (Math.abs(gx - cx) > 0.15 || Math.abs(gy - cy) > 0.15) {
        raf = requestAnimationFrame(drawGlow);
      } else {
        raf = 0;
      }
    };
    window.addEventListener("pointermove", (event) => {
      gx = event.clientX;
      gy = event.clientY;
      if (!raf) raf = requestAnimationFrame(drawGlow);
    }, { passive: true });
    document.addEventListener("pointerleave", () => glow.style.opacity = "0");
    document.addEventListener("pointerenter", () => glow.style.opacity = "1");
  }

  $$(".spotlight").forEach(trackPointer);

  /* Mobile menu */
  const menuToggle = $(".menu-toggle");
  const mobileMenu = $("#mobile-menu");
  function closeMenu() {
    if (!menuToggle || !mobileMenu) return;
    mobileMenu.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Abrir menú");
    menuToggle.querySelector("use")?.setAttribute("href", "#i-menu");
    document.body.classList.remove("nav-open");
  }
  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") === "true";
      if (open) {
        closeMenu();
        return;
      }
      mobileMenu.hidden = false;
      menuToggle.setAttribute("aria-expanded", "true");
      menuToggle.setAttribute("aria-label", "Cerrar menú");
      menuToggle.querySelector("use")?.setAttribute("href", "#i-close");
      document.body.classList.add("nav-open");
    });
    $$("a", mobileMenu).forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    document.addEventListener("pointerdown", (event) => {
      if (mobileMenu.hidden) return;
      if (menuToggle.contains(event.target) || mobileMenu.contains(event.target)) return;
      closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 900) closeMenu();
    }, { passive: true });
  }

  /* ----------------------------------------------------------
     Tilt the app preview (desktop only)
     ---------------------------------------------------------- */
  const frame = $("[data-tilt]");
  if (frame && finePointer.matches && !reduceMotion.matches) {
    const stage = frame.closest(".hero-visual") || frame;
    stage.addEventListener("pointermove", (event) => {
      const rect = frame.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      frame.style.setProperty("--ry", `${nx * 6.5}deg`);
      frame.style.setProperty("--rx", `${-ny * 5}deg`);
    });
    stage.addEventListener("pointerleave", () => {
      frame.style.setProperty("--ry", "0deg");
      frame.style.setProperty("--rx", "0deg");
    });
  }

  /* ----------------------------------------------------------
     Reveal on scroll
     ---------------------------------------------------------- */
  const revealItems = $$("[data-reveal]");
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -50px" });
    revealItems.forEach((item) => observer.observe(item));
  }

  /* ----------------------------------------------------------
     Hero crystal canvas
     ---------------------------------------------------------- */
  const canvas = $("#crystal-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const palette = ["#9beaff", "#4baaff", "#c5f5ff", "#6ff0d2", "#9bb0ff"];
    let shards = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;
    let raf = 0;
    let last = 0;
    let running = true;

    function makeShard(random = true) {
      const count = 5 + Math.floor(Math.random() * 3);
      const points = [];
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.24;
        const radius = 0.55 + Math.random() * 0.45;
        points.push([Math.cos(angle) * radius, Math.sin(angle) * radius * 1.5]);
      }
      return {
        x: Math.random(),
        y: random ? Math.random() : Math.random(),
        size: 16 + Math.random() * 74,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.00022,
        speed: 0.000012 + Math.random() * 0.000026,
        drift: 0.4 + Math.random() * 1.2,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.035 + Math.random() * 0.075,
        color: palette[Math.floor(Math.random() * palette.length)],
        points,
      };
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 620 ? 15 : width < 1080 ? 22 : 30;
      shards = Array.from({ length: count }, () => makeShard());
    }

    function draw(now) {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (now - last < 28) return;
      const delta = Math.min(64, now - last || 16);
      last = now;
      mouseX += (targetX - mouseX) * 0.05;
      mouseY += (targetY - mouseY) * 0.05;
      ctx.clearRect(0, 0, width, height);

      const scale = Math.min(width, height) / 900;
      for (const shard of shards) {
        shard.y -= shard.speed * delta * shard.drift;
        shard.rotation += shard.spin * delta;
        if (shard.y < -0.2) shard.y = 1.2;
        const wobble = Math.sin(now * 0.00022 + shard.phase) * 0.012;
        const x = (shard.x + wobble + mouseX * 0.012) * width;
        const y = (shard.y + mouseY * 0.008) * height;
        const size = shard.size * Math.max(0.7, scale);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(shard.rotation);
        ctx.beginPath();
        shard.points.forEach(([px, py], index) => {
          const vx = px * size;
          const vy = py * size;
          if (index === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        });
        ctx.closePath();

        const gradient = ctx.createLinearGradient(-size, -size * 1.4, size, size * 1.4);
        gradient.addColorStop(0, shard.color);
        gradient.addColorStop(1, "rgba(10, 40, 70, 0)");
        ctx.globalAlpha = shard.alpha;
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.globalAlpha = shard.alpha * 2.6;
        ctx.strokeStyle = shard.color;
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.globalAlpha = shard.alpha * 1.4;
        ctx.beginPath();
        ctx.moveTo(shard.points[0][0] * size, shard.points[0][1] * size);
        ctx.lineTo(0, 0);
        ctx.lineTo(shard.points[Math.floor(shard.points.length / 2)][0] * size, shard.points[Math.floor(shard.points.length / 2)][1] * size);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });
    const hero = canvas.closest(".hero");
    hero?.addEventListener("pointermove", (event) => {
      const rect = hero.getBoundingClientRect();
      targetX = (event.clientX - rect.left) / rect.width - 0.5;
      targetY = (event.clientY - rect.top) / rect.height - 0.5;
    }, { passive: true });
    hero?.addEventListener("pointerleave", () => { targetX = 0; targetY = 0; });

    if (reduceMotion.matches) {
      last = performance.now();
      draw(last + 40);
      running = false;
    } else {
      raf = requestAnimationFrame(draw);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!reduceMotion.matches) {
        running = true;
        last = 0;
        raf = requestAnimationFrame(draw);
      }
    });
  }

  /* ----------------------------------------------------------
     Feature captures
     ---------------------------------------------------------- */
  const shots = {
    home: { src: "assets/img/app-home.webp", caption: "Inicio · panorama del motor", alt: "Captura de la página de inicio de Voxora" },
    voices: { src: "assets/img/app-voices.webp", caption: "Voces · 49 presets en siete familias", alt: "Captura del catálogo de voces de Voxora" },
    studio: { src: "assets/img/app-studio.webp", caption: "Estudio · cada parámetro en vivo", alt: "Captura del estudio de voz de Voxora" },
    discord: { src: "assets/img/app-discord.webp", caption: "Discord · ruta de audio guiada", alt: "Captura de la guía de Discord de Voxora" },
  };
  const previewImg = $("#preview-img");
  const previewCaption = $("#preview-caption");
  const previewButtons = $$("[data-shot]");
  let swapToken = 0;
  previewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.shot;
      const shot = shots[key];
      if (!shot || !previewImg) return;
      previewButtons.forEach((item) => item.setAttribute("aria-selected", String(item === button)));
      previewCaption.textContent = shot.caption;
      const token = ++swapToken;
      previewImg.classList.add("is-swapping");
      window.setTimeout(() => {
        if (token !== swapToken) return;
        previewImg.src = shot.src;
        previewImg.alt = shot.alt;
        const done = () => previewImg.classList.remove("is-swapping");
        if (previewImg.complete) done();
        else previewImg.addEventListener("load", done, { once: true });
      }, 150);
    });
  });

  /* ----------------------------------------------------------
     Voice catalogue
     ---------------------------------------------------------- */
  const voices = [
    ["Natural", "Tu voz, tal cual. Sin filtros.", "Personajes", "ESENCIAL"],
    ["Locutor", "Grave, cálido y cinematográfico.", "Personajes", "PRO"],
    ["Diva", "Brillo de estrella con reverb sutil.", "Personajes", ""],
    ["Niño", "Agudo, travieso y lleno de energía.", "Personajes", ""],
    ["Abuelo", "Voz cansada con un deje entrañable.", "Personajes", ""],
    ["Villano", "Profundo, roto y peligrosamente carismático.", "Personajes", "TOP"],
    ["Héroe", "Firme, limpio y listo para la acción.", "Personajes", ""],
    ["Reina", "Elegancia con un toque celestial.", "Personajes", ""],
    ["Susurro", "Íntimo, cercano y misterioso.", "Personajes", ""],
    ["Demonio", "Desde el abismo, con distorsión infernal.", "Criaturas", "TOP"],
    ["Gigante", "Cada palabra hace temblar el suelo.", "Criaturas", ""],
    ["Fantasma", "Ecos de otro plano, medio susurro.", "Criaturas", ""],
    ["Alien", "Metálico, extraño y fuera de este mundo.", "Criaturas", ""],
    ["Mutante", "Inestable, rugoso y salvaje.", "Criaturas", ""],
    ["Kraken", "Abisal, lento y monstruosamente profundo.", "Criaturas", ""],
    ["Vampiro", "Seductor, antiguo y un poco siniestro.", "Criaturas", ""],
    ["Yeti", "Gigantesco, helado y lejano.", "Criaturas", ""],
    ["Robot", "Puro metal. Cero emociones humanas.", "Futuristas", "TOP"],
    ["Androide", "Máquina casi humana, casi perfecta.", "Futuristas", ""],
    ["IA", "Inteligencia digital con un brillo sutil.", "Futuristas", "NUEVA"],
    ["Cyborg", "Mitad humano, mitad máquina de guerra.", "Futuristas", ""],
    ["Hacker", "Digital, entrecortado y clandestino.", "Futuristas", ""],
    ["Glitch", "Tu voz ha sufrido un error del sistema.", "Futuristas", "NUEVA"],
    ["Neón", "Modulación futurista color cian.", "Futuristas", ""],
    ["Holograma", "Una señal inestable desde el futuro.", "Futuristas", ""],
    ["Ardilla", "Agudo, rapidísimo y adictivo.", "Clásicos", "CLÁSICA"],
    ["Cámara rápida", "Habla como si se acabara el mundo.", "Clásicos", ""],
    ["Cámara lenta", "Cada sílaba se vuelve eterna.", "Clásicos", ""],
    ["Megáfono", "La calle entera va a escucharte.", "Clásicos", ""],
    ["Teléfono", "Aló. Del otro lado de la línea.", "Clásicos", ""],
    ["Radio", "Una emisora olvidada en AM.", "Clásicos", ""],
    ["Cueva", "Tu voz rebota en las paredes.", "Clásicos", ""],
    ["Estadio", "Directo desde un estadio lleno.", "Clásicos", ""],
    ["Bajo el agua", "Burbujas, presión y mucha profundidad.", "Clásicos", ""],
    ["Astronauta", "Tu voz flotando en el vacío.", "Ambiente", ""],
    ["Ensueño", "Suave, flotante y medio dormido.", "Ambiente", ""],
    ["Nostalgia", "Como una cinta encontrada en el desván.", "Ambiente", ""],
    ["Templo", "Reverbera como una catedral.", "Ambiente", ""],
    ["ASMR", "Envolvente, suave y muy cercano.", "Ambiente", ""],
    ["Lo-fi", "Textura cálida con polvo digital.", "Ambiente", ""],
    ["Eco eterno", "El eco no se va nunca.", "Ambiente", "NUEVA"],
    ["Borracho", "La noche fue larga. Mucho.", "Divertidos", ""],
    ["Dormido", "Arrastrando las palabras hasta el sofá.", "Divertidos", ""],
    ["Payaso", "Alegre, algo ridículo y contagioso.", "Divertidos", ""],
    ["Sirena", "Encantador, acuático y misterioso.", "Divertidos", ""],
    ["Vibración", "Tu voz empieza a temblar sin control.", "Divertidos", "NUEVA"],
    ["Mosquito", "Pequeño, agudo y molestamente real.", "Divertidos", ""],
    ["Bebé", "Ternura instantánea a máxima frecuencia.", "Divertidos", ""],
    ["Pato", "Cuac. Ya no hay vuelta atrás.", "Divertidos", ""],
  ].map(([name, tagline, category, badge]) => ({ name, tagline, category, badge }));

  const tones = {
    Personajes: ["#d9f3ff", "#2f7edb"],
    Criaturas: ["#a8f3e8", "#1e78a8"],
    Futuristas: ["#9fe4ff", "#1f6bff"],
    Clásicos: ["#d6e5ff", "#3c5f9e"],
    Ambiente: ["#c4d4ff", "#4055b8"],
    Divertidos: ["#b8f4ff", "#247fc4"],
  };
  const initialOrder = ["Natural", "Villano", "Demonio", "Robot", "Ardilla", "Pato", "Fantasma", "Locutor", "Glitch", "Sirena", "Astronauta", "Bebé"];
  const voiceGrid = $("#voice-grid");
  const moreButton = $("#show-all-voices");
  const filterButtons = $$("[data-filter]");
  const INITIAL_COUNT = 12;
  let activeFilter = "Todas";
  let expanded = false;

  function gemMarkup() {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-gem"/></svg>';
  }

  function orderedVoices() {
    if (activeFilter !== "Todas") return voices.filter((voice) => voice.category === activeFilter);
    const rank = (voice) => {
      const index = initialOrder.indexOf(voice.name);
      return index === -1 ? 100 + voices.indexOf(voice) : index;
    };
    return [...voices].sort((a, b) => rank(a) - rank(b));
  }

  function renderVoices() {
    if (!voiceGrid) return;
    const list = orderedVoices();
    voiceGrid.innerHTML = list.map((voice) => {
      const [a, b] = tones[voice.category] || tones.Personajes;
      const badge = voice.badge ? `<span class="voice-badge">${voice.badge}</span>` : "";
      return `<article class="voice-card" data-cat="${voice.category}" style="--a:${a};--b:${b}">
        <div class="voice-top"><span class="voice-cat">${voice.category}</span>${badge}</div>
        <h3>${voice.name}</h3>
        <p>${voice.tagline}</p>
        <div class="voice-card-bottom">${gemMarkup()}<span>Incluida en Voxora</span></div>
      </article>`;
    }).join("");

    const cards = $$(".voice-card", voiceGrid);
    const limit = activeFilter === "Todas" && !expanded ? INITIAL_COUNT : cards.length;
    cards.forEach((card, index) => card.classList.toggle("is-hidden", index >= limit));

    if (moreButton) {
      moreButton.hidden = activeFilter !== "Todas";
      moreButton.classList.toggle("is-open", expanded);
      moreButton.innerHTML = expanded
        ? 'Ver menos <svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>'
        : 'Ver las 49 voces <svg class="icon" aria-hidden="true"><use href="#i-arrow-down"/></svg>';
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "Todas";
      expanded = false;
      filterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
      renderVoices();
    });
  });
  moreButton?.addEventListener("click", () => {
    expanded = !expanded;
    renderVoices();
    if (!expanded) {
      $("#voces")?.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    }
  });
  renderVoices();

  /* ----------------------------------------------------------
     FAQ accordion
     ---------------------------------------------------------- */
  $$(".faq-q").forEach((button) => {
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") === "true";
      $$(".faq-q").forEach((other) => other.setAttribute("aria-expanded", "false"));
      button.setAttribute("aria-expanded", String(!open));
    });
  });

  /* ----------------------------------------------------------
     Copy checksum
     ---------------------------------------------------------- */
  $$("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const target = $(button.dataset.copy);
      if (!target) return;
      const text = target.textContent.trim();
      if (!text || text === "—") {
        toast("Hash no disponible");
        return;
      }
      const ok = await copyText(text);
      toast(ok ? "SHA-256 copiado al portapapeles" : "No se pudo copiar el hash");
    });
  });

  /* ----------------------------------------------------------
     Tiny niceties
     ---------------------------------------------------------- */
  // Mark the page as JS-capable for progressive styling hooks.
  document.documentElement.classList.add("js");

  // Open the first FAQ on wide screens? Keep all closed for a clean scan.
})();
