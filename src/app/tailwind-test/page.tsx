// src/app/tailwind-test/page.tsx
export default function TailwindTest() {
  return (
    <main className="min-h-dvh grid place-items-center bg-gray-50 p-6">
      <div className="w-full max-w-xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          ✅ Tailwind is working!
        </h1>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-gray-600">
            これは{" "}
            <code className="font-mono">bg-white / rounded-xl / shadow-sm</code>{" "}
            などの クラスが効いているカードです。
          </p>
          <button
            className="rounded-lg bg-blue-600 px-4 py-2 text-white
                            hover:bg-blue-800 transition-colors"
          >
            はっきり色変化
          </button>
          <button
            className="rounded-lg bg-emerald-500 px-4 py-2 text-white shadow
                   hover:bg-emerald-700 hover:shadow-lg
                   hover:ring-2 hover:ring-emerald-300 hover:ring-offset-2
                   transition-all"
          >
            リング&影で分かりやすく
          </button>
          <button
            className="rounded-lg bg-purple-600 px-4 py-2 text-white
                   hover:bg-purple-800 hover:scale-105 hover:brightness-110
                   transition-transform transition-colors duration-150"
          >
            ちょい拡大＋明るさUP
          </button>
          <button
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-gray-800
                   hover:border-blue-600 hover:text-blue-700 hover:bg-blue-50
                   transition-colors"
          >
            枠線＆文字色で強調
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="h-10 rounded bg-red-500"></div>
          <div className="h-10 rounded bg-green-500"></div>
          <div className="h-10 rounded bg-blue-500"></div>
          <div className="h-10 rounded bg-yellow-500"></div>
        </div>

        <p className="text-sm text-gray-500">
          画面幅を縮めて、グリッドが{" "}
          <code className="font-mono">sm:grid-cols-4 → grid-cols-2</code>{" "}
          に変わるかもチェック。
        </p>
      </div>
    </main>
  );
}
