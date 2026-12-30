import { flipped, mirrored, outlined, oval, toCanvas } from "./sprites.js";

// Side views look right. `legs` are the last rows: standing, then one step; the other step
// of the front and back views is the same one mirrored.
export const FIGURES = {
  pig: {
    skin: "p",
    shadow: 14,
    front: {
      body: mirrored([
        ".....oyY",
        ".....yyY",
        "pp...SRR",
        "pqpyyyyy",
        "qqoooooo",
        ".ppPPppp",
        "pPPppppp",
        "pppijppp",
        "pppJJqqq",
        "pqqpqPrP",
        "qqqppqqq",
        ".qppppSS",
        "..qdqqqq",
        ".pdDdyDD",
        ".pddDDDD",
        "..eddddd",
      ]),
      legs: [["..eqq......qqe..", "...rr......rr..."], ["..eqq......rre..", "...rr..........."]],
    },
    back: {
      body: mirrored([
        ".....oyY",
        ".....yyY",
        "pp...SRR",
        "pppyyyyy",
        "qpoooooo",
        ".ppppppp",
        "pPpppppp",
        "pppppppp",
        "pppppppp",
        "qppppppp",
        "qqpppppp",
        ".qqqqqqq",
        "..qdqqdd",
        ".pddDdDd",
        ".pdddddr",
        "..edddrq",
      ]),
      legs: [["..eqq......qqe..", "...rr......rr..."], ["..eqq......rre..", "...rr..........."]],
    },
    side: {
      body: [
        "......oyyY.......",
        "......yyyYY......",
        "..pp..SRRRR......",
        "..pqyyyyyyyyyy...",
        "..qqooooooooo....",
        "...ppPPPPpppp....",
        "..pPPPpppppppp...",
        "..ppppppppijpp...",
        "..ppppppppJJpqqq.",
        "..pppppppqpppPrP.",
        "..qpppppqqqppqqq.",
        "...qqppppppSS....",
        "....dqqqqqqq.....",
        "qq.pdDDdddDp.....",
        "rqppddppddDp.....",
        ".r.qeedppddq.....",
      ],
      legs: [["....eeqq.eqq.....", ".....rrr..rrr...."], ["...qqeee..eqqq...", "...rr.......rr..."]],
    },
  },
  rooster: {
    skin: "y",
    shadow: 12,
    front: {
      body: mirrored([
        ".....RR",
        "....RRS",
        "....yyY",
        "...yyyy",
        "...jyyy",
        "...JyOO",
        "...yycO",
        "..oyyRR",
        ".aaoyyS",
        "aAaaooy",
        "aAAaaoo",
        "uaAAaaa",
        "uuaaaAA",
        ".uuaaaa",
        "...uuuu",
      ]),
      legs: [["....O....O....", "...OO....OO..."], ["....O.........", "...OO........."]],
    },
    back: {
      body: mirrored([
        ".....RR",
        "....RRS",
        "....yyy",
        "...yyyy",
        "...yyyy",
        "...oyTT",
        "..aoTTt",
        ".aaTTtT",
        "aAaTtTt",
        "aAaTtTt",
        "uaaTtTt",
        "uuaatTt",
        ".uuaaTt",
        "...uuut",
      ]),
      legs: [["....O....O....", "...OO....OO..."], ["....O.........", "...OO........."]],
    },
    side: {
      body: [
        "...........R.R..",
        ".TT.......RRRRR.",
        "TTTT......yyYY..",
        "TtTTT....yyyjy..",
        "tt.tTT...yyyJyOO",
        "TTT.tT..oyyyycO.",
        "TtTTtta.oyyyyRR.",
        "tt.TtaaaooyyoRS.",
        ".ttaaAAaaoooaA..",
        "..taAaaAAaaaaA..",
        "..uaaAAuaAaaaa..",
        "..uuaauuaaaaau..",
        "...uuuaaaaaau...",
        ".....uuuuuu.....",
      ],
      legs: [["......O..O......", "......OO.OO....."], ["....O.....O.....", "....OO....OO...."]],
    },
  },
  cow: {
    skin: "W",
    shadow: 16,
    front: {
      body: mirrored([
        "X.......",
        "Xx......",
        ".xXWWWWW",
        "nnBBBWWW",
        ".nBBBBWW",
        "..BijWWW",
        "..BJJWWW",
        "..nBWWWW",
        "..PPPPPP",
        "..PrrPPP",
        "..qPPPPP",
        "...qqqqq",
        ".wWWWWyY",
        ".wBBWWoy",
        ".wnBBWWW",
        "..wnBwww",
      ]),
      legs: [["..www......www..", "..NNN......NNN.."], ["..www......NNN..", "..NNN..........."]],
    },
    back: {
      body: mirrored([
        "X.......",
        "Xx......",
        ".xXWWWWW",
        "nnWWWBBB",
        ".nWWBBBB",
        "..WWWBBB",
        "..wWWWWW",
        "..wwwwww",
        ".wWWWWWn",
        ".wWBBWWn",
        ".wBBBBWn",
        ".wBBBWWn",
        ".wwBWWWn",
        ".wwWWWNN",
        "..wwwwNN",
      ]),
      legs: [["..www......www..", "..NNN......NNN.."], ["..www......NNN..", "..NNN..........."]],
    },
    side: {
      body: [
        "............X..X....",
        "............Xx.Xx...",
        "...........nWWWWW...",
        "..........nnBBWWW...",
        "...........BBBijW...",
        "..WWWWWWWWWBBBJJWW..",
        ".nWBBBWWWWWBBWWWPPP.",
        ".nBBBBBWWWWWWWWPPrP.",
        "n.BBBBBWWBBwWWWPPPP.",
        "n.WBBBWWBBBBwwwqqq..",
        "n.WWWWWWBBBBWoy.....",
        "N.wWWWWWWBBWWWw.....",
        "..wwwwwwwwwwwww.....",
        "..wwwPPwwwwwww......",
      ],
      legs: [["..ww.wwq..ww.ww.....", "..NN.NN...NN.NN....."], [".ww...ww..ww..ww....", ".NN...NN..NN..NN...."]],
    },
  },
  goat: {
    skin: "L",
    shadow: 14,
    front: {
      body: mirrored([
        "..BB....",
        ".BxnB...",
        "BxnnB...",
        "Bn..xBLL",
        ".n..nBLL",
        "mm..LLLL",
        ".mmLLLLL",
        "..mLijLL",
        "...LJJLL",
        "...lLLLL",
        "....lLmm",
        "....lllm",
        "..LLLlWW",
        ".LLlLLWW",
        ".LLLLLwW",
        ".lLlLLLw",
        "..llllll",
      ]),
      legs: [["...ll......ll...", "...mm......mm..."], ["...ll......mm...", "...mm..........."]],
    },
    back: {
      body: mirrored([
        "..BB....",
        ".BxnB...",
        "BxnnB...",
        "Bn..xBLL",
        ".n..nBLL",
        "mm..LLLL",
        ".mmLLLLL",
        "..mLLLLL",
        "...lLLLL",
        "...lllll",
        "..LLLLWW",
        ".LLLLWWW",
        ".LlLLwWW",
        ".LLLLLwW",
        ".lLlLLLw",
        "..llllll",
      ]),
      legs: [["...ll......ll...", "...mm......mm..."], ["...ll......mm...", "...mm..........."]],
    },
    side: {
      body: [
        "........BBBB.......",
        ".......BxxnnB......",
        ".......Bn..xnLL....",
        ".......Bn..nLLLL...",
        "........nmmmLLLLL..",
        ".L.......mmLLijLL..",
        ".LL.......LLLJJLLL.",
        "..LLLLLLLLLLLLLLLm.",
        "..LLLLLLLLLLLlllll.",
        "..LLlLLLlLLLL.WW...",
        "..LLLLLLLLLlL.Ww...",
        "..lLLlLLlLLLL.w....",
        "..llLLLLLLLll......",
        "...lllllllll.......",
      ],
      legs: [["..ll.ll..ll.ll.....", "..mm.mm..mm.mm....."], [".ll...ll.ll..ll....", ".mm...mm.mm..mm...."]],
    },
  },
};

