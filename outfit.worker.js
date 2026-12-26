import { normalize, local, ai } from "./stylist.js";
self.onmessage = async ({ data: { d, types } }) => {
  const change = !!d.look.length;
  const available = d.items.filter((i) => !i.wash);
  const previous = d.look;
  d.look = local(d, change);
  d.why = d.look.length
    ? "Локальный подбор. Включите ИИ в настройках для персональных советов."
    : "";
  if (available.length && d.smart) {
    try {
      const result = await ai(
        'Подбери один комплект из доступных вещей. Учитывай стиль, гармонию цветов, планы, пожелания, отзывы, частоту ношения и динамику погоды [час,°C,ощущается,м/с,осадки %]. Не выдумывай погоду или вещи. Старайся реже повторяться. Не более одной вещи каждой категории. Если change=true, измени образ. Верни {"ids":[числовые id],"why":"совет до 105 символов, предупреди если чего-то не хватает"}.',
        {
          items: available.map((i) => ({
            ...i,
            type: types[i.type],
          })),
          hours: d.weather?.hours,
          plan: d.plan,
          wish: d.wish,
          change,
          previous,
        },
      );
      const ids = normalize(available, result.ids);
      if (
        !ids.length ||
        ids.length !== result.ids.length ||
        typeof result.why !== "string"
      )
        throw Error();
      d.look = ids;
      d.why = result.why;
    } catch {
      d.why = "ИИ недоступен. Показываю локальный подбор без анализа стиля.";
    }
  }
  self.postMessage({ look: d.look, why: d.why });
};
