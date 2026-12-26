import { ai } from "./stylist.js";

export function productUrl(text) {
  const raw = text
    .match(/https?:\/\/[^\s<>"«»]+/i)?.[0]
    .replace(/[.,!;]+$/, "");
  const url = raw && URL.canParse(raw) ? new URL(raw) : null;
  if (
    !url ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    !/[a-z]$/i.test(url.hostname)
  )
    throw Error("Вставьте публичную ссылку на товар");
  url.protocol = "https:";
  url.hash = "";
  return url.href;
}
async function resource(url, image = false, query = "") {
  let data;
  if (import.meta.env.DEV) {
    const r = await fetch("/api/product", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, image }),
    });
    if (!r.ok) throw Error("Магазин не ответил");
    data = await r.json();
  } else {
    const { invoke } = await import("@tauri-apps/api/core");
    data = await invoke("product", { url, image });
  }
  const bytes = Uint8Array.from(atob(data.body), (s) => s.charCodeAt(0));
  if (image) return new Blob([bytes], { type: data.mime });
  return parsePage(new TextDecoder().decode(bytes), data.url, query);
}
function plain(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  return t.content.textContent.replace(/\s+/g, " ").trim();
}
export function parsePage(html, url, query = "") {
  // A template keeps third-party scripts, frames and images inert.
  const t = document.createElement("template");
  t.innerHTML = html;
  const doc = t.content;
  const meta = (k) =>
    doc.querySelector(`meta[property="${k}"],meta[name="${k}"]`)?.content;
  let p;
  for (const script of doc.querySelectorAll(
    'script[type="application/ld+json"]',
  )) {
    try {
      const json = JSON.parse(script.textContent);
      p = [json]
        .flat()
        .flatMap((o) => o?.["@graph"] || o?.mainEntity || o)
        .find((o) =>
          [o?.["@type"]]
            .flat()
            .some((v) => v === "Product" || v === "ProductGroup"),
        );
      if (p) break;
    } catch {}
  }
  if (query && !p && !meta("og:type")?.startsWith("product")) {
    const words = query.toLowerCase().match(/[\p{L}\d]{3,}/gu) || [];
    const matches = [];
    let best = 2;
    for (const img of doc.querySelectorAll("img[alt]")) {
      const label = img.alt.toLowerCase();
      const src = img.getAttribute("data-src") || img.getAttribute("src");
      const score = words.filter((w) => label.includes(w)).length;
      if (!src || !URL.canParse(src, url) || score < best) continue;
      if (score > best) {
        best = score;
        matches.length = 0;
      }
      matches.push(new URL(src, url).href);
    }
    return { images: matches, score: best };
  }
  if (!p && !meta("og:image") && !meta("twitter:image")) return {};
  p = p || {};
  const images = [p.image, meta("og:image"), meta("twitter:image")]
    .flat()
    .map((i) => i?.contentUrl || i?.url || i)
    .filter((i) => typeof i === "string" && i && URL.canParse(i, url))
    .map((i) => new URL(i, url).href);
  const fields = [p.additionalProperty]
    .flat()
    .filter((a) => a?.name && a?.value);
  const material =
    p.material ||
    fields.find((a) => /material|состав|материал/i.test(a.name))?.value;
  for (const el of doc.querySelectorAll(
    "script,style,noscript,svg,header,footer,nav,form,iframe",
  ))
    el.remove();
  const details = [
    ...(doc.querySelector("main") || doc).querySelectorAll(
      "h1,h2,h3,p,li,div,td,dd,dt",
    ),
  ]
    .filter((el) => !el.querySelector("div,ul,li,p"))
    .map((el) => el.textContent.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const excerpts = details
    .filter((line) =>
      /\d+\s*%|материал|состав|fabric|cotton|polyester|leather|material|хлопок|полиэстер|шерсть|кожа/i.test(
        line,
      ),
    )
    .slice(0, 12)
    .join(" ")
    .slice(0, 2000);
  const info = [
    plain(p.description || meta("og:description") || meta("description") || ""),
    ...fields.map((a) => a.name + " · " + a.value),
  ]
    .filter(Boolean)
    .join("\n");
  return {
    excerpts,
    name: p.name || meta("og:title"),
    aliases: [p.brand?.name || p.brand, p.sku || p.mpn]
      .filter(Boolean)
      .join(", "),
    material: Array.isArray(material)
      ? material.join(", ")
      : material?.name || material,
    color: p.color,
    info: info.slice(0, 4000),
    images: [...new Set(images)].slice(0, 8),
  };
}
export async function importProduct(draft, categories, resize) {
  const url = productUrl(draft.url);
  const page = await resource(url).catch(() => ({}));
  let result = {};
  try {
    result = await ai(
      'Извлеки данные только для точного товара по ссылке. Используй веб-поиск, если данных мало. Не подменяй товар похожим. Структурированные данные page относятся к самой странице и приоритетнее слов из URL. Учитывай фрагменты текста excerpts и переводи их на русский. Если page пуст и поиск ничего не дал, верни {}. JSON {"name":"короткое название","aliases":"бренд, артикул","material":"одна строка, назови все подтверждённые материалы даже если проценты не указаны. Для обуви укажи верх, подкладку, подошву. Если есть проценты, сохрани","style":"","color":"","type":0,"info":"крой, сезон, уход, детали","images":["прямые HTTPS URL фотографий товара с сайта продавца"]}. Пропусти неизвестные поля. Не придумывай ссылки. Индекс type с нуля в categories.',
      { url, page, categories },
      [],
      !page.material || !page.images?.length,
    );
  } catch {}
  if (!page.name && !result.name)
    throw Error("Не удалось найти товар. Проверьте ссылку или добавьте фото.");
  if (!result.material && result.materials) result.material = result.materials;
  if (Array.isArray(result.material))
    result.material = result.material.join(", ");
  if (result.material && typeof result.material === "object")
    result.material = Object.entries(result.material)
      .map(([k, v]) => k + " — " + v)
      .join(", ");
  const first = !draft.photos.length;
  const count = await addPhotos(
    draft,
    [
      ...(page.images || []),
      ...(Array.isArray(result.images) ? result.images : []),
    ],
    resize,
  );
  for (const k of ["name", "aliases", "material", "color", "style", "info"]) {
    const v = ["aliases", "material"].includes(k)
      ? page[k] || result[k]
      : result[k] || page[k];
    if (!draft[k] && typeof v === "string")
      draft[k] = v.slice(0, k === "info" ? 4000 : 1000);
  }
  if (first && Number.isInteger(result.type) && categories[result.type])
    draft.type = result.type;
  draft.url = url;
  draft.analyzed = !!result.name;
  return count;
}

async function addPhotos(draft, images, resize) {
  const urls = [...new Set(images)]
    .filter((s) => typeof s === "string" && s.startsWith("https://"))
    .slice(0, 8);
  const before = draft.photos.length;
  for (let j = 0; j < urls.length && draft.photos.length < 8; j += 3) {
    const batch = await Promise.allSettled(
      urls
        .slice(j, j + 3)
        .map(async (src) => resize(await resource(src, true))),
    );
    for (const r of batch)
      if (
        r.status === "fulfilled" &&
        draft.photos.length < 8 &&
        !draft.photos.includes(r.value)
      )
        draft.photos.push(r.value);
  }
  return draft.photos.length - before;
}
export async function searchPhotos(draft, answer, resize) {
  const count = await addPhotos(
    draft,
    Array.isArray(answer.images) ? answer.images : [],
    resize,
  );
  if (count) return [];
  const pages = [
    ...new Set([
      draft.url,
      ...(Array.isArray(answer.sources) ? answer.sources : []),
    ]),
  ]
    .filter((s) => typeof s === "string" && s.startsWith("https://"))
    .slice(0, 3);
  const query = draft.name || draft.aliases;
  const results = await Promise.all(
    pages.map((link) => resource(link, false, query).catch(() => ({}))),
  );
  const options = [];
  for (const [index, page] of [...results.entries()].sort(
    (a, b) => (b[1].score || 0) - (a[1].score || 0),
  )) {
    if (!page.images?.length) continue;
    const choice = { photos: [] };
    await addPhotos(choice, page.images, resize);
    for (const src of choice.photos) options.push({ src, url: pages[index] });
    if (options.length) break;
  }
  return options;
}
