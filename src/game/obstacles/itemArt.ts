// Pictures of the good habits and setbacks. Good habits come in a round
// token, setbacks on a square tile, so shape tells them apart as well as color

// Colors per pixel, row by row; null is clear
export type ItemArt = (string | null)[][];
export type ItemStyle = "pickup" | "high" | "setback";

const PALETTE: Record<string, string> = {
  k: "#1d1512",
  d: "#495057",
  g: "#adb5bd",
  e: "#dee2e6",
  w: "#ffffff",
  r: "#fa5252",
  o: "#ff922b",
  y: "#ffd43b",
  G: "#2f9e44",
  b: "#4dabf7",
  B: "#1864ab",
  p: "#b197fc",
  P: "#7950f2",
  s: "#f1c27d",
  S: "#c68642",
  n: "#5c3a1a",
};

const ICONS: Record<string, string[]> = {
  "Regular Run": [
    "..d......d..",
    "rrdrrrrrrdrr",
    "rrrrrrrrrrrr",
    "wwwwwwwwwwww",
    "wwwwwwwwwGGw",
    "wwwwwwwwGGww",
    "wGGwwwwGGwww",
    "wwGGwwGGwwww",
    "wwwGGGGwwwww",
    "wwwwGGwwwwww",
    "wwwwwwwwwwww",
  ],
  "Social Run": [
    "..nnn....yyy..",
    "..sss....SSS..",
    "..sss....SSS..",
    "...s......S...",
    ".rrrrr..bbbbb.",
    "rrrrrrrbbbbbbb",
    "rsrrrsrbSbbbSb",
    "rsrrrsrbSbbbSb",
    "..BBB....ddd..",
    "..B.B....d.d..",
  ],
  "Long Run": [
    ".........rrr..",
    "........rrrrr.",
    "........rrwrr.",
    "........rrrrr.",
    ".........rrr..",
    "..........r...",
    ".....yyyyyy...",
    "..yyyy........",
    "..yy..........",
    "...yyyyyyy....",
    ".........yyy..",
    ".....yyyyyy...",
    "yyyyyy........",
  ],
  "Turbo Tuesday": [
    ".....yyyyy",
    "....yyyyy.",
    "...yyyyy..",
    "..yyyyy...",
    ".yyyyyyyy.",
    "yyyyyyyy..",
    "...yyyy...",
    "..yyyy....",
    "..yyy.....",
    ".yyy......",
    ".yy.......",
    ".y........",
  ],
  "Rest Day": [
    "...yyyy...www.",
    "..yyy.......w.",
    ".yyy.......w..",
    ".yyy......www.",
    "yyyy..........",
    "yyyy..........",
    "yyyyy.......y.",
    ".yyyyy....yyy.",
    ".yyyyyyyyyyy..",
    "..yyyyyyyyy...",
    "....yyyyy.....",
  ],
  "Good Shoes": [
    "rr............",
    "rrrr..rr......",
    "rrrrrrwrr.....",
    "rrrrrrrwrr....",
    "rrrwrrrrrrrr..",
    "rrrrwrrrrrrrr.",
    "rrrrrrrrrrrrrr",
    "wwwwwwwwwwwwww",
    ".wwwwwwwwwwww.",
  ],
  "Warm-up": [
    "s...nnn...s",
    "ss..sss..ss",
    ".s..sss..s.",
    ".rr..s..rr.",
    "..rrrrrrr..",
    "....rrr....",
    "....rrr....",
    "...BBBBB...",
    "...BB.BB...",
    "..ss...ss..",
    "..s.....s..",
    ".ww.....ww.",
  ],
  "Water Stop": [
    "....b....",
    "....b....",
    "...bbb...",
    "..bbbbb..",
    "..bbbbb..",
    ".bbbbbbb.",
    ".bwbbbbb.",
    "bbwbbbbbb",
    "bbwbbbbbb",
    "bbbwbbbbb",
    ".bbbbbbb.",
    "..bbbbb..",
  ],
  "Trail Shoes": [
    "oo............",
    "oooo..oo......",
    "ooooooyoo.....",
    "oooooooyoo....",
    "oooyoooooooo..",
    "ooooyoooooooo.",
    "oooooooooooooo",
    "dddddddddddddd",
    "dd.dd.dd.dd.dd",
  ],
  "Short Steps": [
    ".......www.",
    "......wwwww",
    "......wwwww",
    ".www..wwwww",
    "wwwww..www.",
    "wwwww......",
    "wwwww..www.",
    ".www...www.",
    "...........",
    ".www.......",
    ".www.......",
  ],
  "Look Ahead": [
    "....wwwwww....",
    "..wwwbbbbwww..",
    ".wwwbbkkbbwww.",
    "wwwwbkkwkbwwww",
    "wwwwbkkkkbwwww",
    ".wwwbbkkbbwww.",
    "..wwwbbbbwww..",
    "....wwwwww....",
  ],
  "Carry Water": [
    "...dd...",
    "..dddd..",
    "..eeee..",
    ".bbbbbb.",
    "bbwbbbbb",
    "bbwbbbbb",
    "bbwbbbbb",
    "yyyyyyyy",
    "yyyyyyyy",
    "bbbbbbbb",
    "bbbbbbbb",
    ".bbbbbb.",
  ],

  "No Sleep": [
    ".yy......yy.",
    "yyyy.kk.yyyy",
    "yy.eeeeee.yy",
    "..ewwwwwwe..",
    ".ewwwkwwwwe.",
    ".ewwwkwwwwe.",
    ".ewwwkwwwwe.",
    ".ewwwkkkwwe.",
    ".ewwwwwwwwe.",
    "..ewwwwwwe..",
    "...eeeeee...",
    "..ee....ee..",
  ],
  "No Food": [
    "g.g..eeeeee...",
    "g.g.ewwwwwwe..",
    "ggg.wwggggww..",
    ".g.ewgwwwwgwe.",
    ".g.ewgwwwwgwe.",
    ".g.ewgwwwwgwe.",
    ".g.ewgwwwwgwe.",
    ".g..wwggggww..",
    ".g..ewwwwwwe..",
    ".g...eeeeee...",
  ],
  "No Water": [
    "...dd...",
    "..dddd..",
    "..eeee..",
    ".e....e.",
    "e......e",
    "e.k..k.e",
    "e......e",
    "e..kk..e",
    "e.k..k.e",
    "e......e",
    "ebbbbbbe",
    ".eeeeee.",
  ],
  "Overdoing It": [
    ".....o....",
    "....oo....",
    "...ooo..o.",
    "..oooo.oo.",
    ".ooooooooo",
    ".ooyyooooo",
    "oooyyyoooo",
    "ooyyyyyooo",
    "ooyywyyooo",
    ".oyywwyoo.",
    "..oyywyo..",
  ],
  "Injury": [
    ".........sss..",
    "........sssss.",
    ".......sssssss",
    "......wwssssss",
    ".....wwwwsssS.",
    "....wwSwwwSS..",
    "...wwwwSww....",
    "..sswwwww.....",
    ".ssssswww.....",
    "ssssssSw......",
    "sssssSS.......",
    ".sssSS........",
    "..sSS.........",
  ],
  "Bad Weather": [
    ".....eeee.....",
    "...eeeeeee....",
    "..eeeeeeeeee..",
    ".eeeeeeeeeeee.",
    "eeeeeeeeeeeeee",
    ".gggggggggggg.",
    "..............",
    "..b..b..b..b..",
    ".bb.bb.bb.bb..",
    "..............",
    "b..b..b..b....",
    "b..b..b..b....",
  ],
  "No Run": [
    "..pppp..pppp..",
    ".pppppppppppp.",
    ".pppppPPppppp.",
    ".pppppPPppppp.",
    "pp.ppppppppp.p",
    "ppPPPPPPPPPPpp",
    "pppppppppppppp",
    "pppppppppppppp",
    "PPPPPPPPPPPPPP",
    ".nn........nn.",
  ],
  "Wrong Shoes": [
    ".yyyy...yyyy.",
    "yyyyyy.yyyyyy",
    "yyBByy.yyBByy",
    "yByyBy.yByyBy",
    "ByyyyB.ByyyyB",
    "yyyyyy.yyyyyy",
    ".yyyy...yyyy.",
    ".yyyy...yyyy.",
    ".yyyy...yyyy.",
    ".yyyy...yyyy.",
    "..yy.....yy..",
  ],
};

