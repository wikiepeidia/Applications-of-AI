// Motion vocabulary shared by every scene. Each helper adds tweens to a scene's paused timeline at
// absolute scene times, so every frame is a pure function of time (seek-safe).
window.Deck = (() => {
  const W = 1920, H = 1080;
  const $ = (root, sel) => (typeof sel === "string" ? [...root.querySelectorAll(sel)] : [].concat(sel));

  // Wrap each word of an element's text in <span class="word"> (keeps <br> and inline tags).
  function split(el) {
    if (el.dataset.split) return [...el.querySelectorAll(".word")];
    const walk = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.append(part);
            else { const s = document.createElement("span"); s.className = "word"; s.textContent = part; frag.append(s); }
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== "BR") walk(child);
      }
    };
    walk(el);
    el.dataset.split = "1";
    return [...el.querySelectorAll(".word")];
  }

  return {
    W, H,
    // Arrival: rise 28 px with a blur that clears, long-tailed ease.
    rise(tl, targets, t, { y = 28, dur = 0.9, stagger = 0.08, blur = 6 } = {}) {
      tl.fromTo(targets, { opacity: 0, y, filter: `blur(${blur}px)` },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: dur, ease: "expo.out", stagger }, t);
    },
    // Arrival without travel: the line blurs in.
    blurIn(tl, targets, t, { dur = 0.45, stagger = 0.06, blur = 8 } = {}) {
      tl.fromTo(targets, { opacity: 0, filter: `blur(${blur}px)` },
        { opacity: 1, filter: "blur(0px)", duration: dur, ease: "power2.out", stagger }, t);
    },
    // Per word, blur 6 -> 0, 0.067 s apart, no translate.
    words(tl, el, t, { gap = 0.067, dur = 0.32 } = {}) {
      const ws = split(el);
      tl.fromTo(ws, { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: dur, ease: "power2.out", stagger: gap }, t);
      return t + gap * ws.length + dur;
    },
    // Per word from light to ink (for lines already present, e.g. a takeaway).
    ink(tl, el, t, from, to, { gap = 0.08 } = {}) {
      const ws = split(el);
      tl.fromTo(ws, { color: from }, { color: to, duration: 0.25, ease: "none", stagger: gap }, t);
    },
    fade(tl, targets, t, { dur = 0.8, to = 1, ease = "power1.inOut" } = {}) {
      tl.fromTo(targets, { opacity: 0 }, { opacity: to, duration: dur, ease }, t);
    },
    // A line drawn along its length: needs pathLength="100" on the shape.
    draw(tl, targets, t, { dur = 1.2, ease = "power2.inOut", stagger = 0.08 } = {}) {
      tl.fromTo(targets, { strokeDasharray: "100 120", strokeDashoffset: 110 }, { strokeDashoffset: 0, duration: dur, ease, stagger }, t);
    },
    // A rule or bar growing from its left end.
    grow(tl, targets, t, { dur = 0.8, origin = "left center" } = {}) {
      tl.fromTo(targets, { scaleX: 0, transformOrigin: origin }, { scaleX: 1, duration: dur, ease: "expo.out" }, t);
    },
    // Image revealed by a mask sweeping up, then a slow push until `until`.
    photo(tl, frame, img, t, until, { push = 1.07 } = {}) {
      tl.fromTo(frame, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "expo.out" }, t);
      tl.fromTo(img, { scale: 1.16 }, { scale: 1.02, duration: 1.4, ease: "expo.out" }, t);
      tl.to(img, { scale: 1.02 * push, duration: Math.max(0.5, until - t - 1.4), ease: "sine.inOut" }, t + 1.4);
    },
    // Highlight item k of a list as the voice reaches it: it goes full strength, the rest dim.
    focus(tl, items, k, t, { dim = 0.42, dur = 0.35 } = {}) {
      items.forEach((el, i) => tl.to(el, { opacity: i === k ? 1 : dim, duration: dur, ease: "power2.out" }, t));
    },
    unfocus(tl, items, t, { dur = 0.5 } = {}) {
      tl.to(items, { opacity: 1, duration: dur, ease: "power2.out" }, t);
    },

    // ---- how a scene's ground arrives over the previous scene (first 0.8 s) ----
    enter(tl, ground, kind, { x = W / 2, y = H / 2 } = {}) {
      if (kind === "up") tl.fromTo(ground, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power3.inOut" }, 0);
      else if (kind === "left") tl.fromTo(ground, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power3.inOut" }, 0);
      else if (kind === "iris") tl.fromTo(ground, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(2300px at ${x}px ${y}px)`, duration: 0.8, ease: "power2.inOut" }, 0);
      else if (kind === "swap") tl.fromTo(ground, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power1.inOut" }, 0.38);
      else if (kind === "cover") tl.fromTo(ground, { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.76);
      else if (kind !== "none") throw new Error(`unknown entrance ${kind}`);
    },
    // ---- how a scene leaves (last 0.8 s, while the next scene arrives on top) ----
    // Object becomes the world: a panel of colour `fill` at rect [x, y, w, h] grows to the full frame.
    becomeWorld(tl, el, [x, y, w, h], end) {
      tl.fromTo(el, { opacity: 1, clipPath: `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px)` },
        { clipPath: "inset(0px 0px 0px 0px)", duration: 0.72, ease: "power3.inOut", immediateRender: false }, end - 0.8);
    },
    // Blur swap: content leaves with a blur while the ground stays.
    leave(tl, targets, end, { stagger = 0.015 } = {}) {
      tl.to(targets, { opacity: 0, filter: "blur(8px)", duration: 0.3, ease: "power2.in", stagger }, end - 0.62);
    },
    // The camera floats: a slow ellipse and a gentle breath, driven by film time (t0 + scene time),
    // so two scenes overlapping at a seam always sit in exactly the same place.
    camera(tl, host, t0, dur) {
      const el = host.querySelector("[data-composition-id]") || host;
      const w = (2 * Math.PI) / 23, b = (2 * Math.PI) / 37;
      const at = (g) => ({ x: 5 * Math.sin(g * w), y: 4 * Math.cos(g * w), scale: 1.016 + 0.005 * Math.sin(g * b) });
      gsap.set(el, at(t0));
      const p = { t: 0 };
      tl.fromTo(p, { t: 0 }, { t: dur, duration: dur, ease: "none", onUpdate: () => gsap.set(el, at(t0 + p.t)) }, 0);
    },
    split,
    $,
  };
})();