export const ALERT = [
  ".XXXXX.",
  "XXXRXXX",
  "XXXRXXX",
  "XXXRXXX",
  "XXXXXXX",
  "XXXRXXX",
  ".XXXXX.",
  "..XX...",
  "..X....",
];

/** Draws a figure whose feet stand at the bottom of the cell with this top left corner. */
export function drawFigure(ctx, kind, pose, x, y) {
  const figure = FIGURES[kind];
  const { body, legs } = figure[pose.view];
  const stepping = Math.abs(pose.stride) > 0.35;
  // A side step is the same for both legs; front and back steps change sides.
  const otherLeg = stepping && pose.view !== "side" && pose.stride < 0;
  const key = `${kind}:${pose.view}:${stepping}:${otherLeg}:${pose.blink}:${pose.mirrored}`;
  const sprite = toCanvas(key, () => {
    const step = legs[stepping ? 1 : 0];
    const rows = outlined([...body, ...(otherLeg ? flipped(step) : step)]);
    return pose.mirrored ? flipped(rows) : rows;
  }, pose.blink ? { i: figure.skin, j: figure.skin } : {});

  ctx.fillStyle = "rgba(30, 14, 40, .3)";
  oval(ctx, x + 8, y + 16, figure.shadow, 4);
  // The pig's snout and the animals' heads stick out, so the trunk is centred, not the picture.
  const lean = pose.view === "side" ? (sprite.width - 16) / 2 : 0;
  const left = x + 8 - sprite.width / 2 + (pose.mirrored ? -lean : lean) * 0.5;
  const top = y + 16 - sprite.height - (stepping ? 1 : 0);
  ctx.drawImage(sprite, Math.round(left), top);
  if (pose.alert) ctx.drawImage(toCanvas("alert", () => outlined(ALERT)), x + 9, top - 8);
}