const outline = "#12151d";
const STYLES: Record<
  ItemStyle,
  { size: number; isRound: boolean; rim: string; fill: string; shade: string }
> = {
  pickup: {
    size: 22,
    isRound: true,
    rim: "#8ce99a",
    fill: "#2b8a3e",
    shade: "#1f6b2e",
  },
  // Gold, because reaching these takes a held jump and gives more
  high: {
    size: 22,
    isRound: true,
    rim: "#ffd43b",
    fill: "#a86b00",
    shade: "#7d4f00",
  },
  setback: {
    size: 18,
    isRound: false,
    rim: "#ff8787",
    fill: "#b02525",
    shade: "#7d1414",
  },
};

// How far a pixel is inside the token's edge; 0 or less is outside
function getDepth(x: number, y: number, size: number, isRound: boolean) {
  const middle = (size - 1) / 2;
  if (isRound) {
    return Math.floor(
      size / 2 + 0.4 - Math.hypot(x - middle, y - middle),
    );
  }
  const isCorner = (x === 0 || x === size - 1) && (y === 0 || y === size - 1);
  return isCorner ? 0 : Math.min(x, y, size - 1 - x, size - 1 - y) + 1;
}

export function drawItem(name: string, style: ItemStyle): ItemArt {
  const { size, isRound, rim, fill, shade } = STYLES[style];
  const art: ItemArt = Array.from(
    { length: size },
    (_, y) =>
      Array.from({ length: size }, (_, x) => {
        const depth = getDepth(x, y, size, isRound);
        if (depth <= 0) {
          return null;
        }
        return depth === 1
          ? outline
          : depth === 2
          ? rim
          : y > size * 0.68
          ? shade
          : fill;
      }),
  );

  const rows = ICONS[name] ?? ICONS["Regular Run"];
  const width = Math.max(...rows.map((row) => row.length));
  const left = Math.floor((size - width) / 2);
  const top = Math.floor((size - rows.length) / 2);
  const isFilled = (x: number, y: number) => Boolean(PALETTE[rows[y]?.[x]]);

  // The picture, with a dark line around it to stand out
  for (let y = -1; y <= rows.length; y++) {
    for (let x = -1; x <= width; x++) {
      const isEdge = !isFilled(x, y) &&
        (isFilled(x - 1, y) || isFilled(x + 1, y) ||
          isFilled(x, y - 1) || isFilled(x, y + 1));
      const isInside = getDepth(left + x, top + y, size, isRound) > 1;
      if (isFilled(x, y)) {
        art[top + y][left + x] = PALETTE[rows[y][x]];
      } else if (isEdge && isInside) {
        art[top + y][left + x] = outline;
      }
    }
  }
  return art;
}

export const ITEM_NAMES = Object.keys(ICONS);
