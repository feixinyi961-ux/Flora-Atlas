"use strict";

globalThis.PlantIdentifier = (() => {
  const base = new URL(".", document.currentScript.src);
  const size = 64;
  const catalog = [
    { name: "银杏", scientific: "Ginkgo biloba", family: "银杏科", images: ["ginkgo-leaf", "ginkgo-up", "ginkgo-down", "ginkgo-whole"] },
    { name: "香樟", scientific: "Cinnamomum camphora", family: "樟科", images: ["camphor-leaf", "camphor-tree"] },
    { name: "挪威槭", scientific: "Acer platanoides", family: "无患子科", images: ["contrast"] }
  ];
  let references;

  function describe(bitmap) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const colors = new Float32Array(64);
    const cells = new Float32Array(64);
    const gray = new Float32Array(size * size);
    for (let i = 0; i < gray.length; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      colors[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++;
      gray[i] = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    }
    for (let y = 1; y < size; y++) {
      for (let x = 1; x < size; x++) {
        const i = y * size + x;
        cells[(y >> 3) * 8 + (x >> 3)] += Math.abs(gray[i] - gray[i - 1]) + Math.abs(gray[i] - gray[i - size]);
      }
    }
    const normalize = values => {
      const sum = values.reduce((total, value) => total + value, 0);
      return values.map(value => value / (sum || 1));
    };
    return { colors: normalize(colors), cells: normalize(cells) };
  }

  async function fingerprint(file) {
    const bitmap = await createImageBitmap(file);
    try {
      return describe(bitmap);
    } finally {
      bitmap.close();
    }
  }

  async function loadReferences() {
    return Promise.all(catalog.map(async ({ images, ...plant }) => ({
      ...plant,
      samples: await Promise.all(images.map(async name => {
        const response = await fetch(new URL(`assets/${name}.webp`, base));
        if (!response.ok) throw new Error("reference_unavailable");
        return fingerprint(await response.blob());
      }))
    })));
  }

  function overlap(a, b) {
    return a.reduce((sum, value, index) => sum + Math.min(value, b[index]), 0);
  }

  async function identify(file, { signal } = {}) {
    signal?.throwIfAborted();
    if (!file?.size || file.size > 25 * 1024 * 1024) throw new Error("invalid_photo_size");
    if (location.origin === "http://127.0.0.1:8765") {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      try {
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      } finally {
        bitmap.close();
      }
      const jpeg = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!jpeg) throw new Error("image");
      const response = await fetch("/api/identify", { method: "POST", body: jpeg, signal });
      if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error);
      }
      return (await response.json()).matches;
    }
    const photo = await fingerprint(file);
    references ??= loadReferences().catch(error => {
      references = undefined;
      throw error;
    });
    const plants = await references;
    signal?.throwIfAborted();
    return plants.map(({ samples, ...plant }) => ({
      ...plant,
      score: Math.max(...samples.map(sample =>
        0.55 * overlap(photo.colors, sample.colors) + 0.45 * overlap(photo.cells, sample.cells)
      ))
    })).sort((a, b) => b.score - a.score).filter(match => match.score >= 0.62);
  }

  return Object.freeze({ identify });
})();
