// 6-Axis Deterministic Kociemba Two-Phase Rubik's Cube Solver (Cycle 1)
// Node 22 erasable TypeScript, zero external dependencies, deterministic node-count budgeting (no clock reads).

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const FACES = 'URFDLB';
const [URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB] = [0, 1, 2, 3, 4, 5, 6, 7];
const [UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const fIdx = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [fIdx('U', 9), fIdx('R', 1), fIdx('F', 3)],
  [fIdx('U', 7), fIdx('F', 1), fIdx('L', 3)],
  [fIdx('U', 1), fIdx('L', 1), fIdx('B', 3)],
  [fIdx('U', 3), fIdx('B', 1), fIdx('R', 3)],
  [fIdx('D', 3), fIdx('F', 9), fIdx('R', 7)],
  [fIdx('D', 1), fIdx('L', 9), fIdx('F', 7)],
  [fIdx('D', 7), fIdx('B', 9), fIdx('L', 7)],
  [fIdx('D', 9), fIdx('R', 9), fIdx('B', 7)],
];
const EDGE_FACELET = [
  [fIdx('U', 6), fIdx('R', 2)],
  [fIdx('U', 8), fIdx('F', 2)],
  [fIdx('U', 4), fIdx('L', 2)],
  [fIdx('U', 2), fIdx('B', 2)],
  [fIdx('D', 6), fIdx('R', 8)],
  [fIdx('D', 2), fIdx('F', 8)],
  [fIdx('D', 4), fIdx('L', 8)],
  [fIdx('D', 8), fIdx('B', 8)],
  [fIdx('F', 6), fIdx('R', 4)],
  [fIdx('F', 4), fIdx('L', 6)],
  [fIdx('B', 6), fIdx('L', 4)],
  [fIdx('B', 4), fIdx('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export const BASIC = [
  { cp: [UBR, URF, UFL, ULB, DFR, DLF, DBL, DRB], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UB, UR, UF, UL, DR, DF, DL, DB, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [DFR, UFL, ULB, URF, DRB, DLF, DBL, UBR], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [FR, UF, UL, UB, BR, DF, DL, DB, DR, FL, BL, UR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [UFL, DLF, ULB, UBR, URF, DFR, DBL, DRB], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [UR, FL, UL, UB, DR, FR, DL, DB, UF, DF, BL, BR], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [URF, UFL, ULB, UBR, DLF, DBL, DRB, DFR], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UR, UF, UL, UB, DF, DL, DB, DR, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, ULB, DBL, UBR, DFR, UFL, DLF, DRB], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [UR, UF, BL, UB, DR, DF, FL, DB, FR, UL, DL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, UFL, UBR, DRB, DFR, DLF, ULB, DBL], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [UR, UF, UL, BR, DR, DF, DL, BL, FR, FL, UB, DB], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

export class Cube {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];

  constructor(o?: { cp: number[]; co: number[]; ep: number[]; eo: number[] }) {
    this.cp = o ? o.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = o ? o.co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = o ? o.ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = o ? o.eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone(): Cube {
    return new Cube(this);
  }

  cornerMultiply(m: { cp: number[]; co: number[] }): this {
    const cp = new Array<number>(8);
    const co = new Array<number>(8);
    for (let to = 0; to < 8; to++) {
      const from = m.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + m.co[to]) % 3;
    }
    this.cp = cp;
    this.co = co;
    return this;
  }

  edgeMultiply(m: { ep: number[]; eo: number[] }): this {
    const ep = new Array<number>(12);
    const eo = new Array<number>(12);
    for (let to = 0; to < 12; to++) {
      const from = m.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + m.eo[to]) % 2;
    }
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  turn(m: number): this {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }

  apply(moves: number[]): this {
    for (const m of moves) this.turn(m);
    return this;
  }

  invert(): Cube {
    const inv = new Cube();
    for (let i = 0; i < 8; i++) {
      const p = this.cp[i];
      inv.cp[p] = i;
      inv.co[p] = (3 - this.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      const p = this.ep[i];
      inv.ep[p] = i;
      inv.eo[p] = this.eo[i];
    }
    return inv;
  }

  isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  toFacelets(): string {
    const out = new Array<string>(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
    }
    return out.join('');
  }

  static fromFacelets(s: string): Cube | null {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set<number>();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
      const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j;
      c.co[i] = ori;
    }
    const seenE = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]];
      const b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) {
        j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
        o = 1;
      }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j;
      c.eo[i] = o;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

export const moveName = (m: number): string => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// ---------------------------------------------------------------- 3D facelet geometry & S_URF3

// Map each of the 54 facelet positions to (faceNormal, cubiePos3D) in integer coords:
// Right-handed: R=+x, U=+y, F=+z, L=-x, D=-y, B=-z.
function buildFaceletCoords(): Array<[number, number, number, number, number, number]> {
  const coords: Array<[number, number, number, number, number, number]> = new Array(54);
  const basis: Array<{ n: [number, number, number]; right: [number, number, number]; down: [number, number, number] }> = [
    { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },   // U: F at bottom (+z), R at right (+x)
    { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] }, // R: U up (-down=+y), B right (-z)
    { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },  // F: U up (+y), R right (+x)
    { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] }, // D: F at top (-down=+z), R at right (+x)
    { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] }, // L: U up (+y), F right (+z)
    { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] } // B: U up (+y), L right (-x)
  ];
  for (let f = 0; f < 6; f++) {
    const { n, right, down } = basis[f];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const dr = r - 1;
        const dc = c - 1;
        coords[f * 9 + r * 3 + c] = [
          n[0], n[1], n[2],
          n[0] + dc * right[0] + dr * down[0],
          n[1] + dc * right[1] + dr * down[1],
          n[2] + dc * right[2] + dr * down[2],
        ];
      }
    }
  }
  return coords;
}

