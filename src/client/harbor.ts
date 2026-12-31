type C2 = CanvasRenderingContext2D;

// Distant gantries, container stacks, a channel with moving reflections, and a small tug.
export function harbor(c: C2, ox: number, oy: number, w: number, h: number, f: number) {
  const horizon = Math.round(h * 0.61 - (oy - 190) * 0.36);
  c.save();
  c.fillStyle = 'rgba(18,54,81,.33)';
  c.fillRect(0, 0, w, h);
  const line = (x: number, y: number, u: number, v: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  };
  for (let x = -Math.round((((ox * 0.28) % 203) + 203) % 203); x < w + 150; x += 203) {
    const roof = horizon - 91;
    c.fillStyle = '#293148';
    c.strokeStyle = '#293148';
    c.lineWidth = 2;
    c.fillRect(x, roof, 6, 93);
    c.fillRect(x + 33, roof, 5, 93);
    c.fillRect(x - 17, roof, 112, 6);
    line(x + 2, roof, x + 2, roof - 22);
    line(x + 2, roof - 22, x + 91, roof);
    line(x + 2, roof - 22, x - 17, roof);
    for (let j = 0; j < 4; j++) {
      line(x + 3, roof + j * 22, x + 36, roof + j * 22 + 22);
      line(x + 3, roof + j * 22 + 22, x + 36, roof + j * 22);
    }
    c.fillRect(x - 10, roof + 6, 24, 16);
    c.fillStyle = '#d19163';
    c.fillRect(x - 7, roof + 8, 7, 6);
    c.fillStyle = '#ffd667';
    c.fillRect(x, roof - 25, 3, 3);
    const y = roof + 50 + Math.round(Math.sin(x * 0.01 + f * 0.015) * 12);
    line(x + 68, roof + 2, x + 68, y);
    c.fillStyle = '#784453';
    c.fillRect(x + 53, y, 30, 12);
    for (let j = 0; j < 5; j++) {
      const col = x + 72 + j * 26,
        height = 1 + ((j * 7) % 3);
      for (let i = 0; i < height; i++) {
        c.fillStyle = ['#343552', '#6a4757', '#275064'][(i + j) % 3];
        c.fillRect(col, horizon - (i + 1) * 11, 25, 10);
      }
    }
  }
  c.fillStyle = '#193a53';
  c.fillRect(0, horizon, w, h);
  for (let j = 0; j < 42; j++) {
    c.fillStyle = j % 4 ? '#366382' : '#bd8172';
    c.fillRect(Math.floor((j * 113 + f * 0.27) % w), horizon + 2 + ((j * 7) % 65), 6 + (j % 18), 2);
  }
  const x = Math.floor((((w + 80 + f * 0.12 - ox * 0.35) % (w + 80)) + w + 80) % (w + 80)) - 42,
    y = horizon + Math.round(8 + Math.sin(f * 0.06) * 2);
  c.fillStyle = '#151f35';
  c.fillRect(x, y, 50, 8);
  c.fillRect(x + 4, y + 8, 40, 4);
  c.fillRect(x + 10, y - 23, 6, 25);
  c.fillStyle = '#a95446';
  c.fillRect(x + 17, y - 12, 18, 12);
  c.fillStyle = '#f3c469';
  c.fillRect(x + 25, y - 10, 8, 5);
  c.restore();
}
