import { ai } from "./stylist.js";

export const photoPrompt =
  "Ищи фотографии именно этой модели по бренду, названию и артикулу на русском и английском. Используй веб-поиск. Главная цель — фото вещи целиком без человека: каталожное фото, flat lay, packshot, на вешалке, спереди и сзади. Проверь разные магазины, ресейл и маркетплейсы. Для русских запросов включи профильные разделы каталога Hoolly с точными совпадениями и принтами. Не путай худи со свитшотом без капюшона. Не останавливайся на первом результате. Извлеки доступные прямые ссылки на изображения с CDN, в том числе из галерей и метаданных. Исключи бирки, фрагменты, коллажи и другие модели. Снимки на человеке ставь последними. Пропускай неподтверждённые ссылки. Верни images (массив до 16 прямых HTTPS URL фотографий в порядке приоритета), sources (до 8 HTTPS страниц товара с фотографиями на разных сайтах, включая подходящие каталоги с подписями к изображениям). Если цвет не задан, можно показать разные цвета точной модели. Если задан, учитывай его.";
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
    let best = Math.max(2, Math.ceil(words.length * 0.75));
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
  const images = [
    p.image,
    ...Array.from(
      doc.querySelectorAll(
        'meta[property="og:image"],meta[property="og:image:url"],meta[name="twitter:image"]',
      ),
      (m) => m.content,
    ),
  ]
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
  const urls = [...(page.images || []), ...list(result.images)];
  const photos = await downloadPhotos(
    urls.map((src) => ({ src, url })),
    draft.photos,
    resize,
  );
  if (first && photos.length > 1) await rankPhotos(photos, draft.type);
  const added = photos.slice(0, 8 - draft.photos.length);
  draft.photos.push(...added.map((p) => p.src));
  return added.length;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}
function https(url) {
  return typeof url === "string" && url.startsWith("https://");
}
async function downloadPhotos(candidates, existing, resize) {
  const seen = new Set(existing),
    photos = [];
  const links = [
    ...new Map(
      candidates.filter((c) => https(c.src)).map((c) => [c.src, c]),
    ).values(),
  ].slice(0, 20);
  for (let j = 0; j < links.length; j += 5) {
    const batch = await Promise.allSettled(
      links
        .slice(j, j + 5)
        .map(async ({ src, url }) => ({
          url,
          src: await resize(await resource(src, true)),
        })),
    );
    for (const r of batch) {
      if (r.status !== "fulfilled" || seen.has(r.value.src)) continue;
      seen.add(r.value.src);
      photos.push(r.value);
    }
  }
  return photos;
}
async function rankPhotos(options, type) {
  if (!options.length) return;
  const { inspect } = await import("./cut.js");
  for (const option of options) {
    try {
      Object.assign(option, await inspect(option.src, type));
    } catch {
      option.person = true;
      option.quality = 0;
    }
  }
  options.sort(
    (a, b) =>
      Number(a.person) - Number(b.person) ||
      Number(b.area > 0.06) - Number(a.area > 0.06) ||
      b.quality - a.quality,
  );
}
export async function searchPhotos(draft, answer, resize) {
  const hoodie = /худи|hoodie/i.test(draft.name + " " + draft.aliases);
  const pages = [...new Set([draft.url, answer.url, ...list(answer.sources)])]
    .filter((url) => https(url) && !(hoodie && /crewneck/i.test(url)))
    .slice(0, 8);
  const query = draft.name || draft.aliases;
  const results = await Promise.all(
    pages.map((link) => resource(link, false, query).catch(() => ({}))),
  );
  const candidates = [];
  const groups = [list(answer.images), ...results.map((r) => r.images || [])];
  // Interleave galleries so one seller cannot consume the entire download budget.
  for (let j = 0; j < 16; j++)
    for (const [i, images] of groups.entries()) {
      if (images[j])
        candidates.push({
          src: images[j],
          url: pages[i - 1] || answer.url || "",
        });
    }
  const options = await downloadPhotos(candidates, draft.photos, resize);
  await rankPhotos(options, draft.type);
  const standalone = options.filter((o) => !o.person && o.quality >= 120);
  if (standalone.length) return standalone.slice(0, 8);
  const { cut } = await import("./cut.js");
  const fallback = [];
  for (const option of options
    .filter((o) => o.person && o.area > 0.005)
    .slice(0, 4)) {
    try {
      option.cut = await cut(option.src, draft.type);
      fallback.push(option);
    } catch {}
  }
  return fallback;
}
