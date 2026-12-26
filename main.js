import "@fontsource-variable/manrope";
import "./style.css";
import {
  importProduct,
  productUrl,
  searchPhotos,
  photoPrompt,
} from "./product.js";
import { get, set } from "idb-keyval";
import {
  createIcons,
  SlidersHorizontal,
  CloudSun,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Shirt,
  Plus,
  Check,
  Shuffle,
  MessageCircle,
  X,
  Camera,
  Images,
  Link,
  ArrowUpRight,
  MapPin,
  Wind,
  CloudRain,
  Trash2,
  CalendarDays,
  WashingMachine,
  Star,
  Search,
  History,
} from "lucide";
const icons = {
  SlidersHorizontal,
  CloudSun,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Shirt,
  Plus,
  Check,
  Shuffle,
  MessageCircle,
  X,
  Camera,
  Images,
  Link,
  ArrowUpRight,
  MapPin,
  Wind,
  CloudRain,
  Trash2,
  CalendarDays,
  WashingMachine,
  Star,
  Search,
  History,
};
const $ = (s) => document.querySelector(s),
  main = $("main"),
  nav = $("nav"),
  dlg = $("dialog");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const icon = (n) => `<i data-lucide="${n}"></i>`;
const btn = (a, n, t = "", c = "", label = t) =>
  `<button type="button" class="${c}" data-a="${a}" aria-label="${esc(label)}">${n ? icon(n) : ""}${esc(t)}</button>`;
const types = [
  "Куртки",
  "Верх",
  "Низ",
  "Обувь",
  "Сумки",
  "Аксессуары",
  "Платья",
];
const plans = [
  "В городе",
  "Весь день на улице",
  "В основном в помещении",
  "В офис",
  "На свидание",
  "На тренировку",
];
const demo = location.search === "?demo";
const key = demo ? "demo" : "personal";
const sample = [
  "Замшевая куртка",
  "Футболка",
  "Прямые джинсы",
  "Кеды",
  "Сумка",
  "Кепка",
  "Джемпер",
  "Брюки",
  "Лоферы",
].map((name, id) => ({
  name,
  id,
  type: [0, 1, 2, 3, 4, 5, 1, 2, 3][id],
  color: [
    "Коньячный",
    "Молочный",
    "Синий",
    "Бежевый",
    "Чёрный",
    "Тёмно-синий",
    "Бордовый",
    "Серый",
    "Чёрный",
  ][id],
  style: id > 5 ? "Классика" : "Повседневный",
  wear: 0,
  sprite: id,
}));
const d = (await get(key)) ?? {
  items: demo ? sample : [],
  plan: plans[0],
  wish: "",
  history: [],
  look: demo ? [0, 1, 2, 3, 4, 5] : [],
  why: demo
    ? "Днём потеплеет до +19°. Куртку можно снять, а к вечеру она защитит от ветра."
    : "",
  weather: demo
    ? {
        city: "Москва",
        hours: [
          [9, 13, 11, 4, 5],
          [14, 19, 18, 3, 0],
          [20, 12, 9, 6, 10],
        ],
      }
    : null,
};
if (d.why === "ИИ недоступен. Показываю локальный подбор без анализа стиля.")
  d.why = "Сохранён локальный образ. Нажмите на стрелки для нового подбора.";
let page = "today",
  filter = -1,
  busy = false,
  pending = null;
const find = (id) => d.items.find((i) => i.id === Number(id));
const picture = (i) =>
  i.sprite != null
    ? `<span class="sprite" style="background-position:${(i.sprite % 3) * 50}% ${Math.floor(i.sprite / 3) * 50}%"></span>`
    : i.cut || i.photos?.length
      ? `<img src="${i.cut || i.photos[i.cover || 0]}" alt="">`
      : icon("shirt") + esc(i.name);
const tile = (i) =>
  `<button class="item t${i.type}" data-a="edit:${i.id}" aria-label="${esc(i.name)}">${picture(i)}</button>`;