const FACELET_COORDS = buildFaceletCoords();

function makeFaceletSym(transform: (x: number, y: number, z: number) => [number, number, number]): {
  perm: Int8Array;
  colorMap: Record<string, string>;
  faceMap: Int8Array;
} {
  const key = (a: number, b: number, c: number, d: number, e: number, f: number) => `${a},${b},${c},${d},${e},${f}`;
  const lookup = new Map<string, number>();
  for (let i = 0; i < 54; i++) {
    const v = FACELET_COORDS[i];
    lookup.set(key(v[0], v[1], v[2], v[3], v[4], v[5]), i);
  }
  const perm = new Int8Array(54);
  for (let i = 0; i < 54; i++) {
    const [nx, ny, nz, px, py, pz] = FACELET_COORDS[i];
    const [tnx, tny, tnz] = transform(nx, ny, nz);
    const [tpx, tpy, tpz] = transform(px, py, pz);
    const dst = lookup.get(key(tnx, tny, tnz, tpx, tpy, tpz));
    if (dst === undefined) throw new Error('Invalid 3D symmetry transform');
    perm[i] = dst; // facelet i moves to position dst
  }
  const faceMap = new Int8Array(6);
  const colorMap: Record<string, string> = {};
  for (let f = 0; f < 6; f++) {
    const dstFace = (perm[f * 9 + 4] / 9) | 0;
    faceMap[f] = dstFace;
    colorMap[FACES[f]] = FACES[dstFace];
  }
  return { perm, colorMap, faceMap };
}

// S_URF3: (x, y, z) -> (y, z, x) maps U(0,1,0)->R(1,0,0)->F(0,0,1)->U, D->L->B->D.
const SYM_URF = makeFaceletSym((x, y, z) => [y, z, x]);

// Apply S_URF3^k conjugation: S^k * cube * S^-k
export function conjugateURF(cube: Cube, k: number): Cube {
  const step = ((k % 3) + 3) % 3;
  if (step === 0) return cube.clone();
  let s = cube.toFacelets();
  for (let t = 0; t < step; t++) {
    const out = new Array<string>(54);
    for (let i = 0; i < 54; i++) {
      out[SYM_URF.perm[i]] = SYM_URF.colorMap[s[i]];
    }
    s = out.join('');
  }
  const res = Cube.fromFacelets(s);
  if (res === null) throw new Error('conjugateURF produced invalid cube');
  return res;
}

