// Reference navigation is local DOM work: it never emits a quiz-flow event.
(function attachCaseStudyPanels(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MarkdownMashReferences = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function createCaseStudyPanels(root) {
  const SWIPE_MIN_DISTANCE = 48;
  const SWIPE_DOMINANCE_RATIO = 1.5;
  const SWIPE_MAX_DURATION_MS = 600;
  const SCROLL_EPSILON = 2;

  let nextId = 0;
  const selections = new WeakMap();

  function findScrollableAncestor(target, boundary) {
    let node = target;
    while (node && node !== boundary) {
      if (typeof node.scrollWidth === 'number' && typeof node.clientWidth === 'number'
        && node.scrollWidth > node.clientWidth + SCROLL_EPSILON) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  // Returns +1 (swipe left -> next panel), -1 (swipe right -> previous panel),
  // or 0 when the gesture should not switch panels.
  function decideSwipeDirection({ dx, dy, durationMs, scrollable }) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(durationMs)) return 0;
    if (durationMs < 0 || durationMs > SWIPE_MAX_DURATION_MS) return 0;
    if (Math.abs(dx) < SWIPE_MIN_DISTANCE) return 0;
    if (Math.abs(dx) <= Math.abs(dy) * SWIPE_DOMINANCE_RATIO) return 0;

    if (scrollable) {
      const { startScrollLeft, endScrollLeft, scrollWidth, clientWidth } = scrollable;
      const scrollChanged = Math.abs(endScrollLeft - startScrollLeft) > SCROLL_EPSILON;
      const maxScroll = Math.max(0, scrollWidth - clientWidth);
      const hasRoom = dx < 0
        ? endScrollLeft < maxScroll - SCROLL_EPSILON
        : endScrollLeft > SCROLL_EPSILON;
      if (scrollChanged || hasRoom) return 0;
    }

    return dx < 0 ? 1 : -1;
  }

  function isCoarsePointer() {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches;
  }

  function prefersReducedMotion() {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function render(container, caseStudy) {
    container.replaceChildren();
    container.hidden = !caseStudy;
    if (!caseStudy || !caseStudy.panels?.length) return;

    const signature = JSON.stringify(caseStudy);
    const storageKey = `markdown-mash:reference-panel:${location.pathname}:${container.id}:${caseStudy.id}`;
    let selected = 0;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (saved?.signature === signature) selected = saved.index;
    } catch (error) { /* Browsing still works when storage is unavailable. */ }
    const remembered = selections.get(container) || new Map();
    const prior = remembered.get(caseStudy.id);
    if (prior?.signature === signature) selected = prior.index;
    if (!Number.isInteger(selected) || selected < 0 || selected >= caseStudy.panels.length) selected = 0;

    const heading = document.createElement('h3');
    heading.className = 'case-study-title';
    heading.textContent = caseStudy.title;
    const hint = document.createElement('p');
    hint.className = 'case-study-hint';
    hint.textContent = isCoarsePointer()
      ? 'Reference panels · Swipe or tap tabs to browse.'
      : 'Reference panels · Browse while the current question stays open.';
    const tabs = document.createElement('div');
    tabs.className = 'case-study-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Reference panels');
    const panel = document.createElement('div');
    panel.className = 'case-study-content';
    panel.setAttribute('role', 'tabpanel');
    panel.tabIndex = 0;
    const id = `case-study-${++nextId}`;
    panel.id = `${id}-panel`;
    const footer = document.createElement('div');
    footer.className = 'case-study-footer';
    const previous = document.createElement('button');
    previous.type = 'button';
    previous.className = 'btn btn-secondary btn-small';
    previous.textContent = 'Previous panel';
    const status = document.createElement('div');
    status.className = 'case-study-status';
    const count = document.createElement('span');
    count.setAttribute('role', 'status');
    const dotsWrap = document.createElement('span');
    dotsWrap.className = 'case-study-dots';
    dotsWrap.setAttribute('aria-hidden', 'true');
    const dots = caseStudy.panels.map(() => {
      const dot = document.createElement('span');
      dot.className = 'case-study-dot';
      dotsWrap.append(dot);
      return dot;
    });
    status.append(count, dotsWrap);
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn-secondary btn-small';
    next.textContent = 'Next panel';
    const buttons = caseStudy.panels.map((reference, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = `${id}-tab-${index}`;
      button.textContent = reference.title;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        let target;
        if (event.key === 'ArrowRight') target = (index + 1) % buttons.length;
        if (event.key === 'ArrowLeft') target = (index + buttons.length - 1) % buttons.length;
        if (event.key === 'Home') target = 0;
        if (event.key === 'End') target = buttons.length - 1;
        if (target === undefined) return;
        event.preventDefault();
        select(target);
        buttons[target].focus();
      });
      tabs.append(button);
      return button;
    });

    function select(index, swipeDirection = 0) {
      selected = index;
      buttons.forEach((button, i) => {
        button.setAttribute('aria-selected', String(i === selected));
        button.tabIndex = i === selected ? 0 : -1;
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === selected);
      });
      panel.setAttribute('aria-labelledby', buttons[selected].id);
      panel.innerHTML = root.MarkdownMashMarkdown.block(caseStudy.panels[selected].text);
      panel.scrollTop = 0;
      panel.classList.remove('case-study-slide-next', 'case-study-slide-prev');
      if (swipeDirection && !prefersReducedMotion()) {
        void panel.offsetWidth;
        panel.classList.add(swipeDirection > 0 ? 'case-study-slide-next' : 'case-study-slide-prev');
      }
      previous.disabled = selected === 0;
      next.disabled = selected === buttons.length - 1;
      count.textContent = `Panel ${selected + 1} of ${buttons.length}`;
      const selection = { signature, index: selected };
      remembered.set(caseStudy.id, selection);
      selections.set(container, remembered);
      try { sessionStorage.setItem(storageKey, JSON.stringify(selection)); } catch (error) { /* Optional. */ }
    }

    if (buttons.length > 1) {
      let touchState = null;
      panel.addEventListener('touchstart', event => {
        if (event.touches.length !== 1) {
          touchState = null;
          return;
        }
        const touch = event.touches[0];
        const scrollableEl = findScrollableAncestor(event.target, panel);
        touchState = {
          id: touch.identifier,
          x: touch.clientX,
          y: touch.clientY,
          time: Date.now(),
          scrollableEl,
          startScrollLeft: scrollableEl ? scrollableEl.scrollLeft : 0
        };
      }, { passive: true });

      panel.addEventListener('touchcancel', () => {
        touchState = null;
      }, { passive: true });

      panel.addEventListener('touchend', event => {
        if (!touchState) return;
        const touch = Array.from(event.changedTouches).find(t => t.identifier === touchState.id);
        const start = touchState;
        touchState = null;
        if (!touch) return;

        const direction = decideSwipeDirection({
          dx: touch.clientX - start.x,
          dy: touch.clientY - start.y,
          durationMs: Date.now() - start.time,
          scrollable: start.scrollableEl ? {
            startScrollLeft: start.startScrollLeft,
            endScrollLeft: start.scrollableEl.scrollLeft,
            scrollWidth: start.scrollableEl.scrollWidth,
            clientWidth: start.scrollableEl.clientWidth
          } : null
        });

        if (direction > 0 && selected < buttons.length - 1) {
          select(selected + 1, 1);
        } else if (direction < 0 && selected > 0) {
          select(selected - 1, -1);
        }
      }, { passive: true });
    }

    previous.addEventListener('click', () => {
      if (selected > 0) select(selected - 1, -1);
    });
    next.addEventListener('click', () => {
      if (selected < buttons.length - 1) select(selected + 1, 1);
    });
    footer.append(previous, status, next);
    container.append(heading, hint, tabs, panel, footer);
    select(selected);
  }

  return {
    render,
    decideSwipeDirection,
    findScrollableAncestor,
    SWIPE_MIN_DISTANCE,
    SWIPE_DOMINANCE_RATIO,
    SWIPE_MAX_DURATION_MS
  };
}));