function render() {
  const w = d.weather,
    look = d.look.map(find).filter(Boolean);
  main.innerHTML =
    `<header><strong><img src="/icon.svg" alt="">Аутфитово</strong></header>` +
    (page === "today"
      ? `<div class="row"><h1>Сегодня</h1><button data-a="weather">${icon("cloud-sun")}${w ? w.hours[0][1] + "°" : "Погода"}${icon("chevron-down")}</button></div>
 <button class="plan" data-a="plan">${esc(d.plan)}${icon("chevron-down")}</button>
 ${
   look.length
     ? `<section class="canvas"><div class="board ${look.length < 4 || look.some((i) => i.type === 6 || (!i.photos?.length && i.sprite == null)) ? "few" : ""}">${look.map(tile).join("")}</div></section>
 <button class="why" data-a="why">${icon("sparkles")}<span>${esc(d.why)}</span>${icon("chevron-right")}</button>
 <div class="actions">${btn("shuffle", "shuffle", "", "soft", "Другой образ")}${btn("wear", "check", "Надену", "primary")}${btn("feedback", "message-circle", "", "soft", "Отзыв")}</div>`
     : `<section class="empty"><div class="hanger"><img src="/icon.svg" width="92" alt=""></div><h2>${d.items.length ? "Соберём образ?" : "Что у вас в шкафу?"}</h2>${d.items.length ? btn("shuffle", "sparkles", "Подобрать", "primary") : btn("add", "plus", "Добавить вещь", "primary")}${!demo && !d.items.length ? '<a href="?demo">Посмотреть пример</a>' : ""}</section>`
 }`
      : page === "closet"
        ? `<div class="row"><h1>Гардероб</h1>${btn("add", "plus", "", "soft", "Добавить")}</div><div class="filters">${["Все", ...types, "В стирке"].map((t, j) => btn("filter:" + (j - 1), "", t, filter === j - 1 ? "active" : "")).join("")}</div><section class="grid">${
            d.items
              .filter(
                (i) =>
                  filter < 0 ||
                  (filter === types.length ? i.wash : i.type === filter),
              )
              .map(
                (i) =>
                  `<article>${tile(i)}<b>${esc(i.name)}</b>${i.wash ? "В стирке" : ""}</article>`,
              )
              .join("") || "Пока пусто"
          }</section>`
        : page === "settings"
          ? settingsView()
          : historyView());
  nav.innerHTML =
    btn("today", "sparkles", "Образ", page === "today" ? "selected" : "") +
    btn("closet", "shirt", "Гардероб", page === "closet" ? "selected" : "") +
    btn("add", "plus", "", "add", "Добавить вещь") +
    btn("history", "history", "История", page === "history" ? "selected" : "") +
    btn(
      "settings",
      "sliders-horizontal",
      "Настройки",
      page === "settings" ? "selected" : "",
    );
  updateButton();
  createIcons({ icons });
}
render();
import { normalize, ai, forecast } from "./stylist.js";
let feedbackIds,
  draft,
  timer,
  suggestions = [];
