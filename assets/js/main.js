/* RAV3N — Studio — shared behaviour */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- mobile nav toggle ---- */
  var nav = document.querySelector(".nav");
  var navToggle = document.querySelector(".navtoggle");
  if (nav && navToggle) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("menu-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("menu-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---- Lenis smooth scroll + GSAP ScrollTrigger ----
     Both libs are optional (loaded via CDN in index.html) — everything
     degrades to plain browser scrolling + a CSS-only reveal if either
     fails to load or the visitor has requested reduced motion. */
  var lenis = null;
  var hasGsap = false;
  /* The libs load after this file, so the page never waits on the CDN. */
  var startSmooth = function () {
    if (reduceMotion) return;
    if (typeof window.Lenis === "function") {
      lenis = new window.Lenis({ duration: 1.1, smoothWheel: true });
    }
    hasGsap = !!(window.gsap && window.ScrollTrigger);
    if (hasGsap) {
      gsap.registerPlugin(ScrollTrigger);
      if (lenis) {
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
        gsap.ticker.lagSmoothing(0);
      }
    } else if (lenis) {
      var raf = function (time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startSmooth);
  else startSmooth();

  /* ---- smooth-scroll same-page anchor links (nav, CTAs, footer) ---- */
  var scrollToTarget = function (target) {
    if (lenis) {
      lenis.scrollTo(target, { offset: 0 });
    } else {
      var behavior = reduceMotion ? "auto" : "smooth";
      if (target === 0) window.scrollTo({ top: 0, behavior: behavior });
      else target.scrollIntoView({ behavior: behavior, block: "start" });
    }
  };
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var href = a.getAttribute("href");
    a.addEventListener("click", function (e) {
      e.preventDefault();
      if (href === "#" || href === "") {
        scrollToTarget(0);
      } else {
        var el = document.querySelector(href);
        if (el) scrollToTarget(el);
      }
      history.pushState(null, "", href || "#");
    });
  });

  /* ---- scroll reveal: each [data-reveal] block fades/rises in once,
     the first time it scrolls into view. ---- */
  var revealEls = document.querySelectorAll("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      // the tall top margin also reveals anything a fast scroll jumped past
      { threshold: 0, rootMargin: "100000px 0px -8% 0px" }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---- count-up numbers ---- */
  // Any element with data-count="489" counts up to that integer.
  // The element's existing text supplies the prefix/suffix (+, %, etc.)
  // by locating the digits inside it and animating just that run of digits.
  var counters = document.querySelectorAll("[data-count]");
  if (counters.length) {
    var animateCount = function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      if (isNaN(target)) return;
      var text = el.textContent;
      var match = text.match(/\d+/);
      if (!match) return;
      var start = 0;
      var duration = 900;
      var startTime = null;
      function tick(now) {
        if (startTime === null) startTime = now;
        var p = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        var val = Math.round(start + (target - start) * eased);
        el.textContent = text.replace(match[0], String(val));
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = text;
      }
      requestAnimationFrame(tick);
    };
    if (reduceMotion || !("IntersectionObserver" in window)) {
      // leave numbers as authored
    } else {
      var cio = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              animateCount(entry.target);
              cio.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.6 }
      );
      counters.forEach(function (el) { cio.observe(el); });
    }
  }

  /* ---- scrollspy: highlight the nav link for the section in view ---- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-links a[data-nav]"));
  var navSections = navLinks
    .map(function (a) {
      return { link: a, section: document.getElementById(a.getAttribute("data-nav")) };
    })
    .filter(function (o) { return o.section; })
    // walk sections top to bottom, whatever the nav order
    .sort(function (a, b) { return a.section.offsetTop - b.section.offsetTop; });
  if (navSections.length) {
    var updateActiveNav = function () {
      var pos = window.scrollY + 140;
      var current = null; // nothing is highlighted while the hero is in view
      navSections.forEach(function (o) {
        if (o.section.offsetTop <= pos) current = o;
      });
      navSections.forEach(function (o) { o.link.removeAttribute("aria-current"); });
      if (current) current.link.setAttribute("aria-current", "page");
    };
    window.addEventListener("scroll", updateActiveNav, { passive: true });
    if (lenis) lenis.on("scroll", updateActiveNav);
    updateActiveNav();
  }

  /* ---- back to top ---- */
  var toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.setAttribute("aria-label", "Back to top");
  toTop.textContent = "↑";
  document.body.appendChild(toTop);
  var toggleToTop = function () {
    toTop.classList.toggle("show", window.scrollY > 480);
  };
  window.addEventListener("scroll", toggleToTop, { passive: true });
  if (lenis) lenis.on("scroll", toggleToTop);
  toggleToTop();
  toTop.addEventListener("click", function () {
    scrollToTarget(0);
  });

  /* ---- case-study lightbox: click, or hover for 5s, opens the before/after
     pair large enough to actually read — same trigger pattern as the
     multi-shot cards below. */
  (function () {
    var pair = document.querySelector(".baf-pair");
    if (!pair) return;
    var shots = pair.querySelectorAll(".baf-shot");
    if (!shots.length) return;

    var lightbox = document.createElement("div");
    lightbox.className = "lightbox";
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "lb-close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "×";
    lightbox.appendChild(closeBtn);
    shots.forEach(function (shot) {
      var img = shot.querySelector("img");
      var label = shot.querySelector(".baf");
      if (!img) return;
      var wrap = document.createElement("div");
      wrap.className = "lb-shot";
      var clone = document.createElement("img");
      clone.src = img.currentSrc || img.src;
      clone.alt = img.alt;
      wrap.appendChild(clone);
      if (label) {
        var lbl = document.createElement("span");
        lbl.className = "baf";
        lbl.textContent = label.textContent;
        wrap.appendChild(lbl);
      }
      lightbox.appendChild(wrap);
    });
    document.body.appendChild(lightbox);

    var openLb = function () { lightbox.classList.add("show"); };
    var closeLb = function () { lightbox.classList.remove("show"); };
    closeBtn.addEventListener("click", closeLb);
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLb();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLb();
    });

    var timer = null;
    pair.addEventListener("click", openLb);
    pair.addEventListener("mouseenter", function () {
      if (reduceMotion) return;
      timer = setTimeout(openLb, 5000);
    });
    pair.addEventListener("mouseleave", function () {
      clearTimeout(timer);
    });
  })();

  /* ---- voiceover sample: play/pause toggle over the cover image ---- */
  document.querySelectorAll(".audio-play").forEach(function (btn) {
    var audio = new Audio(btn.getAttribute("data-src"));
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (audio.paused) {
        audio.play();
        btn.classList.add("playing");
      } else {
        audio.pause();
        btn.classList.remove("playing");
      }
    });
    audio.addEventListener("ended", function () {
      btn.classList.remove("playing");
    });
  });

  /* ---- multi-shot cards: hover cycles through extra shots of the same
     work, in the same frame, morphing the frame's height to match each
     shot's own aspect ratio as it goes. Marked up as
     data-rotate='["a.jpg","b.jpg",...]' on the .art element, which already
     has its first image as the visible one. */
  document.querySelectorAll(".art[data-rotate]").forEach(function (art) {
    var sources;
    try { sources = JSON.parse(art.getAttribute("data-rotate")); } catch (e) { return; }
    if (!sources || sources.length < 2) return;
    var img = art.querySelector("img");
    if (!img) return;

    var badge = document.createElement("span");
    badge.className = "mtag";
    art.appendChild(badge);
    var setBadge = function (i) {
      badge.textContent = (i + 1) + " / " + sources.length;
    };
    setBadge(0);

    var index = 0;
    var timer = null;
    var busy = false;

    var goTo = function (i) {
      if (busy || reduceMotion) return;
      busy = true;
      var startH = art.getBoundingClientRect().height;
      var pre = new Image();
      pre.onload = function () {
        var w = art.getBoundingClientRect().width;
        var endH = w * (pre.naturalHeight / pre.naturalWidth);
        img.src = sources[i];
        setBadge(i);
        if (hasGsap) {
          gsap.set(art, { height: startH });
          gsap.fromTo(img, { opacity: 0.3 }, { opacity: 1, duration: 0.35, ease: "power1.out" });
          gsap.to(art, {
            height: endH,
            duration: 0.5,
            ease: "power2.inOut",
            onComplete: function () {
              gsap.set(art, { clearProps: "height" });
              busy = false;
            },
          });
        } else {
          art.style.height = endH + "px";
          setTimeout(function () { art.style.height = ""; busy = false; }, 450);
        }
      };
      pre.onerror = function () { busy = false; };
      pre.src = sources[i];
    };

    var advance = function () {
      index = (index + 1) % sources.length;
      goTo(index);
    };
    var startCycle = function () {
      clearInterval(timer);
      timer = setInterval(advance, 5000);
    };

    art.addEventListener("mouseenter", function () {
      if (reduceMotion) return;
      startCycle();
    });
    art.addEventListener("mouseleave", function () {
      clearInterval(timer);
      if (index !== 0) {
        index = 0;
        goTo(0);
      }
    });
    art.addEventListener("click", function (e) {
      if (reduceMotion) return;
      e.preventDefault();
      advance();
      startCycle();
    });
  });

  /* ---- footer year ---- */
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();
})();

