export function mockGradientImages(count) {
  const hues = [220, 280, 30, 160];
  return Array.from({ length: count }, (_, i) => {
    const h = hues[i % hues.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(${h},70%,55%)"/><stop offset="100%" stop-color="hsl(${(h + 40) % 360},65%,40%)"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/></svg>`;
    const b64 = Buffer.from(svg).toString('base64');
    return { dataUrl: `data:image/svg+xml;base64,${b64}` };
  });
}
