export function Figure({ kind }: { kind?: string }) {
  if (!kind) return null;
  const tool = [
    "M35 60h52v15H35z M60 60V23m-12 12 12-12 12 12",
    "M59 17v66m-33-33h66m-66 0 9-8m-9 8 9 8m57-8-9-8m9 8-9 8m-24-41-7 9m7-9 7 9m-7 57-7-9m7 9 7-9",
    "M32 67a32 32 0 1 1 46 9m0-14v15h15",
    "M30 66V34h34v32zm38-36 20-17m-14 0h14v14",
    "M86 50a26 26 0 1 1-52 0 26 26 0 1 1 52 0z",
    "M30 73l58-45m-58 42v7h6m46-49h7v7",
  ];
  const texts = [
    "Добавить цилиндр",
    "Повернуть по X на 90°",
    "Переместить по Z на 12",
  ];
  return (
    <svg
      role="img"
      aria-label={
        kind === "robot"
          ? "Модель робота с деталями 1, 2 и 3"
          : kind === "blocks"
            ? "Программа с тремя командами"
            : kind.startsWith("tool")
              ? "Пиктограмма инструмента"
              : "Объект до и после преобразования"
      }
      viewBox={kind.startsWith("tool") ? "0 0 120 100" : "0 0 300 124"}
      style={{
        width: kind.startsWith("tool") ? 90 : 300,
        maxWidth: "100%",
        background: "#f7f5fb",
        borderRadius: 8,
      }}
    >
      {kind === "robot" ? (
        <g stroke="#604396" fill="#d4c2ef">
          <circle cx="106" cy="28" r="19" />
          <path d="m81 59 13-10h49l-12 10z M81 59h50v40H81z M131 59l12-10v40l-12 10z" />
          <path d="M140 64h37v13h-37z" />
          <ellipse cx="177" cy="70.5" rx="4" ry="6.5" />
          {[
            [128, 23],
            [58, 85],
            [190, 76],
          ].map(([x, y], i) => (
            <text
              key={i}
              x={x}
              y={y}
              fill="#301658"
              stroke="none"
              fontSize="18"
            >
              {i + 1}
            </text>
          ))}
        </g>
      ) : kind === "blocks" ? (
        texts.map((t, i) => (
          <g key={t}>
            <rect
              x="14"
              y={8 + 36 * i}
              width="270"
              height="32"
              rx="6"
              fill={["#7752b3", "#295b99", "#32716a"][i]}
            />
            <text x="25" y={29 + 36 * i} fill="white" fontSize="15">
              {t}
            </text>
          </g>
        ))
      ) : kind.startsWith("tool") ? (
        <path
          d={tool[Number(kind.slice(4))]}
          stroke="#6240a2"
          strokeWidth="3.5"
          fill="none"
        />
      ) : (
        <g fill="#8658c0">
          <text x="25" y="23" fontSize="13">
            До
          </text>
          <text x="168" y="23" fontSize="13">
            После
          </text>
          <path d="M116 64h27m-8-7 8 7-8 7" fill="none" stroke="#69626f" />
          <rect x="27" y="55" width="42" height="21" />
          <g transform={kind === "change2" ? "rotate(45 198 65)" : undefined}>
            <rect
              x={kind === "change1" ? 222 : 176}
              y={kind === "change1" ? 80 : 55}
              width={kind === "change0" ? 70 : 42}
              height={kind === "change0" ? 35 : 21}
            />
          </g>
        </g>
      )}
    </svg>
  );
}