/* work filter pills: "All" shows the project tiles; any other filter swaps them
   for that filter's pieces, grouped by project. Piece videos load on first show. */
(function () {
  var pills = document.querySelectorAll(".filters button");
  var grid = document.querySelector(".proj-grid");
  var sets = document.querySelectorAll(".pieces[data-set]");
  if (!pills.length || !grid) return;
  pills.forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.getAttribute("data-filter");
      pills.forEach(function (p) { p.classList.toggle("is-on", p === b); });
      grid.hidden = f !== "all";
      sets.forEach(function (set) {
        var show = set.getAttribute("data-set") === f;
        set.hidden = !show;
        set.querySelectorAll("video").forEach(function (v) {
          if (show) {
            if (!v.getAttribute("src")) v.src = v.getAttribute("data-src");
            v.play().catch(function () {});
          } else {
            v.pause();
            v.muted = true;
            v.parentNode.classList.remove("is-sound");
          }
        });
      });
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  });
})();

/* sound toggle: the speaker button on a [data-sound] tile unmutes/mutes its video
   (only one plays sound at a time); clicks elsewhere on the tile follow its link
   or open the zoom */
(function () {
  var tiles = document.querySelectorAll("[data-sound]");
  tiles.forEach(function (tile) {
    var v = tile.querySelector("video");
    var btn = tile.querySelector(".snd");
    var toggle = function (e) {
      e.preventDefault();
      e.stopPropagation();
      var on = v.muted;
      tiles.forEach(function (t) { t.querySelector("video").muted = true; t.classList.remove("is-sound"); });
      v.muted = !on;
      tile.classList.toggle("is-sound", on);
      if (on) v.play();
    };
    btn.addEventListener("click", toggle);
    btn.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") toggle(e); });
  });
})();

