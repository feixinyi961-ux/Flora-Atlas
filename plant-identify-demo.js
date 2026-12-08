"use strict";

const preview = document.querySelector("#photo");
const statusLine = document.querySelector("#status");
const results = document.querySelector("#results");
let request;
let previewUrl;

function start() {
  request?.abort();
  request = new AbortController();
  results.replaceChildren();
  preview.hidden = true;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  statusLine.textContent = "正在读取并比对照片…";
  return request.signal;
}

async function identify(source) {
  const signal = start();
  try {
    const photo = await source(signal);
    signal.throwIfAborted();
    previewUrl = URL.createObjectURL(photo);
    preview.src = previewUrl;
    preview.hidden = false;
    const matches = await PlantIdentifier.identify(photo, { signal });
    for (const match of matches) {
      const item = document.createElement("li");
      item.textContent = `${match.name} · ${match.scientific} · ${match.family}`;
      const lookup = document.createElement("button");
      lookup.type = "button";
      lookup.textContent = "查植物资料";
      lookup.addEventListener("click", () => {
        catalogInput.value = match.scientific;
        searchCatalog(match.scientific);
        catalogInput.focus();
      });
      item.append(" ", lookup);
      results.append(item);
    }
    statusLine.textContent = matches.length
      ? "找到相似候选，请结合叶形和叶脉确认。"
      : "没有足够相似的参考照片。可以换一张叶片特写。";
  } catch (error) {
    if (signal.aborted) return;
    statusLine.textContent = error.message === "model_missing"
      ? "本机还没有安装 BioCLIP。安装后可在本页重新识别。"
      : "暂时无法完成识别。请选择清晰的照片，或检查本机模型服务。";
  }
}

for (const input of document.querySelectorAll("input[type=file]")) {
  input.addEventListener("change", () => {
    const file = input.files[0];
    input.value = "";
    if (file) identify(() => file);
  });
}

document.querySelector("#sample").addEventListener("click", () => identify(async signal => {
  const response = await fetch("assets/ginkgo-leaf.webp", { signal });
  if (!response.ok) throw new Error("sample_unavailable");
  return response.blob();
}));

const catalogInput = document.querySelector("#catalog-query");
const catalogStatus = document.querySelector("#catalog-status");
const catalogLinks = document.querySelector("#catalog-links");
const catalogResults = document.querySelector("#catalog-results");
let catalogRequest;

function externalLink(label, url) {
  const link = document.createElement("a");
  link.textContent = label;
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

async function searchCatalog(query) {
  if (!query) return;
  catalogRequest?.abort();
  catalogRequest = new AbortController();
  const { signal } = catalogRequest;
  const encoded = encodeURIComponent(query);
  catalogResults.replaceChildren();
  catalogLinks.replaceChildren(
    externalLink("GBIF", `https://www.gbif.org/species/search?q=${encoded}`),
    externalLink("百度", `https://www.baidu.com/s?wd=${encoded}`),
    externalLink("必应", `https://www.bing.com/search?q=${encoded}`),
    externalLink("Google", `https://www.google.com/search?q=${encoded}`)
  );
  catalogStatus.textContent = "正在查询 GBIF 植物名录…";
  const url = new URL("https://api.gbif.org/v1/species/search");
  url.search = new URLSearchParams({ q: query, higherTaxonKey: "6", rank: "SPECIES", limit: "12" });
  try {
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    if (!response.ok) throw new Error("catalog_unavailable");
    const { results: taxa } = await response.json();
    signal.throwIfAborted();
    for (const taxon of taxa) {
      const item = document.createElement("li");
      item.append(externalLink(taxon.scientificName, `https://www.gbif.org/species/${taxon.key}`));
      if (taxon.family) item.append(` · ${taxon.family}`);
      catalogResults.append(item);
    }
    catalogStatus.textContent = taxa.length ? `显示 ${taxa.length} 条名录结果。` : "未找到名录结果。可以换用学名，或打开其他搜索入口。";
  } catch (error) {
    if (!signal.aborted) catalogStatus.textContent = "暂时无法连接 GBIF，可打开其他搜索入口继续查找。";
  }
}

document.querySelector("#catalog-search").addEventListener("submit", event => {
  event.preventDefault();
  searchCatalog(catalogInput.value.trim());
});
