import { normalize, local, ai } from "./stylist.js";
self.onmessage = async ({ data: { d, types } }) => {
  const change = !!d.look.length;
  const available = d.items.filter((i) => !i.wash);
  const previous = d.look
    .map((id) => available.findIndex((i) => i.id === id) + 1)
    .filter(Boolean);
  let error;
  d.look = local(d, change);
  d.why = d.look.length
    ? "Локальный подбор. Включите ИИ в настройках для персональных советов."
    : "";
  if (available.length && d.smart) {
    try {
      const result = await ai(
        'Подбери один комплект из доступных вещей. Учитывай стиль, гармонию цветов, планы, пожелания, отзывы, частоту ношения и динамику погоды [час,°C,ощущается,м/с,осадки %]. Не выдумывай погоду или вещи. Старайся реже повторяться. Не более одной вещи каждой категории. Если change=true, измени образ по возможности. Если вариантов нет, повтори доступные вещи. Для неполного комплекта выбери хотя бы одну подходящую вещь. Используй только номера id из items. Верни {"ids":[числовые id],"why":"совет до 105 символов, предупреди если чего-то не хватает"}.',
        {
          items: available.map((i, index) => ({
            ...i,
            id: index + 1,
            type: types[i.type],
          })),
          hours: d.weather?.hours,
          plan: d.plan,
          wish: d.wish,
          change,
          previous,
        },
      );
      if (!Array.isArray(result?.ids)) throw new SyntaxError();
      const chosen = result.ids
        .map((id) => available[Number(id) - 1]?.id)
        .filter((id) => id != null);
      const ids = normalize(available, chosen);
      if (!ids.length)
        error = result.ids.length
          ? "Стилист указал вещи вне гардероба."
          : "Стилист не нашёл подходящий комплект.";
      else {
        d.look = ids;
        d.why =
          ids.length !== result.ids.length
            ? "Показаны только доступные и совместимые вещи."
            : typeof result.why === "string" && result.why.trim()
              ? result.why
              : "Комплект подобран ИИ.";
      }
    } catch (e) {
      error =
        e instanceof SyntaxError
          ? "Некорректный формат ответа стилиста."
          : e instanceof TypeError
            ? "Не удалось связаться с сервером."
            : e.message || "Запрос к стилисту не прошёл.";
    }
  }
  if (error)
    d.why = "Локальный подбор по доступности, погоде и частоте ношения.";
  self.postMessage({ look: d.look, why: d.why, error });
};
