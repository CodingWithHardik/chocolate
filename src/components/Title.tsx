// The name in pixels, drawn like the lettering on the cards but taller.
const LETTERS: Record<string, string> = {
  " ": ". . . . . . .",
  "!": "# # # # # . #",
  W: "#...# #...# #...# #.#.# #.#.# ##.## #...#",
  I: "# # # # # # #",
  L: "#.. #.. #.. #.. #.. #.. ###",
  D: "##. #.# #.# #.# #.# #.# ##.",
  C: ".## #.. #.. #.. #.. #.. .##",
  H: "#.# #.# #.# ### #.# #.# #.#",
  O: ".#. #.# #.# #.# #.# #.# .#.",
  A: ".#. #.# #.# ### #.# #.# #.#",
  T: "### .#. .#. .#. .#. .#. .#.",
  E: "### #.. #.. ##. #.. #.. ###",
};

export function Word({ text }: { text: string }) {
  let path = "";
  let at = 0;
  for (const letter of text) {
    const rows = LETTERS[letter].split(" ");
    rows.forEach((row, y) => {
      for (const run of row.matchAll(/#+/g))
        path += `M${at + run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
    });
    at += rows[0].length + 1;
  }
  return (
    <svg
      viewBox={`0 0 ${at - 1} 7`}
      style={{ flexGrow: at - 1 }}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export function Title() {
  return (
    <h1 className="title" aria-label="Wild Chocolate">
      <Word text="WILD" />
      <Word text="CHOCOLATE" />
    </h1>
  );
}
