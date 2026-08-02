'use strict';

class HeroConstellation {
  constructor(canvas) {
    this.canvas = canvas;
    this.hero = canvas.closest('.hero');
    this.context = canvas.getContext('2d');
    this.stars = [];
    this.pointer = { x: 0, y: 0, active: false };
    this.width = 0;
    this.height = 0;
    this.pixelRatio = 1;
    this.running = true;
    this.visible = true;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.frameId = null;

    this.resize = this.resize.bind(this);
    this.animate = this.animate.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerLeave = this.handlePointerLeave.bind(this);

    this.bindEvents();
    this.resize();
    this.animate();
  }

  bindEvents() {
    window.addEventListener('resize', this.resize, { passive: true });
    this.hero.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    this.hero.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    this.hero.addEventListener('pointerup', this.handlePointerLeave, { passive: true });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
      }, { threshold: 0.02 });
      observer.observe(this.hero);
    }

    document.addEventListener('visibilitychange', () => {
      this.running = !document.hidden;
      if (this.running && !this.frameId) {
        this.animate();
      }
    });
  }

  resize() {
    const rect = this.hero.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.pixelRatio);
    this.canvas.height = Math.round(this.height * this.pixelRatio);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);

    const targetCount = Math.max(55, Math.min(100, Math.round((this.width * this.height) / 22000)));
    this.stars = Array.from({ length: targetCount }, () => this.createStar());
    this.draw();
  }

  createStar() {
    const speed = 0.06 + Math.random() * 0.12;
    const angle = Math.random() * Math.PI * 2;
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 0.6 + Math.random() * 1.25,
      alpha: 0.35 + Math.random() * 0.55
    };
  }

  handlePointerMove(event) {
    const rect = this.hero.getBoundingClientRect();
    this.pointer.x = event.clientX - rect.left;
    this.pointer.y = event.clientY - rect.top;
    this.pointer.active = true;

    if (this.reducedMotion) {
      this.draw();
    }
  }

  handlePointerLeave() {
    this.pointer.active = false;
    if (this.reducedMotion) {
      this.draw();
    }
  }

  update() {
    for (const star of this.stars) {
      if (this.pointer.active) {
        const dx = star.x - this.pointer.x;
        const dy = star.y - this.pointer.y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared > 0 && distanceSquared < 130 * 130) {
          const distance = Math.sqrt(distanceSquared);
          const force = (1 - distance / 130) * 0.006;
          star.vx += (dx / distance) * force;
          star.vy += (dy / distance) * force;
        }
      }

      star.vx *= 0.996;
      star.vy *= 0.996;
      const speed = Math.hypot(star.vx, star.vy);
      if (speed > 0.32) {
        star.vx = (star.vx / speed) * 0.32;
        star.vy = (star.vy / speed) * 0.32;
      }

      star.x += star.vx;
      star.y += star.vy;

      if (star.x < -8) star.x = this.width + 8;
      if (star.x > this.width + 8) star.x = -8;
      if (star.y < -8) star.y = this.height + 8;
      if (star.y > this.height + 8) star.y = -8;
    }
  }

  drawLine(x1, y1, x2, y2, alpha, width = 0.7) {
    this.context.beginPath();
    this.context.moveTo(x1, y1);
    this.context.lineTo(x2, y2);
    this.context.strokeStyle = `rgba(194, 218, 255, ${alpha})`;
    this.context.lineWidth = width;
    this.context.stroke();
  }

  draw() {
    const ctx = this.context;
    ctx.clearRect(0, 0, this.width, this.height);

    const connectionDistance = Math.min(132, Math.max(105, this.width / 13));
    const connectionDistanceSquared = connectionDistance * connectionDistance;

    for (let i = 0; i < this.stars.length; i += 1) {
      const a = this.stars[i];
      for (let j = i + 1; j < this.stars.length; j += 1) {
        const b = this.stars[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < connectionDistanceSquared) {
          const distance = Math.sqrt(distanceSquared);
          const alpha = (1 - distance / connectionDistance) * 0.22;
          this.drawLine(a.x, a.y, b.x, b.y, alpha, 0.55);
        }
      }
    }

    if (this.pointer.active) {
      const pointerRadius = 185;
      const pointerRadiusSquared = pointerRadius * pointerRadius;
      for (const star of this.stars) {
        const dx = star.x - this.pointer.x;
        const dy = star.y - this.pointer.y;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < pointerRadiusSquared) {
          const distance = Math.sqrt(distanceSquared);
          const alpha = (1 - distance / pointerRadius) * 0.68;
          this.drawLine(this.pointer.x, this.pointer.y, star.x, star.y, alpha, 0.9);
        }
      }

      ctx.beginPath();
      ctx.arc(this.pointer.x, this.pointer.y, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(235, 243, 255, 0.92)';
      ctx.fill();
    }

    for (const star of this.stars) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(225, 237, 255, ${star.alpha})`;
      ctx.fill();
    }
  }

  animate() {
    if (!this.running) {
      this.frameId = null;
      return;
    }

    if (this.visible) {
      if (!this.reducedMotion) {
        this.update();
      }
      this.draw();
    }

    this.frameId = window.requestAnimationFrame(this.animate);
  }
}

const constellationCanvas = document.getElementById('constellationCanvas');
if (constellationCanvas) {
  new HeroConstellation(constellationCanvas);
}

function renderMathInElementSafe(element) {
  if (!element || typeof window.renderMathInElement !== 'function') return;
  window.renderMathInElement(element, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false
  });
}

function createPostCard(post, markdown) {
  const article = document.createElement('article');
  article.className = 'post-card';

  const heading = document.createElement('h4');
  heading.textContent = post.title;

  const date = document.createElement('div');
  date.className = 'post-date';
  date.textContent = post.date;

  const body = document.createElement('div');
  body.className = 'post-body';
  body.innerHTML = window.marked.parse(markdown);

  article.append(heading, date, body);
  renderMathInElementSafe(article);
  return article;
}

async function renderPosts() {
  const postList = document.getElementById('postList');
  if (!postList) return;

  try {
    const indexResponse = await fetch('posts/index.json', { cache: 'no-store' });
    if (!indexResponse.ok) {
      throw new Error(`Post index returned ${indexResponse.status}`);
    }

    const index = await indexResponse.json();
    const entries = Array.isArray(index) ? index : [];
    entries.sort((a, b) => String(b.date).localeCompare(String(a.date)));

    const loadedPosts = await Promise.all(entries.map(async (post) => {
      const response = await fetch(`posts/${encodeURIComponent(post.file)}`, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Could not load ${post.file}`);
      }
      return { post, markdown: await response.text() };
    }));

    postList.replaceChildren();
    if (loadedPosts.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'blog-loading';
      empty.textContent = 'No posts yet.';
      postList.appendChild(empty);
      return;
    }

    for (const { post, markdown } of loadedPosts) {
      postList.appendChild(createPostCard(post, markdown));
    }
  } catch (error) {
    postList.replaceChildren();
    const message = document.createElement('p');
    message.className = 'blog-loading';
    message.textContent = 'Posts load when the site is served through GitHub Pages or a local web server.';
    postList.appendChild(message);
    console.error(error);
  }
}

renderMathInElementSafe(document.getElementById('sampleFormula'));
renderPosts();