function toast(t) {
  for (const msg of document.querySelectorAll("output,[role=status]"))
    msg.textContent = "";
  const el = dlg.open ? dlg.querySelector("output") : $("[role=status]");
  el.textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = ""), 4800);
}
function sheet(title, body, action, label) {
  dlg.innerHTML = `<form><header tabindex="-1" autofocus><h2>${title}</h2>${btn("close", "x", "", "", "Закрыть")}</header>${body}<output></output>${action ? `<button type="submit" class="primary" data-a="${action}">${label}</button>` : ""}</form>`;
  createIcons({ icons });
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
const field = (key, label, value = "", hint = "", type = "text") =>
  `<label>${label}<input name="${key}" value="${esc(value)}" placeholder="${esc(hint)}" type="${type}" maxlength="1000"></label>`;
const select = (key, label, list, current) =>
  `<label>${label}<select name="${key}">${list.map((v, j) => `<option value="${j}" ${current === j ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const vals = () => Object.fromEntries(new FormData($("form")));
function historyView() {
  return (
    '<div class="row"><h1>История</h1></div>' +
    (d.history
      .map(
        (e) =>
          `<section class="record"><b>${esc(e.date)} · ${esc(e.plan)}</b><div>${e.ids.map(find).filter(Boolean).map(tile).join("")}</div>${btn("review:" + e.id, "message-circle", e.note || "Как было?")}</section>`,
      )
      .join("") || "<p>Здесь появятся образы, которые вы надели.</p>")
  );
}
function weather() {
  const w = d.weather;
  sheet(
    "Погода",
    `<b>${esc(w?.city)}</b>` +
      (w
        ? `<table><thead><tr><th>Время</th><th>°C</th><th>Ощущ.</th><th>м/с</th><th>Осадки</th></tr></thead><tbody>${w.hours.map(([t, c, f, v, r]) => `<tr><td>${t}:00</td><td>${c}°</td><td>${f}°</td><td>${v}</td><td>${r}%</td></tr>`).join("")}</tbody></table>`
        : "") +
      '<small>Почасовой прогноз по городу от <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></small>',
    "refresh",
    "Обновить прогноз",
  );
}
function editor() {
  const i = draft,
    photos = i.photos || [];
  sheet(
    find(i.id) ? "Карточка вещи" : "Новая вещь",
    `
 ${suggestions.length ? `<div class="choice"><b>${suggestions[0].cut ? "Фото с модели" : "Выберите обложку"}</b>${btn("dismiss", "", "Отмена")}</div><div class="suggestions">${suggestions.map(({ src, cut }, j) => `<button type="button" data-a="pick:${j}" aria-label="Выбрать фото ${j + 1}"><img src="${cut || src}" alt=""></button>`).join("")}</div><small>${suggestions[0].cut ? "Отдельных фото не нашлось. Вещь выделена из снимка с человеком." : "Нажмите на фото, чтобы сделать его обложкой."}</small>` : ""}
 ${i.sprite != null || photos.length ? `<div class="preview">${picture(i)}</div>` : ""}
 ${photos.length ? `<div class="photos">${photos.map((src, j) => `<button type="button" class="${j === i.cover ? "current" : ""}" data-a="cover:${j}" aria-label="Обложка ${j + 1}"><img src="${src}" alt=""></button>`).join("")}${btn("remove", "trash-2", "", "", "Удалить снимок")}</div>${btn("cut", "images", i.cut ? "Вернуть исходное фото" : "Выделить вещь")}` : ""}
 ${
   i.sprite == null
     ? `<div class="sources">${btn("camera", "camera", "Камера")}${btn("gallery", "images", "Фото")}${btn("link", "link", "Ссылка")}</div>
 <input hidden id="camera" type="file" accept="image/*" capture="environment"><input hidden id="gallery" type="file" accept="image/*" multiple>
 <small>Снимите вещь спереди, сзади и крупно бирку. Нажмите на фото, чтобы выделить вещь для обложки.</small>`
     : ""
 }
 ${field("name", "Название", i.name, "Например, кеды Samba")}
 ${i.sprite == null && photos.length && photos.length < 8 ? btn("morePhotos", "search", "Найти другие фото", "assist") + "<small>VibeCode получит название, бренд, цвет и ссылку. Ваши фотографии останутся на устройстве.</small>" : ""}
 ${field("aliases", "Бренд, артикул и другие названия", i.aliases, "Adidas, B75806")}
 ${field("url", "Ссылка на товар", i.url, "https://…", "url")}
 ${i.sprite == null ? btn("import", "link", "Загрузить из магазина", "assist") + "<small>Ссылка и данные товара передаются VibeCode. Добавятся фото и недостающие характеристики.</small>" : ""}
 ${i.url?.startsWith("https://") ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">Сверить с товаром ↗</a>` : ""}
 ${btn("analyze", "sparkles", "Заполнить с ИИ", "assist")}
 <small>Фото и описание получит VibeCode. По названию и бренду ИИ поищет описание и фото. Проверьте совпадение.</small>
 ${select("type", "Категория", types, i.type)}
 ${field("material", "Состав и материалы", i.material, "Например, 100% хлопок")}
 ${field("color", "Цвет", i.color)}${field("style", "Стиль", i.style)}
 <label>Описание и сезон<textarea name="info">${esc(i.info)}</textarea></label>
 ${field("note", "Пожелания", i.note, "Не надевать в дождь")}
 ${i.memory ? `<p>Отзывы · ${esc(i.memory)}</p>` : ""}
 <label class="toggle"><input type="checkbox" name="wash" ${i.wash ? "checked" : ""}>В стирке</label>
 <small>Надевали · ${i.wear}</small>
 ${find(i.id) ? btn("delete", "trash-2", "Удалить вещь") : ""}`,
    "save",
    "Сохранить",
  );
}
function readDraft() {
  const f = vals();

  Object.assign(draft, f, { wash: !!f.wash, type: +f.type });
}
async function resize(file) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const c = document.createElement("canvas"),
      s = Math.min(1, 1280 / Math.max(img.width, img.height));
    c.width = img.width * s;
    c.height = img.height * s;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.84);
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
async function removeBg() {
  const { cut } = await import("./cut.js");
  draft.cut = await cut(draft.photos[draft.cover], draft.type);
}
async function prepareCover(index = 0) {
  draft.cover = index;
  try {
    await removeBg();
  } catch {
    delete draft.cut;
  }
}
async function analyze(redraw = true) {
  const { photos, cut, auto, analyzed, memory, note, ...data } = draft;
  if (!photos?.length && !data.name && !data.url && !data.aliases)
    throw Error("Добавьте фото, название или ссылку");
  const answer = await ai(
    'Все фото одной вещи. Составь карту по фото, бирке, названиям и ссылке. Если бренд известен или фото нет, обязательно используй веб-поиск. Верни {"name":"короткое название","material":"подтверждённый состав","aliases":"бренд и модель","color":"","style":"","type":0,"info":"крой, материал, погода, сочетаемость, неопределённости","url":"подтверждённая HTTPS страница точной модели или пусто"}. Не выдумывай марку. type — индекс с нуля в categories. ' +
      (!photos?.length ? photoPrompt : ""),
    { ...data, categories: types },
    photos,
    true,
  );
  for (const k of [
    "name",
    "color",
    "style",
    "info",
    "aliases",
    "url",
    "material",
  ]) {
    if (
      typeof answer[k] !== "string" ||
      !answer[k] ||
      (["name", "aliases", "url"].includes(k) && draft[k])
    )
      continue;
    if (k === "url" && !answer[k].startsWith("https://")) continue;
    draft[k] = answer[k];
  }
  if (
    Number.isInteger(answer.type) &&
    types[answer.type] &&
    draft.type !== answer.type
  ) {
    draft.type = answer.type;
    if (photos?.length) await prepareCover(draft.cover);
  }
  draft.analyzed = true;
  let message = "Карта готова. Проверьте описание.";
  if (photos && !photos.length && draft.sprite == null) {
    toast("Загружаю фотографии…");
    suggestions = await searchPhotos(draft, answer, resize);
    if (suggestions.length) {
      editor();
      return;
    }
    message = "Фото не загрузились. Уточните артикул или добавьте снимок.";
  }
  if (redraw) {
    editor();
    toast(message);
  }
}
async function save() {
  const valid = normalize(d.items, d.look);
  if (valid.length !== d.look.length) {
    d.look = valid;
    d.why = "Часть вещей недоступна. Можно подобрать другой образ.";
  }
  await set(key, d);
  dlg.close();
  render();
  if (page === "today") scrollTo(0, 0);
}
function stopSuggestion() {
  pending?.terminate();
  pending = null;
  updateButton();
}
function updateButton() {
  const button = main.querySelector('[data-a="shuffle"]');
  if (!button) return;
  button.disabled = !!pending;
  button.setAttribute("aria-busy", String(!!pending));
}
function suggest() {
  if (pending) return;
  const items = d.items
    .filter((i) => !i.wash)
    .map(({ photos, cut, ...item }) => item);
  if (!items.length) return toast("Нет доступных вещей");
  const worker = new Worker(new URL("./outfit.worker.js", import.meta.url), {
    type: "module",
  });
  pending = worker;
  updateButton();
  worker.onerror = () => {
    stopSuggestion();
    toast("Не удалось подобрать образ");
  };
  worker.onmessage = async ({ data }) => {
    if (worker !== pending) return;
    if (data.request) {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        worker.postMessage(await invoke("style", data.request));
      } catch {
        worker.postMessage(null);
      }
      return;
    }
    stopSuggestion();
    if (data.error) {
      toast(
        data.error +
          (d.look.length
            ? " Образ оставлен без изменений."
            : data.look.length
              ? " Выбран локальный вариант."
              : ""),
      );
      if (d.look.length || !data.look.length) return;
    }
    const ids = normalize(d.items, data.look);
    if (ids.length !== data.look.length)
      return toast("Доступность вещей изменилась. Повторите подбор.");
    if (!ids.length)
      return toast("Не удалось собрать комплект из доступных вещей");
    d.look = ids;
    d.why = data.why;
    if (page === "today") render();
    else if (!dlg.open && !data.error) toast("Образ готов");
    try {
      await set(key, d);
    } catch {
      toast("Не удалось сохранить образ");
    }
  };
  const { look, plan, wish, weather, smart } = d;
  worker.postMessage({ types, d: { items, look, plan, wish, weather, smart } });
}
function settingsView() {
  return `<div class="row"><h1>Настройки</h1></div>
  <section class="settings">
  <button data-a="city">${icon("map-pin")} Город <span>${esc(d.weather?.city || "Выбрать")}</span>${icon("chevron-right")}</button>
  <label>ИИ-стилист<input type="checkbox" role="switch" name="smart" ${d.smart ? "checked" : ""}></label>
  <small>При подборе образа VibeCode получит описания вещей, прогноз, планы и отзывы.</small>
  <label>Автоанализ вещей<input type="checkbox" role="switch" name="auto" ${d.auto ? "checked" : ""}></label>
  <small>При сохранении новой вещи VibeCode получит её фото и описание для заполнения карточки.</small>
  <a href="${demo ? "/" : "/?demo"}">${demo ? "В мой гардероб" : "Открыть пример"}${icon("arrow-up-right")}</a>
  </section>`;
}
main.onchange = async ({ target }) => {
  if (page !== "settings" || !["auto", "smart"].includes(target.name)) return;
  if (target.name === "smart") stopSuggestion();
  d[target.name] = target.checked;
  try {
    await set(key, d);
  } catch {
    toast("Не удалось сохранить настройки");
  }
};
function feedback(entry) {
  const ids = entry?.ids || d.look;
  feedbackIds = [...ids];
  if (!ids.length) throw Error("Сначала выберите образ");
  sheet(
    "Как вам образ?",
    select(
      "which",
      "О чём отзыв",
      [
        "Весь образ",
        ...ids
          .map(find)
          .filter(Boolean)
          .map((i) => i.name),
      ],
      0,
    ) +
      `<label>Впечатления<textarea name="note" required maxlength="500" placeholder="К вечеру замёрз, а в офисе было жарко"></textarea></label>`,
    "note:" + (entry?.id || 0),
    "Запомнить",
  );
}
async function action(a, id, files) {
  if (["today", "closet", "history", "settings"].includes(a)) {
    page = a;
    filter = -1;
    render();
    scrollTo(0, 0);
    return;
  }
  if (["close", "cancel"].includes(a))
    return $("[name=source]") ? editor() : dlg.close();
  if (a === "filter") {
    filter = +id;
    render();
    $(".active")?.scrollIntoView({ block: "nearest", inline: "center" });
    return;
  }
  if (a === "add" || a === "edit") {
    suggestions = [];
    draft = structuredClone(
      find(id) || { id: Date.now(), type: 1, wear: 0, photos: [], cover: 0 },
    );

    return editor();
  }
  if (a === "weather") return d.weather ? weather() : action("settings");
  if (a === "city")
    return sheet(
      "Город",
      field(
        "city",
        "Прогноз погоды для города",
        d.weather?.city,
        "Например, Казань",
      ),
      "forecast",
      "Сохранить",
    );
  if (a === "forecast") {
    const city = vals().city.trim();
    if (!city) throw Error("Введите город");
    d.weather = await forecast(city);
    stopSuggestion();
    return save();
  }
  if (a === "plan")
    return sheet(
      "Планы на день",
      select("plan", "Где будете?", plans, plans.indexOf(d.plan)) +
        field(
          "wish",
          "Что хочется?",
          d.wish,
          "Без каблуков, что-нибудь светлое",
        ),
      "apply",
      "Сохранить планы",
    );
  if (a === "apply") {
    const f = vals();
    d.plan = plans[f.plan];
    d.wish = f.wish;
    stopSuggestion();
    return save();
  }
  if (a === "refresh") {
    dlg.close();
    void refresh(true);
    return;
  }
  if (a === "why")
    return sheet(
      "Почему так?",
      `<p>${esc(d.why)}</p>${d.look
        .map(find)
        .map((i) => btn("edit:" + i.id, "chevron-right", i.name))
        .join("")}`,
      "plan",
      "Изменить планы",
    );

  if (a === "wear") {
    const date = new Date().toLocaleDateString("ru");
    if (
      d.history.some((h) => h.date === date && h.ids.join() === d.look.join())
    )
      return toast("Уже в истории");
    d.history.unshift({ id: Date.now(), date, ids: [...d.look], plan: d.plan });
    d.look.forEach((id) => find(id).wear++);
    await save();
    return toast("Образ добавлен в историю");
  }
  if (a === "feedback" || a === "review")
    return feedback(d.history.find((e) => e.id === +id));
  if (a === "note") {
    const entry = d.history.find((e) => e.id === +id),
      items = feedbackIds.map(find).filter(Boolean);
    const { which, note } = vals();
    if (!note.trim()) throw Error("Напишите отзыв");
    if (entry) entry.note = note;
    for (const i of +which ? [items[which - 1]] : items)
      i.memory = [i.memory, (entry?.plan || d.plan) + " · " + note]
        .filter(Boolean)
        .join(" / ")
        .slice(-1200);
    await save();
    toast("Отзыв сохранён");

    return;
  }
  if (a === "camera" || a === "gallery") return $("#" + a).click();
  if (a === "link") {
    readDraft();
    sheet(
      "Из магазина",
      field(
        "source",
        "Ссылка или текст из «Поделиться»",
        draft.url,
        "https://…",
      ) +
        "<small>Загрузим фото, состав, цвет, бренд и артикул. Ссылку и данные товара получит VibeCode. Перед сохранением всё можно изменить.</small>" +
        btn("back", "", "Вернуться к карточке"),
      "import",
      "Загрузить товар",
    );
    return $("[name=source]").focus();
  }
  if (a === "confirm") {
    d.items = d.items.filter((i) => i.id !== draft.id);
    d.history = d.history
      .map((e) => ({ ...e, ids: e.ids.filter((n) => n !== draft.id) }))
      .filter((e) => e.ids.length);
    return save();
  }
  if (a === "back") return editor();
  if (a === "import") {
    if ($("[name=source]")) draft.url = productUrl(vals().source);
    else readDraft();
    if (draft.url.length > 1000)
      throw Error(
        "Ссылка слишком длинная. Скопируйте короткую ссылку на товар.",
      );
    suggestions = [];
    const cover = !draft.photos.length;
    toast("Загружаю товар…");
    const count = await importProduct(draft, types, resize);
    if (cover && count) await prepareCover();
    editor();
    return toast(
      count
        ? "Добавлено фото: " + count + ". Проверьте карточку."
        : "Новых фото нет. Проверьте характеристики.",
    );
  }
  readDraft();
  if (a === "dismiss") {
    suggestions = [];
    return editor();
  }
  if (a === "morePhotos") {
    const { name, aliases, color, url } = draft;
    if (!name && !aliases && !url) throw Error("Укажите название или бренд");
    toast("Ищу фото вещи без человека…");
    const answer = await ai(
      photoPrompt + " Ответь только JSON.",
      { name, aliases, color, url },
      [],
      true,
    );
    suggestions = await searchPhotos(draft, answer, resize);
    if (!suggestions.length) return toast("Новых фото не найдено");
    return editor();
  }
  if (a === "pick") {
    const option = suggestions[id];
    if (draft.photos.length >= 8) throw Error("До восьми фото на вещь");
    draft.photos.push(option.src);
    if (!draft.url && option.url) draft.url = option.url;
    suggestions = [];
    draft.cover = draft.photos.length - 1;
    draft.cut = option.cut;
    if (!option.cut) {
      const { cut } = await import("./cut.js");
      try {
        draft.cut = await cut(option.src);
      } catch {
        delete draft.cut;
      }
    }
    return editor();
  }
  if (a === "delete")
    return sheet(
      "Удалить вещь?",
      `<p>${esc(draft.name)} исчезнет из гардероба и истории вместе со снимками.</p>`,
      "confirm",
      "Удалить",
    );
  if (a === "photos" || a === "cover" || a === "remove" || a === "cut") {
    if (a === "photos") {
      draft.analyzed = false;
      suggestions = [];
      if (draft.photos.length + files.length > 8)
        throw Error("До восьми фото на вещь");
      for (const file of files) draft.photos.push(await resize(file));
      if (draft.photos.length !== files.length) return editor();
    }
    if (a === "cover") draft.cover = +id;
    if (a === "remove") {
      draft.analyzed = false;
      draft.photos.splice(draft.cover, 1);
      draft.cover = 0;
    }
    const original = a === "cut" && draft.cut;
    delete draft.cut;
    editor();
    if (!original && draft.photos.length) {
      toast("Убираю фон…");
      try {
        await removeBg();
        editor();
      } catch {
        toast("Не удалось убрать фон. Сохранено исходное фото.");
      }
    }
    return;
  }
  if (a === "analyze") {
    if (
      draft.url &&
      !draft.name &&
      !draft.aliases &&
      !draft.photos?.length &&
      draft.sprite == null
    )
      return action("import");
    toast("Анализирую вещь…");
    return analyze();
  }
  if (a === "save") {
    if (draft.url && !draft.name.trim() && draft.sprite == null)
      return action("import");
    if (d.auto && !draft.analyzed && !find(draft.id)) {
      toast("Составляю карту вещи…");
      await analyze(false);
      if (suggestions.length) return;
    }
    if (!draft.name.trim()) throw Error("Укажите название или заполните с ИИ");
    if (draft.url && !/^https?:\/\//i.test(draft.url))
      throw Error("Проверьте ссылку");

    const old = find(draft.id);
    if (old) Object.assign(old, draft);
    else d.items.unshift(draft);
    await save();
  }
}
async function run(command, files) {
  if (command === "shuffle") return suggest();
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  try {
    const [name, id] = command.split(":");
    await action(name, id, files);
  } catch (e) {
    console.error(e);
    toast(e?.message || "Не удалось выполнить действие");
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-a]");
  if (button && (!button.form || button.type !== "submit"))
    run(button.dataset.a);
});
dlg.onsubmit = (e) => {
  e.preventDefault();
  run($("form button[type=submit]").dataset.a);
};
dlg.onchange = (e) => {
  if (e.target.files?.length) run("photos", [...e.target.files]);
  if (e.target.name === "type" && draft.photos?.length)
    run("cover:" + draft.cover);
};
dlg.oncancel = (e) => {
  if (busy) e.preventDefault();
};

let refreshing = false;
async function refresh(force = false) {
  const w = d.weather;
  if (
    refreshing ||
    !w ||
    (!force && (document.hidden || !w.time || Date.now() - w.time < 3600000))
  )
    return;
  refreshing = true;
  try {
    const next = await forecast(w.city);
    if (d.weather !== w) return;
    d.weather = next;
    if (page === "today") render();
    await set(key, d);
    if (force && !dlg.open) toast("Прогноз обновлён");
  } catch {
    if (!dlg.open) toast("Не удалось обновить прогноз");
  } finally {
    refreshing = false;
  }
}
refresh();
document.addEventListener("visibilitychange", () => refresh());
setInterval(refresh, 3600000);