// Move un-conjugation: if frame f has solution move m, what is S_URF3^-axis * m * S_URF3^axis?
// Under S_URF3: face f moves to SYM_URF.faceMap[f]. Since S_URF3 is a proper rotation, power is preserved.
const INV_FACE_URF = (() => {
  const f1 = new Int8Array(6);
  for (let f = 0; f < 6; f++) f1[SYM_URF.faceMap[f]] = f;
  const f2 = new Int8Array(6);
  for (let f = 0; f < 6; f++) f2[f] = f1[f1[f]];
  return [new Int8Array([0, 1, 2, 3, 4, 5]), f1, f2];
})();

export function mapMovesBack(moves: number[], frame: number): number[] {
  const axis = frame >> 1;
  const isInv = (frame & 1) !== 0;
  const faceUnmap = INV_FACE_URF[axis];
  const out = new Array<number>(moves.length);
  if (isInv) {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[moves.length - 1 - i];
      const face = faceUnmap[(m / 3) | 0];
      const pow = 2 - (m % 3);
      out[i] = face * 3 + pow;
    }
  } else {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const face = faceUnmap[(m / 3) | 0];
      out[i] = face * 3 + (m % 3);
    }
  }
  return out;
}

// Simplify adjacent same-face moves and commuting opposite-face cancellations
export function simplifyMoves(moves: number[]): number[] {
  const buf = moves.slice();
  let changed = true;
  while (changed) {
    changed = false;
    // Canonicalize opposite faces: U before D, R before L, F before B (face 3,4,5 before 0,1,2)
    for (let i = 0; i + 1 < buf.length; i++) {
      const f1 = (buf[i] / 3) | 0;
      const f2 = (buf[i + 1] / 3) | 0;
      if (f1 === f2) {
        const p = (buf[i] % 3 + 1 + buf[i + 1] % 3 + 1) % 4;
        if (p === 0) {
          buf.splice(i, 2);
        } else {
          buf.splice(i, 2, f1 * 3 + (p - 1));
        }
        changed = true;
        break;
      }
      if (f1 === f2 + 3) {
        const tmp = buf[i];
        buf[i] = buf[i + 1];
        buf[i + 1] = tmp;
        changed = true;
        break;
      }
    }
  }
  return buf;
}

// ---------------------------------------------------------------- Coordinates & Tables

const Cnk = (n: number, k: number): number => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
};
const factorial = (n: number): number => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};
const rotateLeft = (a: number[], l: number, r: number): void => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};
const rotateRight = (a: number[], l: number, r: number): void => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

function permutationIndex(corners: boolean, start: number, end: number, fromEnd = false) {
  const maxOur = end - start;
  const maxB = factorial(maxOur + 1);
  const maxAll = corners ? 7 : 11;
  const name = corners ? 'cp' : 'ep';
  const our = new Array<number>(maxOur + 1).fill(0);
  return {
    set(cube: Cube, index: number): Cube {
      for (let i = 0; i <= maxOur; i++) our[i] = i + start;
      let b = index % maxB;
      let a = (index / maxB) | 0;
      const perm = cube[name];
      for (let i = 0; i <= maxAll; i++) perm[i] = -1;
      for (let j = 1; j <= maxOur; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k > 0) {
          rotateRight(our, 0, j);
          k--;
        }
      }
      let x = maxOur;
      if (fromEnd) {
        for (let j = 0; j <= maxAll; j++) {
          const c = Cnk(maxAll - j, x + 1);
          if (a - c >= 0) {
            perm[j] = our[maxOur - x];
            a -= c;
            x--;
          }
        }
      } else {
        for (let j = maxAll; j >= 0; j--) {
          const c = Cnk(j, x + 1);
          if (a - c >= 0) {
            perm[j] = our[x];
            a -= c;
            x--;
          }
        }
      }
      return cube;
    },
    get(cube: Cube): number {
      const perm = cube[name];
      for (let i = 0; i <= maxOur; i++) our[i] = -1;
      let a = 0;
      let b = 0;
      let x = 0;
      if (fromEnd) {
        for (let j = maxAll; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(maxAll - j, x + 1);
            our[maxOur - x] = perm[j];
            x++;
          }
        }
      } else {
        for (let j = 0; j <= maxAll; j++) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(j, x + 1);
            our[x] = perm[j];
            x++;
          }
        }
      }
      for (let j = maxOur; j >= 0; j--) {
        let k = 0;
        while (our[j] !== start + j) {
          rotateLeft(our, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      return a * maxB + b;
    },
  };
}

