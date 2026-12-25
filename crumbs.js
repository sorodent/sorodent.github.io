const LIFE_MS = 1100;
const GRAVITY = 1100;
const COLORS = ['#d9964a', '#f3c07c', '#4a2716', '#e8604c'];

export function burst(x, y, now, random = Math.random) {
  return Array.from({ length: 36 }, (_, i) => {
    const angle = -Math.PI / 2 + (random() - 0.5) * 2.4;
    const speed = 220 + random() * 420;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3 + random() * 6,
      color: COLORS[i % COLORS.length],
      born: now,
    };
  });
}

// Returns null once the crumb is gone.
export function crumbAt(crumb, now) {
  const age = Math.max(0, now - crumb.born);
  if (age >= LIFE_MS) return null;
  const t = age / 1000;
  return {
    x: crumb.x + crumb.vx * t,
    y: crumb.y + crumb.vy * t + (GRAVITY * t * t) / 2,
    size: crumb.size * (1 - age / LIFE_MS),
  };
}
