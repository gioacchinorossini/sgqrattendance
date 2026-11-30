function wrapCaption(context: CanvasRenderingContext2D, caption: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const character of caption.replace(/\s+/g, ' ').trim()) {
    if (context.measureText(line + character).width > width) {
      const space = line.lastIndexOf(' ');
      lines.push(space < 0 ? line : line.slice(0, space));
      line = space < 0 ? '' : line.slice(space + 1);
    }
    line = (line + character).trimStart();
  }
  if (line) lines.push(line);
  return lines;
}

export function renderQrPoster(qr: HTMLCanvasElement, logo: HTMLImageElement, caption: string, url: string) {
  const poster = document.createElement('canvas');
  const context = poster.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable.');

  const scale = 3;
  const margin = 16;
  const cardWidth = 460;
  const padding = 28;
  const center = margin + cardWidth / 2;
  const innerLeft = margin + padding;
  const innerWidth = cardWidth - 2 * padding;
  const logoTop = margin + padding;
  const badgeTop = logoTop + 92;
  const captionTop = badgeTop + 34;
  const captionFont = '600 14px system-ui, sans-serif';

  context.font = captionFont;
  const captionLines = wrapCaption(context, caption, innerWidth);
  const qrTop = captionTop + captionLines.length * 20 + 10;
  const linkTop = qrTop + innerWidth + 10;
  const cardHeight = linkTop + 16 + padding - margin;
  poster.width = (cardWidth + 2 * margin) * scale;
  poster.height = (cardHeight + 2 * margin) * scale;
  context.scale(scale, scale);

  function box(x: number, y: number, width: number, height: number, radius: number, fill: string, border?: string) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fillStyle = fill;
    context.fill();
    if (border) {
      context.strokeStyle = border;
      context.stroke();
    }
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, poster.width / scale, poster.height / scale);
  box(margin, margin, cardWidth, cardHeight, 36, '#ffffff', '#e5e7eb');
  box(center - 41, logoTop, 82, 82, 41, '#ffffff', '#dc2626');

  const logoScale = 64 / Math.max(logo.naturalWidth, logo.naturalHeight);
  const logoWidth = logo.naturalWidth * logoScale;
  const logoHeight = logo.naturalHeight * logoScale;
  context.drawImage(logo, center - logoWidth / 2, logoTop + (82 - logoHeight) / 2, logoWidth, logoHeight);

  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.font = '700 12px system-ui, sans-serif';
  const badge = 'Student Government';
  const badgeWidth = context.measureText(badge).width + 28;
  box(center - badgeWidth / 2, badgeTop, badgeWidth, 22, 11, '#f1f3f4');
  context.fillStyle = '#b91c1c';
  context.fillText(badge, center, badgeTop + 4);

  context.font = captionFont;
  context.fillStyle = '#171717';
  captionLines.forEach((line, index) => context.fillText(line, center, captionTop + index * 20));

  box(innerLeft, qrTop, innerWidth, innerWidth, 16, '#ffffff', '#e5e7eb');
  context.imageSmoothingEnabled = false;
  const qrWidth = innerWidth - 18;
  context.drawImage(qr, innerLeft + 9, qrTop + 9, qrWidth, qrWidth);

  context.font = '12px system-ui, sans-serif';
  context.fillStyle = '#4b5563';
  let displayUrl = url;
  if (context.measureText(url).width > innerWidth) {
    let length = url.length;
    do {
      length -= 1;
      displayUrl = `${url.slice(0, length)}…`;
    } while (context.measureText(displayUrl).width > innerWidth);
  }
  context.fillText(displayUrl, center, linkTop);
  return poster;
}