/* click-to-enlarge: any img or video [data-zoom] opens full-size on the dark
   overlay; click, × or Escape closes it */
(function () {
  var items = document.querySelectorAll("img[data-zoom], video[data-zoom]");
  if (!items.length) return;
  var lb = document.createElement("div");
  lb.className = "lightbox lb-zoom";
  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "lb-close";
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.textContent = "×";
  var big = document.createElement("img");
  var bigVid = document.createElement("video");
  bigVid.muted = true;
  bigVid.loop = true;
  bigVid.playsInline = true;
  lb.appendChild(closeBtn);
  lb.appendChild(big);
  lb.appendChild(bigVid);
  document.body.appendChild(lb);
  var heard = null;
  var close = function () {
    lb.classList.remove("show");
    bigVid.pause();
    if (heard) { heard.muted = false; heard = null; }
  };
  lb.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  items.forEach(function (el) {
    el.addEventListener("click", function () {
      var isVid = el.tagName === "VIDEO";
      big.hidden = isVid;
      lb.classList.toggle("lb-wide", !isVid && el.naturalWidth > el.naturalHeight * 1.2);
      bigVid.hidden = !isVid;
      if (isVid) {
        bigVid.src = el.currentSrc || el.src;
        bigVid.setAttribute("aria-label", el.getAttribute("aria-label") || "");
        bigVid.currentTime = el.currentTime;
        bigVid.muted = el.muted;
        if (!el.muted) { heard = el; el.muted = true; }
        bigVid.play();
      } else {
        big.src = el.currentSrc || el.src;
        // on phones a landscape screenshot opens larger than the screen, to swipe across
        lb.scrollLeft = 0;
        big.alt = el.alt;
      }
      lb.classList.add("show");
    });
  });
})();

/* service links: jump to the work section with the matching filter switched on */
(function () {
  document.querySelectorAll("[data-goto-filter]").forEach(function (a) {
    a.addEventListener("click", function () {
      var pill = document.querySelector('.filters button[data-filter="' + a.getAttribute("data-goto-filter") + '"]');
      if (pill) pill.click();
    });
  });
})();

/* services: the currency toggle shows each price's NGN or USD value (both are in the HTML) */
(function () {
  var buttons = document.querySelectorAll("[data-currency]");
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      var cur = b.getAttribute("data-currency");
      buttons.forEach(function (x) {
        x.classList.toggle("is-on", x === b);
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
      document.querySelectorAll("[data-cur]").forEach(function (el) {
        el.hidden = el.getAttribute("data-cur") !== cur;
      });
    });
  });
})();