const COORD = {
  twist: {
    set(cube: Cube, twist: number): Cube {
      let parity = 0;
      for (let i = 6; i >= 0; i--) {
        const ori = twist % 3;
        twist = (twist / 3) | 0;
        cube.co[i] = ori;
        parity += ori;
      }
      cube.co[7] = (3 - (parity % 3)) % 3;
      return cube;
    },
    get(cube: Cube): number {
      let v = 0;
      for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i];
      return v;
    },
  },
  flip: {
    set(cube: Cube, flip: number): Cube {
      let parity = 0;
      for (let i = 10; i >= 0; i--) {
        const ori = flip % 2;
        flip = (flip / 2) | 0;
        cube.eo[i] = ori;
        parity += ori;
      }
      cube.eo[11] = (2 - (parity % 2)) % 2;
      return cube;
    },
    get(cube: Cube): number {
      let v = 0;
      for (let i = 0; i <= 10; i++) v = 2 * v + cube.eo[i];
      return v;
    },
  },
  URFtoDLF: permutationIndex(true, 0, 5),
  URtoUL: permutationIndex(false, 0, 2),
  UBtoDF: permutationIndex(false, 3, 5),
  URtoDF: permutationIndex(false, 0, 5),
  FRtoBR: permutationIndex(false, 8, 11, true),
};

const cornerParity = (cube: Cube): number => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_FRtoBR = 11880;
const N_SLICE1 = 495;
const N_SLICE2 = 24;
const N_URFtoDLF = 20160;
const N_URtoDF = 20160;
const N_URtoUL = 1320;
const N_UBtoDF = 1320;
const N_PARITY = 2;

const PARITY_MOVE = [
  Int8Array.from([1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]),
  Int8Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
];

const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out: number[] = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) {
      for (let p = 0; p < 3; p++) out.push(face * 3 + p);
    }
  }
  return Int8Array.from(out);
});
const NEXT2 = Array.from({ length: 7 }, (_, last) =>
  Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3)))
);

interface Tables {
  ready: boolean;
  twist: Int32Array;
  flip: Int32Array;
  FRtoBR: Int32Array;
  sliceMove: Int16Array;
  URFtoDLF: Int32Array;
  URtoDF: Int32Array;
  URtoUL: Int32Array;
  UBtoDF: Int32Array;
  merge: Int32Array;
  sliceTwist: Uint8Array;
  sliceFlip: Uint8Array;
  sliceURFtoDLFParity: Uint8Array;
  sliceURtoDFParity: Uint8Array;
}

const T = { ready: false } as Tables;

function moveTable(corners: boolean, coord: keyof typeof COORD, size: number): Int32Array {
  const table = new Int32Array(size * 18);
  const cube = new Cube();
  for (let i = 0; i < size; i++) {
    COORD[coord].set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        if (corners) cube.cornerMultiply(BASIC[j]);
        else cube.edgeMultiply(BASIC[j]);
        table[i * 18 + j * 3 + k] = COORD[coord].get(cube);
      }
      if (corners) cube.cornerMultiply(BASIC[j]);
      else cube.edgeMultiply(BASIC[j]);
    }
  }
  return table;
}

