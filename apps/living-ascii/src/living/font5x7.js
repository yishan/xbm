// Vendored from living-ascii by Yusen — https://github.com/yusen-dev/living-ascii
// Copyright (c) 2026 Yusen. MIT License (full text in apps/living-ascii/THIRD_PARTY_LICENSE).
// Modified for apps/living-ascii: see the "xbm:" comments.
// 5×7 bitmap glyphs for cells with no clear direction (gaps, undergrowth),
// darkest → brightest. Hand-drawn so they stay crisp at this size, where a
// browser font would blur. Rows are top-down; the last column and bottom row
// are blank as letter spacing.
export const CELL_W = 5, CELL_H = 7;

export const RAMP = ' .:-+=o*#@';

export const G = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '.....'],
  ':': ['.....', '.....', '..#..', '.....', '.....', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '+': ['.....', '.....', '..#..', '.###.', '..#..', '.....', '.....'],
  '=': ['.....', '.....', '.###.', '.....', '.###.', '.....', '.....'],
  'o': ['.....', '.....', '..##.', '.#..#', '.#..#', '..##.', '.....'],
  '*': ['.....', '..#..', '#.#.#', '.###.', '#.#.#', '..#..', '.....'],
  '#': ['.....', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.....'],
  '@': ['..##.', '.#..#', '.#.##', '.#.##', '.#...', '..###', '.....'],
};
