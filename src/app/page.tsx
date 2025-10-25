"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type GeoResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
};

type Daily = {
  time: string[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  weathercode: number[];
};

type Hourly = {
  time: string[];
  temperature_2m: number[];
  precipitation: number[];
};

type Forecast = {
  timezone: string;
  daily: Daily;
  hourly: Hourly;
};

export default function Page() {
  // ---- 検索・結果状態 -------------------------------------------------------
  const [q, setQ] = useState("Tokyo");
  const [candidates, setCandidates] = useState<GeoResult[]>([]);
  const [selected, setSelected] = useState<GeoResult | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // ---- お気に入り（localStorage永続化） ------------------------------------
  const [favs, setFavs] = useState<GeoResult[]>([]);
  const LS_KEY = "weather_favs_v1";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) setFavs(dedupeById(JSON.parse(raw) as GeoResult[]));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(favs));
    } catch {}
  }, [favs]);

  const isFav = useMemo(
    () => (selected ? favs.some((f) => f.id === selected.id) : false),
    [favs, selected]
  );
  function addFav(place: GeoResult) {
    setFavs((prev) => dedupeById([place, ...prev]).slice(0, 30));
  }
  function removeFav(placeId: number) {
    setFavs((prev) => prev.filter((p) => p.id !== placeId));
  }

  // ---- デバウンス検索（タイプ停止から400msで自動検索） ----------------------
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!q.trim()) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchPlaces(q), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // ---- API: 地名検索 --------------------------------------------------------
  async function searchPlaces(name: string) {
    if (!name.trim()) return;
    setErr(null);
    setCandidates([]);
    setForecast(null);
    setSelected(null);
    try {
      const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
      url.searchParams.set("name", name);
      url.searchParams.set("count", "5");
      url.searchParams.set("language", "ja");
      url.searchParams.set("format", "json");

      const res = await fetch(url.toString());
      const data = await res.json();

      type GeoApiResult = {
        id: number;
        name: string;
        latitude: number;
        longitude: number;
        country: string;
        admin1?: string;
        timezone?: string;
      };

      const list: GeoResult[] = (data?.results ?? []).map(
        (r: GeoApiResult) => ({
          id: r.id,
          name: r.name,
          latitude: r.latitude,
          longitude: r.longitude,
          country: r.country,
          admin1: r.admin1,
          timezone: r.timezone,
        })
      );

      setCandidates(list);
      if (list.length > 0) fetchForecast(list[0]);
    } catch {
      setErr("検索に失敗しました。ネットワークをご確認ください。");
    }
  }

  // ---- API: 予報取得 --------------------------------------------------------
  async function fetchForecast(place: GeoResult) {
    setLoading(true);
    setErr(null);
    setForecast(null);
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", String(place.latitude));
      url.searchParams.set("longitude", String(place.longitude));
      url.searchParams.set("hourly", "temperature_2m,precipitation");
      url.searchParams.set(
        "daily",
        "weathercode,temperature_2m_max,temperature_2m_min"
      );
      url.searchParams.set("timezone", "auto");

      const res = await fetch(url.toString());
      const data = await res.json();
      setForecast({
        timezone: data.timezone,
        daily: data.daily,
        hourly: data.hourly,
      });
      setSelected(place);
    } catch {
      setErr(
        "天気データの取得に失敗しました。時間を置いて再度お試しください。"
      );
    } finally {
      setLoading(false);
    }
  }

  // ---- 現在気温（hourly から近似） -----------------------------------------
  const currentTemp = useMemo(() => {
    if (!forecast) return null;
    const now = new Date();
    const idx = forecast.hourly.time.findIndex((t) => new Date(t) > now);
    const useIdx =
      idx === -1 ? forecast.hourly.time.length - 1 : Math.max(0, idx - 1);
    return Math.round(forecast.hourly.temperature_2m[useIdx]);
  }, [forecast]);

  return (
    <main className="min-h-dvh bg-gradient-to-b from-gray-50 via-white to-gray-100">
      {/* ヘッダー */}
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <h1 className="text-lg font-semibold tracking-tight">
            天気検索<span className="text-gray-400">（Tailwind版）</span>
          </h1>
          <span className="text-xs text-gray-500">Open-Meteo</span>
        </div>
      </header>

      {/* コンテンツ */}
      <div className="mx-auto grid max-w-6xl gap-4 p-4 md:grid-cols-12">
        {/* 左カラム：検索 & お気に入り */}
        <aside className="order-2 md:order-1 md:col-span-4 lg:col-span-3 space-y-4">
          {/* 検索カード */}
          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-base font-semibold">都市を検索</h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (debounceRef.current) clearTimeout(debounceRef.current);
                searchPlaces(q);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tokyo, Kyoto, Osaka…"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none ring-blue-500/20 placeholder:text-gray-400 focus:ring-4"
                aria-label="都市名を入力"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                検索
              </button>
            </form>

            {err && <p className="mt-2 text-sm text-red-600">{err}</p>}

            {/* 候補 */}
            {candidates.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 text-xs text-gray-500">候補</div>
                <div className="flex flex-wrap gap-2">
                  {candidates.map((c) => {
                    const label = [c.name, c.admin1, c.country]
                      .filter(Boolean)
                      .join(", ");
                    const active = selected?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => fetchForecast(c)}
                        title={`${c.latitude.toFixed(2)}, ${c.longitude.toFixed(
                          2
                        )}`}
                        className={[
                          "rounded-full border px-3 py-1.5 text-xs shadow-sm transition",
                          active
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
                        ].join(" ")}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* お気に入りカード */}
          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">⭐ お気に入り</h2>
              {selected && (
                <button
                  onClick={() =>
                    isFav ? removeFav(selected.id) : addFav(selected)
                  }
                  className={[
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                    isFav
                      ? "border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                      : "border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100",
                  ].join(" ")}
                >
                  {isFav ? "★ 解除" : "☆ 追加"}
                </button>
              )}
            </div>

            {favs.length === 0 ? (
              <p className="text-xs sm:text-sm text-gray-500 break-words">
                表示中の都市で「☆
                追加」を押すとここに保存（ブラウザに永続化）されます。
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {favs.map((f) => {
                  const label = [f.name, f.admin1, f.country]
                    .filter(Boolean)
                    .join(", ");
                  const active = selected?.id === f.id;
                  return (
                    <li key={f.id} className="flex items-center gap-1.5">
                      <button
                        onClick={() => fetchForecast(f)}
                        title={`${f.latitude.toFixed(2)}, ${f.longitude.toFixed(
                          2
                        )}`}
                        className={[
                          "rounded-full border px-3 py-1.5 text-xs shadow-sm transition",
                          active
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
                        ].join(" ")}
                      >
                        {label}
                      </button>
                      <button
                        aria-label="お気に入り削除"
                        onClick={() => removeFav(f.id)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-gray-300 text-xs text-gray-500 hover:bg-gray-50"
                        title="削除"
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>

        {/* 右カラム：結果表示 */}
        <section className="order-1 md:order-2 md:col-span-8 lg:col-span-9">
          {/* ヒーローカード */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  {selected ? (
                    <>
                      {selected.name}
                      {selected.admin1 ? `, ${selected.admin1}` : ""}{" "}
                      {selected.country ? `(${selected.country})` : ""}
                    </>
                  ) : (
                    <span className="text-gray-400">
                      都市を選択してください
                    </span>
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 break-words">
                  {forecast
                    ? `タイムゾーン: ${forecast.timezone}`
                    : "Open-Meteo から取得"}
                </p>
              </div>

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 shadow-sm">
                  <span className="size-2 animate-pulse rounded-full bg-blue-500" />
                  読み込み中…
                </div>
              )}
            </div>

            {/* 今日のサマリー */}
            {selected && forecast && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <SummaryCard
                  label="現在"
                  value={currentTemp !== null ? `${currentTemp}°C` : "--"}
                />
                <SummaryCard
                  label="今日の最高"
                  value={`${Math.round(
                    forecast.daily.temperature_2m_max[0]
                  )}°C`}
                />
                <SummaryCard
                  label="今日の最低"
                  value={`${Math.round(
                    forecast.daily.temperature_2m_min[0]
                  )}°C`}
                />
                <SummaryCard
                  label="天気"
                  value={`${wmoToEmoji(
                    forecast.daily.weathercode[0]
                  )} ${wmoToText(forecast.daily.weathercode[0])}`}
                />
              </div>
            )}
          </div>

          {/* 週間予報カード */}
          {selected && forecast && (
            <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-base font-semibold">週間予報</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
                {forecast.daily.time.map((iso, i) => (
                  <div
                    key={iso}
                    className="rounded-xl border border-gray-200 bg-white p-3 text-center shadow-sm"
                  >
                    <div className="text-sm font-semibold text-gray-700">
                      {formatDay(iso)}
                    </div>
                    <div className="my-1 text-2xl">
                      {wmoToEmoji(forecast.daily.weathercode[i])}
                    </div>
                    <div className="text-xs text-gray-500">
                      {wmoToText(forecast.daily.weathercode[i])}
                    </div>
                    <div className="mt-2 text-sm">
                      <span className="font-semibold">
                        {Math.round(forecast.daily.temperature_2m_max[i])}°C
                      </span>{" "}
                      <span className="text-gray-400">/</span>{" "}
                      <span className="text-gray-500">
                        {Math.round(forecast.daily.temperature_2m_min[i])}°C
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && !selected && (
            <div className="mt-4 rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
              都市を検索して、候補から選択してください。
            </div>
          )}
        </section>
      </div>

      {/* フッター */}
      <footer className="mx-auto max-w-6xl px-4 pb-6 pt-2 text-center text-xs text-gray-500">
        Data: Open-Meteo.com / Open-Meteo Geocoding
      </footer>
    </main>
  );
}

/* -------------------------- UI Parts -------------------------- */

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-gray-500">
        {label}
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

/* -------------------------- utils -------------------------- */

function dedupeById<T extends { id: number }>(arr: T[]): T[] {
  const seen = new Set<number>();
  const out: T[] = [];
  for (const item of arr) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

function formatDay(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "numeric",
    day: "numeric",
    weekday: "short",
  });
}

function wmoToEmoji(code: number) {
  if (code === 0) return "☀️";
  if ([1].includes(code)) return "🌤️";
  if ([2].includes(code)) return "⛅";
  if ([3].includes(code)) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65].includes(code)) return "🌧️";
  if ([66, 67].includes(code)) return "🌧️❄️";
  if ([71, 73, 75, 77].includes(code)) return "❄️";
  if ([80, 81, 82].includes(code)) return "🌧️";
  if ([85, 86].includes(code)) return "🌨️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "🌡️";
}

function wmoToText(code: number) {
  const map: Record<number, string> = {
    0: "快晴",
    1: "ほぼ快晴",
    2: "一部曇り",
    3: "曇り",
    45: "霧",
    48: "霧（着氷）",
    51: "霧雨（弱）",
    53: "霧雨（中）",
    55: "霧雨（強）",
    56: "着氷性霧雨（弱）",
    57: "着氷性霧雨（強）",
    61: "雨（弱）",
    63: "雨（中）",
    65: "雨（強）",
    66: "着氷性雨（弱）",
    67: "着氷性雨（強）",
    71: "雪（弱）",
    73: "雪（中）",
    75: "雪（強）",
    77: "雪粒",
    80: "にわか雨（弱）",
    81: "にわか雨（中）",
    82: "にわか雨（強）",
    85: "にわか雪（弱）",
    86: "にわか雪（強）",
    95: "雷雨（弱〜中）",
    96: "雷雨（ひょう少し）",
    99: "雷雨（ひょう多い）",
  };
  return map[code] ?? `コード ${code}`;
}