function bfsPruningTable(size: number, moves: number[], next: (i: number, m: number) => number): Uint8Array {
  const table = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  table[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const i = queue[head++];
    const d = table[i] + 1;
    for (let k = 0; k < moves.length; k++) {
      const j = next(i, moves[k]);
      if (table[j] === 255) {
        table[j] = d;
        queue[tail++] = j;
      }
    }
  }
  return table;
}

export function initTables(): void {
  if (T.ready) return;
  T.twist = moveTable(true, 'twist', N_TWIST);
  T.flip = moveTable(false, 'flip', N_FLIP);
  T.FRtoBR = moveTable(false, 'FRtoBR', N_FRtoBR);
  T.sliceMove = new Int16Array(N_SLICE1 * 18);
  for (let s = 0; s < N_SLICE1; s++) {
    const base = s * 24 * 18;
    for (let m = 0; m < 18; m++) {
      T.sliceMove[s * 18 + m] = (T.FRtoBR[base + m] / 24) | 0;
    }
  }
  T.URFtoDLF = moveTable(true, 'URFtoDLF', N_URFtoDLF);
  T.URtoDF = moveTable(false, 'URtoDF', N_URtoDF);
  T.URtoUL = moveTable(false, 'URtoUL', N_URtoUL);
  T.UBtoDF = moveTable(false, 'UBtoDF', N_UBtoDF);
  T.merge = new Int32Array(336 * 336);
  const a = new Cube();
  const b = new Cube();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORD.URtoUL.set(a, x);
      COORD.UBtoDF.set(b, y);
      let v = 0;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) {
            v = -1;
            break;
          }
          b.ep[i] = a.ep[i];
        }
      }
      T.merge[x * 336 + y] = v === -1 ? -1 : COORD.URtoDF.get(b);
    }
  }
  const all = Array.from({ length: 18 }, (_, m) => m);
  T.sliceTwist = bfsPruningTable(N_SLICE1 * N_TWIST, all, (i, m) => {
    const slice = i % N_SLICE1;
    const twist = (i / N_SLICE1) | 0;
    return T.twist[twist * 18 + m] * N_SLICE1 + T.sliceMove[slice * 18 + m];
  });
  T.sliceFlip = bfsPruningTable(N_SLICE1 * N_FLIP, all, (i, m) => {
    const slice = i % N_SLICE1;
    const flip = (i / N_SLICE1) | 0;
    return T.flip[flip * 18 + m] * N_SLICE1 + T.sliceMove[slice * 18 + m];
  });
  T.sliceURFtoDLFParity = bfsPruningTable(N_SLICE2 * N_URFtoDLF * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URFtoDLF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.sliceURtoDFParity = bfsPruningTable(N_SLICE2 * N_URtoDF * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URtoDF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.ready = true;
}

// ---------------------------------------------------------------- 6-Axis Search

interface FrameCoords {
  flip: number;
  twist: number;
  frtobr: number;
  slice: number;
  parity: number;
  urftodlf: number;
  urtoul: number;
  ubtodf: number;
  minD1: number;
}

function extractFrameCoords(cube: Cube): FrameCoords {
  const flip = COORD.flip.get(cube);
  const twist = COORD.twist.get(cube);
  const frtobr = COORD.FRtoBR.get(cube);
  const slice = (frtobr / 24) | 0;
  const parity = cornerParity(cube);
  const urftodlf = COORD.URFtoDLF.get(cube);
  const urtoul = COORD.URtoUL.get(cube);
  const ubtodf = COORD.UBtoDF.get(cube);
  const minD1 = Math.max(T.sliceFlip[N_SLICE1 * flip + slice], T.sliceTwist[N_SLICE1 * twist + slice]);
  return { flip, twist, frtobr, slice, parity, urftodlf, urtoul, ubtodf, minD1 };
}

export function solveCube6Axis(origCube: Cube, nodeBudget: number): { moves: number[]; nodes: number } {
  initTables();
  if (origCube.isSolved()) return { moves: [], nodes: 0 };

  const c0 = origCube.clone();
  const c1 = conjugateURF(origCube, 1);
  const c2 = conjugateURF(origCube, 2);
  const frames: FrameCoords[] = [
    extractFrameCoords(c0),
    extractFrameCoords(c0.invert()),
    extractFrameCoords(c1),
    extractFrameCoords(c1.invert()),
    extractFrameCoords(c2),
    extractFrameCoords(c2.invert()),
  ];

  const path = new Int8Array(64);
  let bestMoves: number[] = [];
  let bestLen = 25;
  let totalSpent = 0;

  const dist1 = (flip: number, twist: number, slice: number): number => {
    const a = T.sliceFlip[N_SLICE1 * flip + slice];
    const b = T.sliceTwist[N_SLICE1 * twist + slice];
    return a > b ? a : b;
  };
  const dist2 = (urtodf: number, urftodlf: number, frtobr: number, parity: number): number => {
    const a = T.sliceURtoDFParity[(N_SLICE2 * urtodf + frtobr) * 2 + parity];
    const b = T.sliceURFtoDLFParity[(N_SLICE2 * urftodlf + frtobr) * 2 + parity];
    return a > b ? a : b;
  };

  function runFrameSearch(fIdx: number, d1: number, callBudget: number, stopOnFirst: boolean): { spent: number; hitBudget: boolean; found: boolean } {
    const fc = frames[fIdx];
    let spent = 0;
    let hitBudget = false;
    let found = false;

    function phase2(depth: number, togo: number, urtodf: number, urftodlf: number, frtobr: number, parity: number, last: number): boolean {
      if (++spent > callBudget) {
        hitBudget = true;
        return false;
      }
      if (togo === 0) return dist2(urtodf, urftodlf, frtobr, parity) === 0;
      if (dist2(urtodf, urftodlf, frtobr, parity) > togo) return false;
      const next = NEXT2[last];
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        if (
          phase2(
            depth + 1,
            togo - 1,
            T.URtoDF[urtodf * 18 + m],
            T.URFtoDLF[urftodlf * 18 + m],
            T.FRtoBR[frtobr * 18 + m],
            PARITY_MOVE[parity][m],
            (m / 3) | 0
          )
        ) {
          return true;
        }
        if (hitBudget) return false;
      }
      return false;
    }

    function startPhase2(depth1: number): void {
      let urftodlf = fc.urftodlf;
      let frtobr = fc.frtobr;
      let parity = fc.parity;
      let urtoul = fc.urtoul;
      let ubtodf = fc.ubtodf;
      for (let i = 0; i < depth1; i++) {
        const m = path[i];
        urftodlf = T.URFtoDLF[urftodlf * 18 + m];
        frtobr = T.FRtoBR[frtobr * 18 + m];
        parity = PARITY_MOVE[parity][m];
        urtoul = T.URtoUL[urtoul * 18 + m];
        ubtodf = T.UBtoDF[ubtodf * 18 + m];
      }
      const urtodf = T.merge[urtoul * 336 + ubtodf];
      const last = depth1 === 0 ? 6 : (path[depth1 - 1] / 3) | 0;
      const d2min = dist2(urtodf, urftodlf, frtobr, parity);
      const d2Limit = bestLen - 1 - depth1;
      for (let d2 = d2min; d2 <= d2Limit; d2++) {
        if (phase2(depth1, d2, urtodf, urftodlf, frtobr, parity, last)) {
          const raw = Array.from(path.subarray(0, depth1 + d2));
          const mapped = simplifyMoves(mapMovesBack(raw, fIdx));
          if (mapped.length < bestLen && origCube.clone().apply(mapped).isSolved()) {
            bestMoves = mapped;
            bestLen = mapped.length;
            found = true;
          }
          return;
        }
        if (hitBudget) return;
      }
    }

    function phase1(depth: number, togo: number, flip: number, twist: number, slice: number, last: number): void {
      if (++spent > callBudget) {
        hitBudget = true;
        return;
      }
      if (togo === 0) {
        if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) {
          startPhase2(depth);
        }
        return;
      }
      if (dist1(flip, twist, slice) > togo) return;
      const next = NEXT1[last];
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        phase1(
          depth + 1,
          togo - 1,
          T.flip[flip * 18 + m],
          T.twist[twist * 18 + m],
          T.sliceMove[slice * 18 + m],
          (m / 3) | 0
        );
        if (hitBudget || (stopOnFirst && found)) return;
      }
    }

    phase1(0, d1, fc.flip, fc.twist, fc.slice, 6);
    return { spent: Math.min(spent, callBudget), hitBudget, found };
  }

  // Stage 1: Quick upper-bound pass across all 6 frames until at least one valid solution is found
  bestLen = 23;
  const quickPerFrame = Math.min(12_000, Math.floor(nodeBudget / 12));
  for (let f = 0; f < 6 && totalSpent < nodeBudget; f++) {
    let fSpent = 0;
    const cap = Math.min(quickPerFrame, nodeBudget - totalSpent);
    for (let d1 = frames[f].minD1; d1 < bestLen && fSpent < cap && totalSpent < nodeBudget; d1++) {
      const r = runFrameSearch(f, d1, Math.min(cap - fSpent, nodeBudget - totalSpent), true);
      fSpent += r.spent;
      totalSpent += r.spent;
      if (r.found) break;
    }
  }
  if (bestMoves.length === 0 && totalSpent < nodeBudget) {
    // Fallback guarantee: complete search on frame 0 (matching baseline maxLength 22)
    for (let d1 = frames[0].minD1; d1 < bestLen && totalSpent < nodeBudget; d1++) {
      const r = runFrameSearch(0, d1, nodeBudget - totalSpent, true);
      totalSpent += r.spent;
      if (r.found) break;
    }
  }
  if (bestMoves.length === 0 && totalSpent < nodeBudget) {
    bestLen = 27;
    for (let d1 = frames[0].minD1; d1 < bestLen && totalSpent < nodeBudget; d1++) {
      const r = runFrameSearch(0, d1, nodeBudget - totalSpent, true);
      totalSpent += r.spent;
      if (r.found) break;
    }
  }

  // Stage 2: Interleaved depth-by-depth 6-axis deepening with fair per-depth node budget
  const frameDoneAtD1 = new Int8Array(6).fill(-1);
  for (let d1 = 0; d1 < bestLen && totalSpent < nodeBudget; d1++) {
    if (bestLen <= 14) break;
    const remBudget = nodeBudget - totalSpent;
    const maxRoundsLeft = Math.max(1, bestLen - d1);
    const depthBudget = d1 <= 8 ? remBudget : Math.max(Math.floor(remBudget / maxRoundsLeft), Math.min(remBudget, 60_000));
    const perFrameCap = Math.max(1, Math.floor(depthBudget / 6));
    for (let f = 0; f < 6 && totalSpent < nodeBudget; f++) {
      if (d1 < frames[f].minD1 || d1 >= bestLen) continue;
      if (frameDoneAtD1[f] >= d1) continue;
      const quota = Math.min(perFrameCap, nodeBudget - totalSpent);
      if (quota <= 0) break;
      const r = runFrameSearch(f, d1, quota, false);
      totalSpent += r.spent;
      if (!r.hitBudget) frameDoneAtD1[f] = d1;
      if (bestLen <= 14) break;
    }
  }

  return { moves: bestMoves, nodes: totalSpent };
}

// ---------------------------------------------------------------- Entrypoint

function main(): void {
  const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  initTables();
  const ids = readdirSync(I).sort();
  const TOTAL_BUDGET = 25_000_000;
  let remainingBudget = TOTAL_BUDGET;

  for (let idx = 0; idx < ids.length; idx++) {
    const id = ids[idx];
    const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
    if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
    const cubeBudget = Math.floor(remainingBudget / (ids.length - idx));
    const { moves, nodes } = solveCube6Axis(cube, cubeBudget);
    remainingBudget -= nodes;
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
  }
}

const isMain = process.argv[1] && (process.argv[1].endsWith('main.ts') || process.argv[1].endsWith('main.mjs'));
if (isMain) main();
