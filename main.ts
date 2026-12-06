// 6-Axis Deterministic Kociemba WASM G1-Sandwich Solver (Cycle 8: WASM Hot Engine + G1 Depth-9 + 2-bit Exact-P1)
// Node 22 erasable TypeScript, zero external dependencies, deterministic work budgeting (no clock reads).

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

// ---------------------------------------------------------------- 3D Geometry, S_URF3, & 16-Fold D4h Symmetries

function buildFaceletCoords(): Array<[number, number, number, number, number, number]> {
  const coords: Array<[number, number, number, number, number, number]> = new Array(54);
  const basis: Array<{ n: [number, number, number]; right: [number, number, number]; down: [number, number, number] }> = [
    { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
    { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
    { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
    { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
    { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
    { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] },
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

interface FaceletSym {
  perm: Int8Array;
  colorMap: Record<string, string>;
  faceMap: Int8Array;
  det: number;
  cMap: Int8Array;
  eMap: Int8Array;
  eFlip: Int8Array;
}

function makeFaceletSym(transform: (x: number, y: number, z: number) => [number, number, number], det: number): FaceletSym {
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
    perm[i] = dst;
  }
  const faceMap = new Int8Array(6);
  const colorMap: Record<string, string> = {};
  for (let f = 0; f < 6; f++) {
    const dstFace = (perm[f * 9 + 4] / 9) | 0;
    faceMap[f] = dstFace;
    colorMap[FACES[f]] = FACES[dstFace];
  }
  const cMap = new Int8Array(8);
  for (let i = 0; i < 8; i++) {
    const dstF0 = perm[CORNER_FACELET[i][0]];
    const c = CORNER_FACELET.findIndex((cf) => cf[0] === dstF0);
    if (c < 0) throw new Error('D4h corner map invariant violated');
    cMap[i] = c;
  }
  const eMap = new Int8Array(12);
  const eFlip = new Int8Array(12);
  for (let i = 0; i < 12; i++) {
    const dstF0 = perm[EDGE_FACELET[i][0]];
    let e = EDGE_FACELET.findIndex((ef) => ef[0] === dstF0);
    let fl = 0;
    if (e < 0) {
      e = EDGE_FACELET.findIndex((ef) => ef[1] === dstF0);
      fl = 1;
    }
    if (e < 0) throw new Error('D4h edge map invariant violated');
    eMap[i] = e;
    eFlip[i] = fl;
  }
  return { perm, colorMap, faceMap, det, cMap, eMap, eFlip };
}

const SYM_URF_PERM = (() => {
  const key = (a: number, b: number, c: number, d: number, e: number, f: number) => `${a},${b},${c},${d},${e},${f}`;
  const lookup = new Map<string, number>();
  for (let i = 0; i < 54; i++) {
    const v = FACELET_COORDS[i];
    lookup.set(key(v[0], v[1], v[2], v[3], v[4], v[5]), i);
  }
  const perm = new Int8Array(54);
  for (let i = 0; i < 54; i++) {
    const [nx, ny, nz, px, py, pz] = FACELET_COORDS[i];
    perm[i] = lookup.get(key(ny, nz, nx, py, pz, px))!;
  }
  const faceMap = new Int8Array(6);
  const colorMap: Record<string, string> = {};
  for (let f = 0; f < 6; f++) {
    const dstFace = (perm[f * 9 + 4] / 9) | 0;
    faceMap[f] = dstFace;
    colorMap[FACES[f]] = FACES[dstFace];
  }
  return { perm, colorMap, faceMap };
})();

export function conjugateURF(cube: Cube, k: number): Cube {
  const step = ((k % 3) + 3) % 3;
  if (step === 0) return cube.clone();
  let s = cube.toFacelets();
  for (let t = 0; t < step; t++) {
    const out = new Array<string>(54);
    for (let i = 0; i < 54; i++) out[SYM_URF_PERM.perm[i]] = SYM_URF_PERM.colorMap[s[i]];
    s = out.join('');
  }
  const res = Cube.fromFacelets(s);
  if (res === null) throw new Error('conjugateURF produced invalid cube');
  return res;
}

const INV_FACE_URF = (() => {
  const f1 = new Int8Array(6);
  for (let f = 0; f < 6; f++) f1[SYM_URF_PERM.faceMap[f]] = f;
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
      out[i] = face * 3 + (2 - (m % 3));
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

export function simplifyMoves(moves: number[]): number[] {
  const buf = moves.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i + 1 < buf.length; i++) {
      const f1 = (buf[i] / 3) | 0;
      const f2 = (buf[i + 1] / 3) | 0;
      if (f1 === f2) {
        const p = (buf[i] % 3 + 1 + buf[i + 1] % 3 + 1) % 4;
        if (p === 0) buf.splice(i, 2);
        else buf.splice(i, 2, f1 * 3 + (p - 1));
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

export const D4H: FaceletSym[] = (() => {
  const arr: FaceletSym[] = [];
  for (let s = 0; s < 16; s++) {
    const f2 = (s >> 3) & 1;
    const u4 = (s >> 1) & 3;
    const lr2 = s & 1;
    arr.push(
      makeFaceletSym((x0, y0, z0) => {
        let x = x0, y = y0, z = z0;
        if (lr2) x = -x;
        for (let r = 0; r < u4; r++) {
          const nx = -z, nz = x;
          x = nx;
          z = nz;
        }
        if (f2) {
          x = -x;
          y = -y;
        }
        return [x, y, z];
      }, lr2 ? -1 : 1)
    );
  }
  return arr;
})();

export const symMult = new Uint8Array(16 * 16);
export const symInv = new Uint8Array(16);
export const moveConj = new Uint8Array(18 * 16);
export const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const M_TO_M2 = new Int8Array(18).fill(-1);
for (let m2 = 0; m2 < 10; m2++) M_TO_M2[MOVES2[m2]] = m2;
const NON_G1: number[] = [];
for (let m = 0; m < 18; m++) if (M_TO_M2[m] === -1) NON_G1.push(m);

const MOVE_CP: Uint8Array[] = [];
const MOVE_CO: Uint8Array[] = [];
const MOVE_EP: Uint8Array[] = [];
const MOVE_EO: Uint8Array[] = [];
(() => {
  for (let m = 0; m < 18; m++) {
    const c = new Cube().turn(m);
    MOVE_CP.push(Uint8Array.from(c.cp));
    MOVE_CO.push(Uint8Array.from(c.co));
    MOVE_EP.push(Uint8Array.from(c.ep));
    MOVE_EO.push(Uint8Array.from(c.eo));
  }
})();

export function leftTurnCube(m: number, src: Cube, dst: Cube): Cube {
  const mcp = MOVE_CP[m];
  const mco = MOVE_CO[m];
  const mep = MOVE_EP[m];
  const meo = MOVE_EO[m];
  const scp = src.cp;
  const sco = src.co;
  const sep = src.ep;
  const seo = src.eo;
  const dcp = dst.cp;
  const dco = dst.co;
  const dep = dst.ep;
  const deo = dst.eo;
  for (let i = 0; i < 8; i++) {
    const p = scp[i];
    dcp[i] = mcp[p];
    dco[i] = (mco[p] + sco[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const p = sep[i];
    dep[i] = mep[p];
    deo[i] = meo[p] ^ seo[i];
  }
  return dst;
}

(() => {
  for (let a = 0; a < 16; a++) {
    for (let b = 0; b < 16; b++) {
      let found = -1;
      for (let k = 0; k < 16; k++) {
        let ok = true;
        for (let i = 0; i < 54; i++) {
          if (D4H[a].perm[D4H[b].perm[i]] !== D4H[k].perm[i]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          found = k;
          break;
        }
      }
      symMult[a * 16 + b] = found;
      if (found === 0) symInv[a] = b;
    }
  }
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    const pow = m % 3;
    for (let s = 0; s < 16; s++) {
      const nf = D4H[s].faceMap[face];
      const np = D4H[s].det < 0 ? 2 - pow : pow;
      moveConj[m * 16 + s] = nf * 3 + np;
    }
  }
})();

export function conjCubeCubie(src: Cube, s: number, dst = new Cube()): Cube {
  const sym = D4H[s];
  const cm = sym.cMap;
  const em = sym.eMap;
  const ef = sym.eFlip;
  const flipCo = sym.det < 0;
  for (let i = 0; i < 8; i++) {
    const di = cm[i];
    const p = src.cp[i];
    dst.cp[di] = p < 0 ? -1 : cm[p];
    const o = src.co[i];
    dst.co[di] = flipCo ? (3 - o) % 3 : o;
  }
  for (let i = 0; i < 12; i++) {
    const di = em[i];
    const p = src.ep[i];
    if (p < 0) {
      dst.ep[di] = -1;
      dst.eo[di] = 0;
    } else {
      dst.ep[di] = em[p];
      dst.eo[di] = src.eo[i] ^ ef[i] ^ ef[p];
    }
  }
  return dst;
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
const rotateLeft = (a: number[] | Int8Array, l: number, r: number): void => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};
const rotateRight = (a: number[] | Int8Array, l: number, r: number): void => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

function permutationIndex(corners: boolean, start: number, end: number, fromEnd = false) {
  const maxOur = end - start;
  const maxB = factorial(maxOur + 1);
  const maxAll = corners ? 7 : 11;
  const name = corners ? 'cp' : 'ep';
  const our = new Int8Array(maxOur + 1);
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

function getComb4(perm: number[]): number {
  let idx = 0;
  let r = 4;
  for (let i = 7; i >= 0; i--) {
    if (perm[i] >= 0 && perm[i] < 4) idx += Cnk(i, r--);
  }
  return idx;
}

function setComb4(perm: number[], idx: number): void {
  let r = 4;
  let fillLow = 0;
  let fillHigh = 4;
  for (let i = 7; i >= 0; i--) {
    const c = Cnk(i, r);
    if (idx >= c) {
      idx -= c;
      r--;
      perm[i] = fillLow++;
    } else {
      perm[i] = fillHigh++;
    }
  }
}

export const COORD = {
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
  CPerm: permutationIndex(true, 0, 7),
  EPerm: permutationIndex(false, 0, 7),
  URtoUL: permutationIndex(false, 0, 2),
  UBtoDF: permutationIndex(false, 3, 5),
  DLtoDB: permutationIndex(false, 6, 7),
  URtoDF: permutationIndex(false, 0, 5),
  FRtoBR: permutationIndex(false, 8, 11, true),
};

export const cornerParity = (cube: Cube): number => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

const N_TWIST = 2187;
const N_TWIST_SYM = 324;
const N_FLIP = 2048;
const N_FRtoBR = 11880;
const N_SLICE1 = 495;
const N_FLIPSLICE = N_FLIP * N_SLICE1; // 1,013,760
const N_FLIPSLICE_SYM = 64430;
const N_EX2_BYTES = Math.ceil((N_FLIPSLICE_SYM * N_TWIST) / 4); // 35,227,104
const N_SLICE2 = 24;
const N_CPERM = 40320;
const N_EPERM = 40320;
const N_PERM_SYM = 2768;
const N_COMB = 70;
const N_URtoDF = 20160;
const N_URtoUL = 1320;
const N_UBtoDF = 1320;
const N_DLtoDB = 132;
const N_PARITY = 2;

export const G1_DEPTH = 9;
const G1_HASH_BITS = 22;
const G1_HASH_SIZE = 1 << G1_HASH_BITS; // 4,194,304 slots
const G1_HASH_MASK = G1_HASH_SIZE - 1;
const G1_Q_MAX = 4_500_000;

// Bump-allocated offsets inside a single shared WebAssembly.Memory
let memCursor = 0;
const allocOff = (bytes: number, align = 4): number => {
  memCursor = (memCursor + align - 1) & ~(align - 1);
  const off = memCursor;
  memCursor += bytes;
  return off;
};

export const O = {
  flip: allocOff(N_FLIP * 18 * 2),
  twist: allocOff(N_TWIST * 18 * 2),
  sliceMove: allocOff(N_SLICE1 * 18 * 2),
  FRtoBR: allocOff(N_FRtoBR * 18 * 2),
  URtoUL: allocOff(N_URtoUL * 18 * 2),
  UBtoDF: allocOff(N_UBtoDF * 18 * 2),
  DLtoDB: allocOff(N_DLtoDB * 18 * 2),
  cpermMove18: allocOff(N_CPERM * 18 * 2),
  epermMove10: allocOff(N_EPERM * 10 * 2),
  mpermMove10: allocOff(N_SLICE2 * 10),
  moves2: allocOff(10),
  inM2: allocOff(18),
  merge: allocOff(336 * 336 * 4),
  dlToDbBit: allocOff(56),
  mergeEPerm: allocOff(N_URtoDF * 2 * 2),
  twistConj: allocOff(N_TWIST * 16 * 2),
  flipConj: allocOff(N_FLIP * 16 * 2),
  epermConj: allocOff(N_EPERM * 16 * 2),
  mpermConj: allocOff(N_SLICE2 * 16),
  twistToSym: allocOff(N_TWIST * 4),
  cpermToSym: allocOff(N_CPERM * 4),
  cpermSelfSym: allocOff(N_PERM_SYM * 2),
  cpermSymToRaw: allocOff(N_PERM_SYM * 2),
  sliceFlip: allocOff(N_SLICE1 * N_FLIP),
  sliceTwist: allocOff(N_SLICE1 * N_TWIST),
  twistFlipPrun: allocOff(N_TWIST_SYM * N_FLIP),
  mcpermPrun: allocOff(N_PERM_SYM * N_SLICE2),
  flipSliceToSym: allocOff(N_FLIPSLICE * 4),
  flipSliceSelfSym: allocOff(N_FLIPSLICE_SYM * 2),
  fsSymToFlip: allocOff(N_FLIPSLICE_SYM * 2),
  fsSymToSlice: allocOff(N_FLIPSLICE_SYM * 2),
  can1Slice: allocOff(N_SLICE1),
  can1Twist: allocOff(N_TWIST),
  can1Flip: allocOff(N_FLIP),
  can2Slice: allocOff(N_SLICE1),
  can2Twist: allocOff(N_TWIST),
  can2Flip: allocOff(N_FLIP),
  leftC: allocOff(18 * 24),
  leftE: allocOff(18 * 24),
  mask12ToSlice: allocOff(4096 * 2),
  next1: allocOff(7 * 32),
  next1Len: allocOff(7),
  next1Rev: allocOff(7 * 32),
  next1RevLen: allocOff(7),
  next1RevNG1: allocOff(7 * 16),
  next1RevNG1Len: allocOff(7),
  cnk: allocOff(12 * 8 * 2),
  path: allocOff(32),
  sfx: allocOff(16),
  stC: allocOff(10 * 8, 8),
  stE: allocOff(10 * 12, 4),
  stCperm: allocOff(32 * 4),
  stFr: allocOff(32 * 4),
  stUr: allocOff(32 * 4),
  stUb: allocOff(32 * 4),
  stDl: allocOff(32 * 4),
  baseC: allocOff(6 * 8, 8),
  baseE: allocOff(6 * 12, 4),
  tmpPerm: allocOff(16),
  mlpP: allocOff(20 * 18 * 4, 4),
  mlpFl: allocOff(20 * 18 * 2, 2),
  mlpTw: allocOff(20 * 18 * 2, 2),
  mlpSl: allocOff(20 * 18 * 2, 2),
  mlpM: allocOff(20 * 18, 4),
  ex2: allocOff(N_EX2_BYTES, 4),
  g1Keys: allocOff(G1_HASH_SIZE * 4, 4),
  g1Dists: allocOff(G1_HASH_SIZE, 4),
  bfsQ: allocOff(G1_Q_MAX * 4, 4),
};
const WASM_PAGES = Math.ceil(memCursor / 65536);

const PARITY_MOVE = [
  Int8Array.from([1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]),
  Int8Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
];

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
const NEXT1_REV = Array.from({ length: 7 }, (_, nextFace) => {
  const out: number[] = [];
  for (let face = 0; face < 6; face++) {
    if (nextFace === 6 || (face !== nextFace && face !== nextFace + 3)) {
      for (let p = 0; p < 3; p++) out.push(face * 3 + p);
    }
  }
  return Int8Array.from(out);
});
const NEXT1_REV_NONG1 = Array.from({ length: 7 }, (_, nextFace) => {
  const out: number[] = [];
  for (const m of NON_G1) {
    const face = (m / 3) | 0;
    if (nextFace === 6 || (face !== nextFace && face !== nextFace + 3)) out.push(m);
  }
  return Int8Array.from(out);
});
const NEXT2 = Array.from({ length: 7 }, (_, last) => {
  const out: number[] = [];
  for (let m2 = 0; m2 < 10; m2++) {
    const face = (MOVES2[m2] / 3) | 0;
    if (last === 6 || (face !== last && face !== last - 3)) out.push(m2);
  }
  return Int8Array.from(out);
});

export interface Tables {
  ready: boolean;
  mem: WebAssembly.Memory;
  twist: Uint16Array;
  flip: Uint16Array;
  FRtoBR: Uint16Array;
  sliceMove: Uint16Array;
  URtoUL: Uint16Array;
  UBtoDF: Uint16Array;
  DLtoDB: Uint16Array;
  merge: Int32Array;
  dlToDbBit: Uint8Array;
  mergeEPerm: Uint16Array;
  cpermMove18: Uint16Array;
  epermMove10: Uint16Array;
  mpermMove10: Uint8Array;
  ccombMove10: Uint8Array;
  ecombMove10: Uint8Array;
  cpermToCComb: Uint8Array;
  epermToEComb: Uint8Array;
  twistConj: Uint16Array;
  flipConj: Uint16Array;
  epermConj: Uint16Array;
  mpermConj: Uint8Array;
  ccombConj: Uint8Array;
  ecombConj: Uint8Array;
  twistToSym: Int32Array;
  twistSymToRaw: Uint16Array;
  twistSelfSym: Uint16Array;
  cpermToSym: Int32Array;
  cpermSymToRaw: Uint16Array;
  cpermSelfSym: Uint16Array;
  epermToSym: Int32Array;
  epermSymToRaw: Uint16Array;
  epermSelfSym: Uint16Array;
  sliceTwist: Uint8Array;
  sliceFlip: Uint8Array;
  twistFlipPrun: Uint8Array;
  flipSliceToSym: Int32Array;
  flipSliceSelfSym: Uint16Array;
  fsSymToFlip: Uint16Array;
  fsSymToSlice: Uint16Array;
  ex2: Uint8Array;
  can1Slice: Uint8Array;
  can1Twist: Uint8Array;
  can1Flip: Uint8Array;
  can2Slice: Uint8Array;
  can2Twist: Uint8Array;
  can2Flip: Uint8Array;
  leftC: Uint8Array;
  leftE: Uint8Array;
  mask12ToSlice: Uint16Array;
  mcpermPrun: Uint8Array;
  mepermPrun: Uint8Array;
  epermCCombPPrun: Uint8Array;
  cpermECombPPrun: Uint8Array;
  g1Keys: Uint32Array;
  g1Dists: Uint8Array;
}

export const T = { ready: false } as Tables;

function buildMoveTable18U16(corners: boolean, coord: keyof typeof COORD, size: number, out?: Uint16Array): Uint16Array {
  const table = out ?? new Uint16Array(size * 18);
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

// Fast permutation move table for 8-element permutations (0..7) without Cube allocations
function buildPerm8MoveTable(isCorner: boolean, nMoves: number, movesList: number[], out?: Uint16Array): Uint16Array {
  const size = 40320;
  const table = out ?? new Uint16Array(size * nMoves);
  const perm = new Int8Array(8);
  const nextPerm = new Int8Array(8);
  const our = new Int8Array(8);
  const basicMaps = movesList.map((m) => {
    const c = new Cube().turn(m);
    return isCorner ? Int8Array.from(c.cp.slice(0, 8)) : Int8Array.from(c.ep.slice(0, 8));
  });

  for (let idx = 0; idx < size; idx++) {
    let rem = idx;
    for (let i = 0; i < 8; i++) our[i] = i;
    for (let j = 1; j < 8; j++) {
      const k = rem % (j + 1);
      rem = (rem / (j + 1)) | 0;
      for (let t = 0; t < k; t++) rotateRight(our, 0, j);
    }
    for (let i = 0; i < 8; i++) perm[i] = our[i];

    for (let mi = 0; mi < nMoves; mi++) {
      const bm = basicMaps[mi];
      for (let to = 0; to < 8; to++) nextPerm[to] = perm[bm[to]];
      let b = 0;
      for (let j = 7; j >= 0; j--) {
        let k = 0;
        while (nextPerm[j] !== j) {
          rotateLeft(nextPerm, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      table[idx * nMoves + mi] = b;
    }
  }
  return table;
}

function buildPerm8ConjTable(isCorner: boolean, out: Uint16Array): void {
  const size = 40320;
  const perm = new Int8Array(8);
  const nextPerm = new Int8Array(8);
  const our = new Int8Array(8);
  const symMaps = D4H.map((sym) => (isCorner ? sym.cMap : sym.eMap));

  for (let idx = 0; idx < size; idx++) {
    let rem = idx;
    for (let i = 0; i < 8; i++) our[i] = i;
    for (let j = 1; j < 8; j++) {
      const k = rem % (j + 1);
      rem = (rem / (j + 1)) | 0;
      for (let t = 0; t < k; t++) rotateRight(our, 0, j);
    }
    for (let i = 0; i < 8; i++) perm[i] = our[i];

    for (let s = 0; s < 16; s++) {
      const mp = symMaps[s];
      for (let i = 0; i < 8; i++) nextPerm[mp[i]] = mp[perm[i]];
      let b = 0;
      for (let j = 7; j >= 0; j--) {
        let k = 0;
        while (nextPerm[j] !== j) {
          rotateLeft(nextPerm, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      out[idx * 16 + s] = b;
    }
  }
}

function buildConjTableSmall(coord: keyof typeof COORD, size: number, out: Uint16Array | Uint8Array): void {
  const cube = new Cube();
  const dst = new Cube();
  for (let i = 0; i < size; i++) {
    COORD[coord].set(cube, i);
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(cube, s, dst);
      out[i * 16 + s] = COORD[coord].get(dst);
    }
  }
}

function buildSymClasses(
  size: number,
  conj: Uint16Array,
  toSym: Int32Array | Uint16Array,
  symToRaw: Uint16Array,
  selfSym: Uint16Array,
  allowedMask = 0xffff
): number {
  toSym.fill(-1);
  let count = 0;
  for (let i = 0; i < size; i++) {
    if (toSym[i] !== -1) continue;
    const cls = count++;
    symToRaw[cls] = i;
    let mask = 0;
    for (let s = 0; s < 16; s++) {
      if (((allowedMask >> s) & 1) === 0) continue;
      const j = conj[i * 16 + s];
      if (j === i) mask |= 1 << s;
      if (toSym[j] === -1) toSym[j] = (cls << 4) | symInv[s];
    }
    selfSym[cls] = mask;
  }
  return count;
}

function bfsPruning18(size: number, next: (i: number, m: number) => number, out?: Uint8Array): Uint8Array {
  const table = out ?? new Uint8Array(size);
  table.fill(255);
  const queue = new Int32Array(size);
  let head = 0, tail = 0;
  table[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const i = queue[head++];
    const d = table[i] + 1;
    for (let m = 0; m < 18; m++) {
      const j = next(i, m);
      if (table[j] === 255) {
        table[j] = d;
        queue[tail++] = j;
      }
    }
  }
  return table;
}

function bfsSymPruning(
  nCls: number,
  nCoord: number,
  symToRaw: Uint16Array,
  selfSym: Uint16Array,
  rawMove: Uint16Array | Uint8Array,
  rawStride: number,
  nMoves: number,
  toSym: Int32Array | Uint16Array,
  coordMove: (c: number, m: number) => number,
  coordConj: Uint16Array | Uint8Array,
  coordHasParity: boolean,
  out?: Uint8Array
): Uint8Array {
  const total = nCls * nCoord;
  const table = out ?? new Uint8Array(total);
  table.fill(255);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;
  table[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const d = table[idx] + 1;
    const cls = (idx / nCoord) | 0;
    const c = idx % nCoord;
    const raw = symToRaw[cls];
    for (let m = 0; m < nMoves; m++) {
      const nextRaw = rawMove[raw * rawStride + m];
      const info = toSym[nextRaw];
      const nextCls = info >> 4;
      const sym = info & 15;
      const nc = coordMove(c, m);
      let ncCanon: number;
      if (coordHasParity) {
        const par = nc & 1;
        ncCanon = (coordConj[(nc >> 1) * 16 + sym] << 1) | par;
      } else {
        ncCanon = coordConj[nc * 16 + sym];
      }
      const ss = selfSym[nextCls];
      for (let s = 0; s < 16; s++) {
        if (((ss >> s) & 1) === 0) continue;
        let v: number;
        if (coordHasParity) {
          const par = ncCanon & 1;
          v = (coordConj[(ncCanon >> 1) * 16 + s] << 1) | par;
        } else {
          v = coordConj[ncCanon * 16 + s];
        }
        const nIdx = nextCls * nCoord + v;
        if (table[nIdx] === 255) {
          table[nIdx] = d;
          queue[tail++] = nIdx;
        }
      }
    }
  }
  return table;
}

// ---------------------------------------------------------------- Inline WASM Engine & Tables

export interface WasmEngine {
  buildExactP1(): void;
  g1Key(cp: number, ep: number, mp: number): number;
  g1Lookup(cp: number, ep: number, mp: number): number;
  buildG1Hash(): number;
  coordExtract(ccOff: number, eeOff: number, mode: number): void;
  runTask(fIdx: number, D: number, k: number, d1: number, bestLen: number, budget: number): number;
}

const OP_END = 0x0b;
const OP_RETURN = 0x0f;
const OP_DROP = 0x1a;
const OP_SELECT = 0x1b;
const OP_EQZ = 0x45;
const OP_EQ = 0x46;
const OP_NE = 0x47;
const OP_LT_S = 0x48;
const OP_LT_U = 0x49;
const OP_GT_S = 0x4a;
const OP_GT_U = 0x4b;
const OP_LE_S = 0x4c;
const OP_LE_U = 0x4d;
const OP_GE_S = 0x4e;
const OP_GE_U = 0x4f;
const OP_CTZ = 0x68;
const OP_ADD = 0x6a;
const OP_SUB = 0x6b;
const OP_MUL = 0x6c;
const OP_DIV_U = 0x6e;
const OP_REM_U = 0x70;
const OP_AND = 0x71;
const OP_OR = 0x72;
const OP_XOR = 0x73;
const OP_SHL = 0x74;
const OP_SHR_S = 0x75;
const OP_SHR_U = 0x76;

function uleb(v: number, out: number[]): void {
  let x = v >>> 0;
  do {
    let b = x & 0x7f;
    x >>>= 7;
    if (x !== 0) b |= 0x80;
    out.push(b);
  } while (x !== 0);
}

function sleb(v: number, out: number[]): void {
  let x = v | 0;
  for (;;) {
    const b = x & 0x7f;
    x >>= 7;
    if ((x === 0 && (b & 0x40) === 0) || (x === -1 && (b & 0x40) !== 0)) {
      out.push(b);
      return;
    }
    out.push(b | 0x80);
  }
}

class FnB {
  code: number[] = [];
  stack: number[] = [];
  nParams: number;
  nextLocal: number;

  constructor(nParams: number, nLocals: number) {
    this.nParams = nParams;
    this.nextLocal = nParams + nLocals;
  }

  local(): number {
    return this.nextLocal++;
  }

  op(o: number): this { this.code.push(o); return this; }
  c(v: number): this { this.code.push(0x41); sleb(v, this.code); return this; }
  lg(i: number): this { this.code.push(0x20); uleb(i, this.code); return this; }
  ls(i: number): this { this.code.push(0x21); uleb(i, this.code); return this; }
  lt(i: number): this { this.code.push(0x22); uleb(i, this.code); return this; }
  gg(i: number): this { this.code.push(0x23); uleb(i, this.code); return this; }
  gs(i: number): this { this.code.push(0x24); uleb(i, this.code); return this; }
  ld32(off = 0): this { this.code.push(0x28, 0x02); uleb(off, this.code); return this; }
  ld8(off = 0): this { this.code.push(0x2d, 0x00); uleb(off, this.code); return this; }
  ld16(off = 0): this { this.code.push(0x2f, 0x01); uleb(off, this.code); return this; }
  st32(off = 0): this { this.code.push(0x36, 0x02); uleb(off, this.code); return this; }
  st8(off = 0): this { this.code.push(0x3a, 0x00); uleb(off, this.code); return this; }
  st16(off = 0): this { this.code.push(0x3b, 0x01); uleb(off, this.code); return this; }
  call(fn: number): this { this.code.push(0x10); uleb(fn, this.code); return this; }

  block(t = 0x40): number { const id = this.stack.length; this.stack.push(id); this.code.push(0x02, t); return id; }
  loop(t = 0x40): number { const id = this.stack.length; this.stack.push(id); this.code.push(0x03, t); return id; }
  if_(t = 0x40): this { this.stack.push(this.stack.length); this.code.push(0x04, t); return this; }
  else_(): this { this.code.push(0x05); return this; }
  end(): this { this.stack.pop(); this.code.push(OP_END); return this; }
  brTo(targetId: number): this { this.code.push(0x0c); uleb(this.stack.length - 1 - targetId, this.code); return this; }
  brIfTo(targetId: number): this { this.code.push(0x0d); uleb(this.stack.length - 1 - targetId, this.code); return this; }

  whileLoop(cond: () => void, body: (brk: number) => void): void {
    const blk = this.block();
    const lp = this.loop();
    cond();
    this.op(OP_EQZ).brIfTo(blk);
    body(blk);
    this.brTo(lp);
    this.end();
    this.end();
  }

  forRange(iLoc: number, start: () => void, endExcl: () => void, body: (brk: number, cont: number) => void): void {
    start();
    this.ls(iLoc);
    const blk = this.block();
    const lp = this.loop();
    this.lg(iLoc);
    endExcl();
    this.op(OP_GE_S).brIfTo(blk);
    const cont = this.block();
    body(blk, cont);
    this.end();
    this.lg(iLoc).c(1).op(OP_ADD).ls(iLoc);
    this.brTo(lp);
    this.end();
    this.end();
  }

  forRev(iLoc: number, startIncl: () => void, body: () => void): void {
    startIncl();
    this.ls(iLoc);
    const blk = this.block();
    const lp = this.loop();
    this.lg(iLoc).c(0).op(OP_LT_S).brIfTo(blk);
    body();
    this.lg(iLoc).c(1).op(OP_SUB).ls(iLoc);
    this.brTo(lp);
    this.end();
    this.end();
  }

  clampGlobalMin(gIdx: number, valExpr: () => void): void {
    this.gg(gIdx);
    valExpr();
    this.op(OP_GT_S).if_();
    valExpr();
    this.gs(gIdx).end();
  }
}

function compileWasmEngine(mem: WebAssembly.Memory, onHit: (d1: number, cp: number, ep: number, mp: number, extraM: number) => number): WasmEngine {
  const G_SPENT = 0, G_BUDGET = 1, G_BEST = 2, G_VALID_C = 3, G_VALID_E = 4;
  const G_D = 5, G_K = 6, G_D1 = 7, G_CUR_CC = 8, G_CUR_EE = 9;
  const N_GLOBALS = 10;

  interface FnDef { name: string | null; nParams: number; hasRet: boolean; builder: (b: FnB) => void; idx: number; typeIdx: number; }
  const types: { nP: number; hasRet: boolean }[] = [{ nP: 5, hasRet: true }];
  const getType = (nP: number, hasRet: boolean): number => {
    for (let i = 0; i < types.length; i++) if (types[i].nP === nP && types[i].hasRet === hasRet) return i;
    types.push({ nP, hasRet });
    return types.length - 1;
  };

  const fns: FnDef[] = [];
  const regFn = (name: string | null, nParams: number, hasRet: boolean, builder: (b: FnB) => void): number => {
    const idx = fns.length + 1; // 0 is import env.onHit
    fns.push({ name, nParams, hasRet, builder, idx, typeIdx: getType(nParams, hasRet) });
    return idx;
  };

  const FN_ON_HIT = 0;
  const FN_G1_KEY = regFn('g1Key', 3, true, (b) => {
    const [cp, ep, mp] = [0, 1, 2];
    const cs = b.local(), cCls = b.local(), cSym = b.local(), epC = b.local(), mpC = b.local();
    const ss = b.local(), best = b.local(), s = b.local(), p = b.local();
    b.lg(cp).c(2).op(OP_SHL).ld32(O.cpermToSym).ls(cs);
    b.lg(cs).c(4).op(OP_SHR_U).ls(cCls);
    b.lg(cs).c(15).op(OP_AND).ls(cSym);
    b.lg(ep).c(4).op(OP_SHL).lg(cSym).op(OP_OR).c(1).op(OP_SHL).ld16(O.epermConj).ls(epC);
    b.lg(mp).c(4).op(OP_SHL).lg(cSym).op(OP_OR).ld8(O.mpermConj).ls(mpC);
    b.lg(cCls).c(1).op(OP_SHL).ld16(O.cpermSelfSym).lt(ss).c(1).op(OP_NE).if_();
    b.lg(epC).c(5).op(OP_SHL).lg(mpC).op(OP_OR).ls(best);
    b.forRange(s, () => b.c(1), () => b.c(16), () => {
      b.lg(ss).lg(s).op(OP_SHR_U).c(1).op(OP_AND).if_();
      b.lg(epC).c(4).op(OP_SHL).lg(s).op(OP_OR).c(1).op(OP_SHL).ld16(O.epermConj).c(5).op(OP_SHL)
        .lg(mpC).c(4).op(OP_SHL).lg(s).op(OP_OR).ld8(O.mpermConj).op(OP_OR).lt(p)
        .lg(best).op(OP_LT_U).if_().lg(p).ls(best).end();
      b.end();
    });
    b.lg(best).c(5).op(OP_SHR_U).ls(epC);
    b.lg(best).c(31).op(OP_AND).ls(mpC);
    b.end();
    b.lg(cCls).c(24).op(OP_MUL).lg(mpC).op(OP_ADD).c(40320).op(OP_MUL).lg(epC).op(OP_ADD).c(1).op(OP_ADD);
  });

  const FN_G1_INSERT = regFn(null, 2, true, (b) => {
    const [k, d] = [0, 1];
    const h = b.local(), e = b.local();
    b.lg(k).c(0x9e3779b1 | 0).op(OP_MUL).c(32 - G1_HASH_BITS).op(OP_SHR_U).c(G1_HASH_MASK).op(OP_AND).ls(h);
    const lp = b.loop();
    b.lg(h).c(2).op(OP_SHL).ld32(O.g1Keys).lt(e).op(OP_EQZ).if_();
    b.lg(h).c(2).op(OP_SHL).lg(k).st32(O.g1Keys);
    b.lg(h).lg(d).st8(O.g1Dists);
    b.c(1).op(OP_RETURN).end();
    b.lg(e).lg(k).op(OP_EQ).if_().c(0).op(OP_RETURN).end();
    b.lg(h).c(1).op(OP_ADD).c(G1_HASH_MASK).op(OP_AND).ls(h);
    b.brTo(lp).end();
    b.c(0);
  });

  const FN_G1_LOOKUP = regFn('g1Lookup', 3, true, (b) => {
    const [cp, ep, mp] = [0, 1, 2];
    const k = b.local(), h = b.local(), e = b.local();
    b.lg(cp).lg(ep).lg(mp).call(FN_G1_KEY).lt(k)
      .c(0x9e3779b1 | 0).op(OP_MUL).c(32 - G1_HASH_BITS).op(OP_SHR_U).c(G1_HASH_MASK).op(OP_AND).ls(h);
    const lp = b.loop();
    b.lg(h).c(2).op(OP_SHL).ld32(O.g1Keys).lt(e).op(OP_EQZ).if_().c(-1).op(OP_RETURN).end();
    b.lg(e).lg(k).op(OP_EQ).if_().lg(h).ld8(O.g1Dists).op(OP_RETURN).end();
    b.lg(h).c(1).op(OP_ADD).c(G1_HASH_MASK).op(OP_AND).ls(h);
    b.brTo(lp).end();
    b.c(-1);
  });

  regFn('buildG1Hash', 0, true, (b) => {
    const head = b.local(), tail = b.local(), depthEnd = b.local(), count = b.local();
    const d = b.local(), push = b.local(), k0 = b.local(), ep = b.local(), cm = b.local();
    const mp = b.local(), cCls = b.local(), cpRaw = b.local(), m2 = b.local(), m = b.local();
    const ncp = b.local(), nep = b.local(), nmp = b.local(), nk = b.local();
    b.c(1).c(0).call(FN_G1_INSERT).op(OP_DROP);
    b.c(0).c(0).st32(O.bfsQ);
    b.c(0).ls(head).c(1).ls(tail).c(1).ls(depthEnd).c(1).ls(count);
    b.forRange(d, () => b.c(0), () => b.c(G1_DEPTH), () => {
      b.lg(d).c(G1_DEPTH - 1).op(OP_LT_S).ls(push);
      b.whileLoop(() => { b.lg(head).lg(depthEnd).op(OP_LT_S); }, () => {
        b.lg(head).c(2).op(OP_SHL).ld32(O.bfsQ).ls(k0);
        b.lg(head).c(1).op(OP_ADD).ls(head);
        b.lg(k0).c(40320).op(OP_REM_U).ls(ep);
        b.lg(k0).c(40320).op(OP_DIV_U).lt(cm).c(24).op(OP_REM_U).ls(mp);
        b.lg(cm).c(24).op(OP_DIV_U).c(1).op(OP_SHL).ld16(O.cpermSymToRaw).ls(cpRaw);
        b.forRange(m2, () => b.c(0), () => b.c(10), () => {
          b.lg(m2).ld8(O.moves2).ls(m);
          b.lg(cpRaw).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.cpermMove18).ls(ncp);
          b.lg(ep).c(10).op(OP_MUL).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.epermMove10).ls(nep);
          b.lg(mp).c(10).op(OP_MUL).lg(m2).op(OP_ADD).ld8(O.mpermMove10).ls(nmp);
          b.lg(ncp).lg(nep).lg(nmp).call(FN_G1_KEY).lt(nk).lg(d).c(1).op(OP_ADD).call(FN_G1_INSERT).if_();
          b.lg(count).c(1).op(OP_ADD).ls(count);
          b.lg(push).if_().lg(tail).c(2).op(OP_SHL).lg(nk).c(1).op(OP_SUB).st32(O.bfsQ).lg(tail).c(1).op(OP_ADD).ls(tail).end();
          b.end();
        });
      });
      b.lg(tail).ls(depthEnd);
    });
    b.lg(count);
  });

  regFn('buildExactP1', 0, false, (b) => {
    const head = b.local(), tail = b.local(), depthEnd = b.local(), d = b.local(), nd = b.local();
    const code = b.local(), push = b.local(), packed = b.local(), fsCls = b.local(), tw = b.local();
    const fb = b.local(), tb = b.local(), sb = b.local(), m = b.local(), nfl = b.local(), nsl = b.local();
    const fsInfo = b.local(), nCls = b.local(), sym = b.local(), twC = b.local(), ss = b.local();
    const base = b.local(), np = b.local(), bIdx = b.local(), sh = b.local(), bv = b.local();
    const s = b.local(), twS = b.local();

    b.c(0).c(0).ld8(O.ex2).c(0xfc).op(OP_AND).st8(O.ex2);
    b.c(0).c(0).st32(O.bfsQ);
    b.c(0).ls(head).c(1).ls(tail).c(1).ls(depthEnd).c(0).ls(d);
    b.whileLoop(() => { b.lg(head).lg(tail).op(OP_LT_S).lg(d).c(7).op(OP_LE_S).op(OP_AND); }, () => {
      b.lg(d).c(1).op(OP_ADD).lt(nd).c(6).op(OP_LE_S).if_(0x7f).c(0).else_().lg(nd).c(6).op(OP_SUB).end().ls(code);
      b.lg(nd).c(7).op(OP_LE_S).ls(push);
      b.whileLoop(() => { b.lg(head).lg(depthEnd).op(OP_LT_S); }, () => {
        b.lg(head).c(2).op(OP_SHL).ld32(O.bfsQ).ls(packed);
        b.lg(head).c(1).op(OP_ADD).ls(head);
        b.lg(packed).c(12).op(OP_SHR_U).ls(fsCls);
        b.lg(packed).c(4095).op(OP_AND).ls(tw);
        b.lg(fsCls).c(1).op(OP_SHL).ld16(O.fsSymToFlip).c(18).op(OP_MUL).ls(fb);
        b.lg(tw).c(18).op(OP_MUL).ls(tb);
        b.lg(fsCls).c(1).op(OP_SHL).ld16(O.fsSymToSlice).c(18).op(OP_MUL).ls(sb);
        b.forRange(m, () => b.c(0), () => b.c(18), () => {
          b.lg(fb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).ls(nfl);
          b.lg(sb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).ls(nsl);
          b.lg(nfl).c(495).op(OP_MUL).lg(nsl).op(OP_ADD).c(2).op(OP_SHL).ld32(O.flipSliceToSym).ls(fsInfo);
          b.lg(fsInfo).c(4).op(OP_SHR_U).ls(nCls);
          b.lg(fsInfo).c(15).op(OP_AND).ls(sym);
          b.lg(tb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).c(4).op(OP_SHL).lg(sym).op(OP_OR).c(1).op(OP_SHL).ld16(O.twistConj).ls(twC);
          b.lg(nCls).c(1).op(OP_SHL).ld16(O.flipSliceSelfSym).ls(ss);
          b.lg(nCls).c(2187).op(OP_MUL).ls(base);
          const emitMark = (twVal: number): void => {
            b.lg(base).lg(twVal).op(OP_ADD).lt(np).c(2).op(OP_SHR_U).ls(bIdx);
            b.lg(np).c(3).op(OP_AND).c(1).op(OP_SHL).ls(sh);
            b.lg(bIdx).ld8(O.ex2).lt(bv).lg(sh).op(OP_SHR_U).c(3).op(OP_AND).c(3).op(OP_EQ).if_();
            b.lg(bIdx).lg(bv).c(3).lg(sh).op(OP_SHL).c(-1).op(OP_XOR).op(OP_AND).lg(code).lg(sh).op(OP_SHL).op(OP_OR).st8(O.ex2);
            b.lg(push).if_().lg(tail).c(2).op(OP_SHL).lg(nCls).c(12).op(OP_SHL).lg(twVal).op(OP_OR).st32(O.bfsQ).lg(tail).c(1).op(OP_ADD).ls(tail).end();
            b.end();
          };
          b.lg(ss).c(1).op(OP_EQ).if_();
          emitMark(twC);
          b.else_();
          b.forRange(s, () => b.c(0), () => b.c(16), () => {
            b.lg(ss).lg(s).op(OP_SHR_U).c(1).op(OP_AND).if_();
            b.lg(twC).c(4).op(OP_SHL).lg(s).op(OP_OR).c(1).op(OP_SHL).ld16(O.twistConj).ls(twS);
            emitMark(twS);
            b.end();
          });
          b.end();
        });
      });
      b.lg(nd).ls(d).lg(tail).ls(depthEnd);
    });
  });

  const rotateTmpPerm = (b: FnB, jLoc: number, targetExpr: () => void, iLoc: number, tLoc: number, kLoc: number): void => {
    b.c(0).ls(kLoc);
    b.whileLoop(() => { b.lg(jLoc).ld8(O.tmpPerm); targetExpr(); b.op(OP_NE); }, () => {
      b.c(0).ld8(O.tmpPerm).ls(tLoc);
      b.forRange(iLoc, () => b.c(0), () => b.lg(jLoc), () => {
        b.lg(iLoc).lg(iLoc).c(1).op(OP_ADD).ld8(O.tmpPerm).st8(O.tmpPerm);
      });
      b.lg(jLoc).lg(tLoc).st8(O.tmpPerm);
      b.lg(kLoc).c(1).op(OP_ADD).ls(kLoc);
    });
  };

  const FN_PERM_IDX_FWD = regFn(null, 4, true, (b) => {
    const [eeOff, start, end, maxB] = [0, 1, 2, 3];
    const a = b.local(), bv = b.local(), x = b.local(), j = b.local(), p = b.local();
    const k = b.local(), i = b.local(), t = b.local();
    b.c(0).ls(a).c(0).ls(bv).c(0).ls(x);
    b.forRange(j, () => b.c(0), () => b.c(12), () => {
      b.lg(eeOff).lg(j).op(OP_ADD).ld8(0).ls(p);
      b.lg(p).c(12).op(OP_GE_S).if_().lg(p).c(12).op(OP_SUB).ls(p).end();
      b.lg(p).lg(start).op(OP_GE_S).lg(p).lg(end).op(OP_LE_S).op(OP_AND).if_();
      b.lg(a).lg(j).c(3).op(OP_SHL).lg(x).c(1).op(OP_ADD).op(OP_OR).c(1).op(OP_SHL).ld16(O.cnk).op(OP_ADD).ls(a);
      b.lg(x).lg(p).st8(O.tmpPerm);
      b.lg(x).c(1).op(OP_ADD).ls(x);
      b.end();
    });
    b.forRev(j, () => b.lg(end).lg(start).op(OP_SUB), () => {
      rotateTmpPerm(b, j, () => { b.lg(start).lg(j).op(OP_ADD); }, i, t, k);
      b.lg(j).c(1).op(OP_ADD).lg(bv).op(OP_MUL).lg(k).op(OP_ADD).ls(bv);
    });
    b.lg(a).lg(maxB).op(OP_MUL).lg(bv).op(OP_ADD);
  });

  const FN_COORD_EXTRACT = regFn('coordExtract', 3, false, (b) => {
    const [ccOff, eeOff, mode] = [0, 1, 2];
    const a = b.local(), bv = b.local(), x = b.local(), j = b.local(), p = b.local();
    const k = b.local(), i = b.local(), t = b.local();
    b.lg(mode).op(OP_EQZ).if_();
    // CPerm -> stCperm[0]
    b.forRange(j, () => b.c(0), () => b.c(8), () => {
      b.lg(j).lg(ccOff).lg(j).op(OP_ADD).ld8(0).c(7).op(OP_AND).st8(O.tmpPerm);
    });
    b.c(0).ls(bv);
    b.forRev(j, () => b.c(7), () => {
      rotateTmpPerm(b, j, () => { b.lg(j); }, i, t, k);
      b.lg(j).c(1).op(OP_ADD).lg(bv).op(OP_MUL).lg(k).op(OP_ADD).ls(bv);
    });
    b.c(0).lg(bv).st32(O.stCperm);
    // FRtoBR -> stFr[0]
    b.c(0).ls(a).c(0).ls(bv).c(0).ls(x);
    b.forRev(j, () => b.c(11), () => {
      b.lg(eeOff).lg(j).op(OP_ADD).ld8(0).ls(p);
      b.lg(p).c(12).op(OP_GE_S).if_().lg(p).c(12).op(OP_SUB).ls(p).end();
      b.lg(p).c(8).op(OP_GE_S).if_();
      b.lg(a).c(11).lg(j).op(OP_SUB).c(3).op(OP_SHL).lg(x).c(1).op(OP_ADD).op(OP_OR).c(1).op(OP_SHL).ld16(O.cnk).op(OP_ADD).ls(a);
      b.c(3).lg(x).op(OP_SUB).lg(p).st8(O.tmpPerm);
      b.lg(x).c(1).op(OP_ADD).ls(x);
      b.end();
    });
    b.forRev(j, () => b.c(3), () => {
      rotateTmpPerm(b, j, () => { b.c(8).lg(j).op(OP_ADD); }, i, t, k);
      b.lg(j).c(1).op(OP_ADD).lg(bv).op(OP_MUL).lg(k).op(OP_ADD).ls(bv);
    });
    b.c(0).lg(a).c(24).op(OP_MUL).lg(bv).op(OP_ADD).st32(O.stFr);
    b.else_();
    // mode === 1: URtoUL, UBtoDF, DLtoDB
    b.c(0).lg(eeOff).c(0).c(2).c(6).call(FN_PERM_IDX_FWD).st32(O.stUr);
    b.c(0).lg(eeOff).c(3).c(5).c(6).call(FN_PERM_IDX_FWD).st32(O.stUb);
    b.c(0).lg(eeOff).c(6).c(7).c(2).call(FN_PERM_IDX_FWD).st32(O.stDl);
    b.end();
  });

  const FN_CHECK_LEAF = regFn(null, 1, false, (b) => {
    const [depth1] = [0];
    const d2Lim = b.local(), vc = b.local(), ve = b.local(), i = b.local(), m = b.local();
    const cp = b.local(), mp = b.local(), cs = b.local(), cap = b.local(), maxP2 = b.local();
    const urtodf = b.local(), ep = b.local(), gd = b.local();
    const m2 = b.local(), ncp = b.local(), nep = b.local(), nmp = b.local(), ngd = b.local();

    b.gg(G_SPENT).c(2).op(OP_ADD).gs(G_SPENT);
    b.gg(G_BEST).c(1).op(OP_SUB).lg(depth1).op(OP_SUB).gg(G_K).op(OP_SUB).lt(d2Lim).c(0).op(OP_LT_S).if_().op(OP_RETURN).end();
    b.gg(G_VALID_C).lt(vc).c(0).op(OP_LT_S).if_();
    b.gg(G_CUR_CC).gg(G_CUR_EE).c(0).call(FN_COORD_EXTRACT);
    b.c(0).ls(vc);
    b.end();
    b.forRange(i, () => b.lg(vc), () => b.lg(depth1), () => {
      b.lg(i).ld8(O.path).ls(m);
      b.lg(i).c(1).op(OP_ADD).c(2).op(OP_SHL).lg(i).c(2).op(OP_SHL).ld32(O.stCperm).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.cpermMove18).st32(O.stCperm);
      b.lg(i).c(1).op(OP_ADD).c(2).op(OP_SHL).lg(i).c(2).op(OP_SHL).ld32(O.stFr).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.FRtoBR).st32(O.stFr);
    });
    b.lg(depth1).gs(G_VALID_C);

    b.lg(depth1).c(2).op(OP_SHL).ld32(O.stCperm).ls(cp);
    b.lg(depth1).c(2).op(OP_SHL).ld32(O.stFr).c(24).op(OP_REM_U).ls(mp);
    b.lg(cp).c(2).op(OP_SHL).ld32(O.cpermToSym).ls(cs);
    b.lg(d2Lim).c(G1_DEPTH).op(OP_LT_S).if_(0x7f).lg(d2Lim).else_().c(G1_DEPTH).end().ls(cap);
    b.gg(G_D).c(9).op(OP_LE_S).lg(d2Lim).c(9).op(OP_GE_S).op(OP_AND).if_(0x7f).c(10).else_().lg(cap).end().ls(maxP2);
    b.lg(cs).c(4).op(OP_SHR_U).c(24).op(OP_MUL)
      .lg(mp).c(4).op(OP_SHL).lg(cs).c(15).op(OP_AND).op(OP_OR).ld8(O.mpermConj).op(OP_ADD)
      .ld8(O.mcpermPrun).lg(maxP2).c(1).op(OP_ADD).op(OP_GT_S).if_().op(OP_RETURN).end();

    b.gg(G_VALID_E).lt(ve).c(0).op(OP_LT_S).if_();
    b.gg(G_CUR_CC).gg(G_CUR_EE).c(1).call(FN_COORD_EXTRACT);
    b.c(0).ls(ve);
    b.end();
    b.forRange(i, () => b.lg(ve), () => b.lg(depth1), () => {
      b.lg(i).ld8(O.path).ls(m);
      b.lg(i).c(1).op(OP_ADD).c(2).op(OP_SHL).lg(i).c(2).op(OP_SHL).ld32(O.stUr).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.URtoUL).st32(O.stUr);
      b.lg(i).c(1).op(OP_ADD).c(2).op(OP_SHL).lg(i).c(2).op(OP_SHL).ld32(O.stUb).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.UBtoDF).st32(O.stUb);
      b.lg(i).c(1).op(OP_ADD).c(2).op(OP_SHL).lg(i).c(2).op(OP_SHL).ld32(O.stDl).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.DLtoDB).st32(O.stDl);
    });
    b.lg(depth1).gs(G_VALID_E);

    b.lg(depth1).c(2).op(OP_SHL).ld32(O.stUr).c(336).op(OP_MUL).lg(depth1).c(2).op(OP_SHL).ld32(O.stUb).op(OP_ADD).c(2).op(OP_SHL).ld32(O.merge).ls(urtodf);
    b.lg(urtodf).c(1).op(OP_SHL).lg(depth1).c(2).op(OP_SHL).ld32(O.stDl).ld8(O.dlToDbBit).op(OP_OR).c(1).op(OP_SHL).ld16(O.mergeEPerm).ls(ep);

    b.lg(cp).lg(ep).lg(mp).call(FN_G1_LOOKUP).ls(gd);
    b.lg(gd).c(0).op(OP_GE_S).lg(gd).lg(d2Lim).c(1).op(OP_ADD).op(OP_LE_S).op(OP_AND).if_();
    b.lg(depth1).lg(cp).lg(ep).lg(mp).c(-1).call(FN_ON_HIT).gs(G_BEST);
    b.op(OP_RETURN).end();

    b.gg(G_D).c(9).op(OP_LE_S).lg(d2Lim).c(9).op(OP_GE_S).op(OP_AND).if_();
    b.forRange(m2, () => b.c(0), () => b.c(10), () => {
      b.lg(m2).ld8(O.moves2).ls(m);
      b.lg(cp).c(18).op(OP_MUL).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.cpermMove18).ls(ncp);
      b.lg(ep).c(10).op(OP_MUL).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.epermMove10).ls(nep);
      b.lg(mp).c(10).op(OP_MUL).lg(m2).op(OP_ADD).ld8(O.mpermMove10).ls(nmp);
      b.lg(ncp).lg(nep).lg(nmp).call(FN_G1_LOOKUP).ls(ngd);
      b.lg(ngd).c(0).op(OP_GE_S).lg(ngd).lg(d2Lim).op(OP_LE_S).op(OP_AND).if_();
      b.lg(depth1).lg(ncp).lg(nep).lg(nmp).lg(m).call(FN_ON_HIT).gs(G_BEST);
      b.op(OP_RETURN).end();
    });
    b.end();
  });

  const FN_P1 = regFn(null, 6, false, (b) => {
    const [depth, togo, fl, tw, sl, last] = [0, 1, 2, 3, 4, 5];
    const fb = b.local(), tb = b.local(), sb = b.local(), nLen = b.local(), nBase = b.local(), i = b.local();
    const m0 = b.local(), tw1 = b.local(), fl1 = b.local(), sl1 = b.local();
    const fb1 = b.local(), tb1 = b.local(), sb1 = b.local(), nLen1 = b.local(), nBase1 = b.local(), j = b.local();
    const m1 = b.local(), tw2 = b.local(), fl2 = b.local(), sl2 = b.local();
    const fb2 = b.local(), tb2 = b.local(), sb2 = b.local(), nLen2 = b.local(), nBase2 = b.local(), q = b.local();
    const m2 = b.local(), ntogo = b.local(), m = b.local(), fsInfo = b.local(), p = b.local(), code = b.local(), ts = b.local();
    const baseIdx = b.local(), survMask = b.local(), thresh = b.local(), idx = b.local();

    b.gg(G_SPENT).c(3).op(OP_ADD).gs(G_SPENT);
    b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).if_().op(OP_RETURN).end();
    b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
    b.clampGlobalMin(G_VALID_E, () => b.lg(depth));

    b.lg(fl).c(18).op(OP_MUL).ls(fb);
    b.lg(tw).c(18).op(OP_MUL).ls(tb);
    b.lg(sl).c(18).op(OP_MUL).ls(sb);
    b.lg(last).ld8(O.next1Len).ls(nLen);
    b.lg(last).c(5).op(OP_SHL).ls(nBase);

    b.lg(togo).c(3).op(OP_EQ).if_();
    b.forRange(i, () => b.c(0), () => b.lg(nLen), (_blk0, cont0) => {
      b.lg(nBase).lg(i).op(OP_ADD).ld8(O.next1).ls(m0);
      b.lg(fb).lg(m0).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).lt(fl1).ld8(O.can2Flip).op(OP_EQZ).brIfTo(cont0);
      b.lg(tb).lg(m0).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).lt(tw1).ld8(O.can2Twist).op(OP_EQZ).brIfTo(cont0);
      b.lg(sb).lg(m0).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).lt(sl1).ld8(O.can2Slice).op(OP_EQZ).brIfTo(cont0);
      b.lg(fl1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).ld8(O.sliceFlip).c(2).op(OP_GT_S).brIfTo(cont0);
      b.lg(tw1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).ld8(O.sliceTwist).c(2).op(OP_GT_S).brIfTo(cont0);
      b.gg(G_SPENT).c(2).op(OP_ADD).gs(G_SPENT);
      b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).if_().op(OP_RETURN).end();
      b.lg(depth).lg(m0).st8(O.path);
      b.lg(fl1).c(18).op(OP_MUL).ls(fb1);
      b.lg(tw1).c(18).op(OP_MUL).ls(tb1);
      b.lg(sl1).c(18).op(OP_MUL).ls(sb1);
      b.lg(m0).c(3).op(OP_DIV_U).lt(p).ld8(O.next1Len).ls(nLen1);
      b.lg(p).c(5).op(OP_SHL).ls(nBase1);
      b.forRange(j, () => b.c(0), () => b.lg(nLen1), (_blk1, cont1) => {
        b.lg(nBase1).lg(j).op(OP_ADD).ld8(O.next1).ls(m1);
        b.lg(sb1).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).lt(sl2).ld8(O.can1Slice).op(OP_EQZ).brIfTo(cont1);
        b.lg(tb1).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).lt(tw2).ld8(O.can1Twist).op(OP_EQZ).brIfTo(cont1);
        b.lg(fb1).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).lt(fl2).ld8(O.can1Flip).op(OP_EQZ).brIfTo(cont1);
        b.lg(depth).c(1).op(OP_ADD).lg(m1).st8(O.path);
        b.lg(fl2).c(18).op(OP_MUL).ls(fb2);
        b.lg(tw2).c(18).op(OP_MUL).ls(tb2);
        b.lg(sl2).c(18).op(OP_MUL).ls(sb2);
        b.lg(m1).c(3).op(OP_DIV_U).lt(p).ld8(O.next1Len).ls(nLen2);
        b.lg(p).c(5).op(OP_SHL).ls(nBase2);
        b.forRange(q, () => b.c(0), () => b.lg(nLen2), () => {
          b.lg(nBase2).lg(q).op(OP_ADD).ld8(O.next1).ls(m2);
          b.lg(m2).ld8(O.inM2).op(OP_EQZ)
            .lg(sb2).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).op(OP_EQZ).op(OP_AND)
            .lg(tb2).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).op(OP_EQZ).op(OP_AND)
            .lg(fb2).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).op(OP_EQZ).op(OP_AND).if_();
          b.lg(depth).c(2).op(OP_ADD).lg(m2).st8(O.path);
          b.lg(depth).c(3).op(OP_ADD).call(FN_CHECK_LEAF);
          b.clampGlobalMin(G_VALID_C, () => b.lg(depth).c(2).op(OP_ADD));
          b.clampGlobalMin(G_VALID_E, () => b.lg(depth).c(2).op(OP_ADD));
          b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_();
          b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
          b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
          b.op(OP_RETURN).end();
          b.end();
        });
        b.clampGlobalMin(G_VALID_C, () => b.lg(depth).c(1).op(OP_ADD));
        b.clampGlobalMin(G_VALID_E, () => b.lg(depth).c(1).op(OP_ADD));
      });
      b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
      b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
    });
    b.op(OP_RETURN);
    b.else_();
    b.lg(togo).c(2).op(OP_EQ).if_();
    b.forRange(i, () => b.c(0), () => b.lg(nLen), (_blk0, cont0) => {
      b.lg(nBase).lg(i).op(OP_ADD).ld8(O.next1).ls(m1);
      b.lg(sb).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).lt(sl1).ld8(O.can1Slice).op(OP_EQZ).brIfTo(cont0);
      b.lg(tb).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).lt(tw1).ld8(O.can1Twist).op(OP_EQZ).brIfTo(cont0);
      b.lg(fb).lg(m1).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).lt(fl1).ld8(O.can1Flip).op(OP_EQZ).brIfTo(cont0);
      b.lg(depth).lg(m1).st8(O.path);
      b.lg(fl1).c(18).op(OP_MUL).ls(fb1);
      b.lg(tw1).c(18).op(OP_MUL).ls(tb1);
      b.lg(sl1).c(18).op(OP_MUL).ls(sb1);
      b.lg(m1).c(3).op(OP_DIV_U).lt(p).ld8(O.next1Len).ls(nLen1);
      b.lg(p).c(5).op(OP_SHL).ls(nBase1);
      b.forRange(j, () => b.c(0), () => b.lg(nLen1), () => {
        b.lg(nBase1).lg(j).op(OP_ADD).ld8(O.next1).ls(m2);
        b.lg(m2).ld8(O.inM2).op(OP_EQZ)
          .lg(sb1).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).op(OP_EQZ).op(OP_AND)
          .lg(tb1).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).op(OP_EQZ).op(OP_AND)
          .lg(fb1).lg(m2).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).op(OP_EQZ).op(OP_AND).if_();
        b.lg(depth).c(1).op(OP_ADD).lg(m2).st8(O.path);
        b.lg(depth).c(2).op(OP_ADD).call(FN_CHECK_LEAF);
        b.clampGlobalMin(G_VALID_C, () => b.lg(depth).c(1).op(OP_ADD));
        b.clampGlobalMin(G_VALID_E, () => b.lg(depth).c(1).op(OP_ADD));
        b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_();
        b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
        b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
        b.op(OP_RETURN).end();
        b.end();
      });
      b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
      b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
    });
    b.op(OP_RETURN);
    b.end();
    b.end();

    b.lg(togo).c(1).op(OP_SUB).ls(ntogo);
    b.lg(ntogo).c(7).op(OP_GE_S).lg(ntogo).c(8).op(OP_LE_S).op(OP_AND).if_();
    b.lg(depth).c(18).op(OP_MUL).ls(baseIdx);
    b.forRange(i, () => b.c(0), () => b.lg(nLen), () => {
      b.lg(nBase).lg(i).op(OP_ADD).ld8(O.next1).ls(m);
      b.lg(fb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).ls(fl1);
      b.lg(tb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).ls(tw1);
      b.lg(sb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).ls(sl1);
      b.lg(baseIdx).lg(i).op(OP_ADD).ls(idx);
      b.lg(idx).lg(m).st8(O.mlpM);
      b.lg(idx).c(1).op(OP_SHL).lg(fl1).st16(O.mlpFl);
      b.lg(idx).c(1).op(OP_SHL).lg(tw1).st16(O.mlpTw);
      b.lg(idx).c(1).op(OP_SHL).lg(sl1).st16(O.mlpSl);
      b.lg(fl1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).c(2).op(OP_SHL).ld32(O.flipSliceToSym).ls(fsInfo);
      b.lg(idx).c(2).op(OP_SHL)
        .lg(fsInfo).c(4).op(OP_SHR_U).c(2187).op(OP_MUL)
        .lg(tw1).c(4).op(OP_SHL).lg(fsInfo).c(15).op(OP_AND).op(OP_OR).c(1).op(OP_SHL).ld16(O.twistConj).op(OP_ADD)
        .st32(O.mlpP);
    });
    b.c(0).ls(survMask);
    b.lg(ntogo).c(6).op(OP_SUB).ls(thresh);
    b.forRange(i, () => b.c(0), () => b.lg(nLen), () => {
      b.lg(baseIdx).lg(i).op(OP_ADD).c(2).op(OP_SHL).ld32(O.mlpP).ls(p);
      b.lg(p).c(2).op(OP_SHR_U).ld8(O.ex2).lg(p).c(3).op(OP_AND).c(1).op(OP_SHL).op(OP_SHR_U).c(3).op(OP_AND)
        .lg(thresh).op(OP_LE_S).if_();
      b.lg(survMask).c(1).lg(i).op(OP_SHL).op(OP_OR).ls(survMask);
      b.end();
    });
    b.whileLoop(() => { b.lg(survMask); }, () => {
      b.lg(survMask).op(OP_CTZ).ls(i);
      b.lg(survMask).lg(survMask).c(1).op(OP_SUB).op(OP_AND).ls(survMask);
      b.lg(baseIdx).lg(i).op(OP_ADD).ls(idx);
      b.lg(idx).ld8(O.mlpM).ls(m);
      b.lg(idx).c(1).op(OP_SHL).ld16(O.mlpFl).ls(fl1);
      b.lg(idx).c(1).op(OP_SHL).ld16(O.mlpTw).ls(tw1);
      b.lg(idx).c(1).op(OP_SHL).ld16(O.mlpSl).ls(sl1);
      b.lg(depth).lg(m).st8(O.path);
      b.lg(depth).c(1).op(OP_ADD).lg(ntogo).lg(fl1).lg(tw1).lg(sl1).lg(m).c(3).op(OP_DIV_U).call(FN_P1);
      b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
      b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
      b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_().op(OP_RETURN).end();
    });
    b.op(OP_RETURN);
    b.end();

    b.forRange(i, () => b.c(0), () => b.lg(nLen), (_blk, cont) => {
      b.lg(nBase).lg(i).op(OP_ADD).ld8(O.next1).ls(m);
      b.lg(fb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).ls(fl1);
      b.lg(sb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).ls(sl1);
      b.lg(ntogo).c(6).op(OP_LE_S).lg(ntogo).c(9).op(OP_GE_S).op(OP_OR).if_();
      b.lg(fl1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).ld8(O.sliceFlip).lg(ntogo).op(OP_GT_S).brIfTo(cont);
      b.lg(tb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).ls(tw1);
      b.lg(tw1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).ld8(O.sliceTwist).lg(ntogo).op(OP_GT_S).brIfTo(cont);
      b.lg(tw1).c(2).op(OP_SHL).ld32(O.twistToSym).ls(ts);
      b.lg(ts).c(4).op(OP_SHR_U).c(11).op(OP_SHL)
        .lg(fl1).c(4).op(OP_SHL).lg(ts).c(15).op(OP_AND).op(OP_OR).c(1).op(OP_SHL).ld16(O.flipConj).op(OP_OR)
        .ld8(O.twistFlipPrun).lg(ntogo).op(OP_GT_S).brIfTo(cont);
      b.else_();
      b.lg(tb).lg(m).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).ls(tw1);
      b.end();
      b.lg(ntogo).c(6).op(OP_EQ).if_();
      b.lg(fl1).c(495).op(OP_MUL).lg(sl1).op(OP_ADD).c(2).op(OP_SHL).ld32(O.flipSliceToSym).ls(fsInfo);
      b.lg(fsInfo).c(4).op(OP_SHR_U).c(2187).op(OP_MUL)
        .lg(tw1).c(4).op(OP_SHL).lg(fsInfo).c(15).op(OP_AND).op(OP_OR).c(1).op(OP_SHL).ld16(O.twistConj).op(OP_ADD).ls(p);
      b.lg(p).c(2).op(OP_SHR_U).ld8(O.ex2).lg(p).c(3).op(OP_AND).c(1).op(OP_SHL).op(OP_SHR_U).c(3).op(OP_AND).if_().brTo(cont).end();
      b.end();
      b.lg(depth).lg(m).st8(O.path);
      b.lg(depth).c(1).op(OP_ADD).lg(ntogo).lg(fl1).lg(tw1).lg(sl1).lg(m).c(3).op(OP_DIV_U).call(FN_P1);
      b.clampGlobalMin(G_VALID_C, () => b.lg(depth));
      b.clampGlobalMin(G_VALID_E, () => b.lg(depth));
      b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_().op(OP_RETURN).end();
    });
    void code;
  });

  const FN_EVAL_STATE = regFn(null, 2, false, (b) => {
    const [ccOff, eeOff] = [0, 1];
    const i = b.local(), tw = b.local(), fl = b.local(), mask = b.local(), v = b.local(), o = b.local();
    const sl = b.local(), d1 = b.local(), ts = b.local(), fsInfo = b.local(), p = b.local();
    const m = b.local(), fb = b.local(), tb = b.local(), sb = b.local();

    b.gg(G_SPENT).c(1).op(OP_ADD).gs(G_SPENT);
    b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).if_().op(OP_RETURN).end();

    b.c(0).ls(tw);
    for (let j = 0; j < 7; j++) {
      b.lg(tw).c(3).op(OP_MUL).lg(ccOff).c(j).op(OP_ADD).ld8(0).c(3).op(OP_SHR_U).op(OP_ADD).ls(tw);
    }
    b.c(0).ls(fl).c(0).ls(mask);
    for (let j = 0; j < 11; j++) {
      b.lg(eeOff).c(j).op(OP_ADD).ld8(0).ls(v);
      b.c(0).ls(o);
      b.lg(v).c(12).op(OP_GE_S).if_().lg(v).c(12).op(OP_SUB).ls(v).c(1).ls(o).end();
      b.lg(fl).c(1).op(OP_SHL).lg(o).op(OP_OR).ls(fl);
      b.lg(v).c(8).op(OP_GE_S).if_().lg(mask).c(1 << j).op(OP_OR).ls(mask).end();
    }
    b.lg(eeOff).c(11).op(OP_ADD).ld8(0).ls(v);
    b.lg(v).c(12).op(OP_GE_S).if_().lg(v).c(12).op(OP_SUB).ls(v).end();
    b.lg(v).c(8).op(OP_GE_S).if_().lg(mask).c(1 << 11).op(OP_OR).ls(mask).end();
    b.lg(mask).c(1).op(OP_SHL).ld16(O.mask12ToSlice).ls(sl);

    b.gg(G_D1).ls(d1);
    b.lg(d1).c(6).op(OP_LE_S).lg(d1).c(9).op(OP_GE_S).op(OP_OR).if_();
    b.lg(fl).c(495).op(OP_MUL).lg(sl).op(OP_ADD).ld8(O.sliceFlip).lg(d1).op(OP_GT_S).if_().op(OP_RETURN).end();
    b.lg(tw).c(495).op(OP_MUL).lg(sl).op(OP_ADD).ld8(O.sliceTwist).lg(d1).op(OP_GT_S).if_().op(OP_RETURN).end();
    b.lg(tw).c(2).op(OP_SHL).ld32(O.twistToSym).ls(ts);
    b.lg(ts).c(4).op(OP_SHR_U).c(11).op(OP_SHL)
      .lg(fl).c(4).op(OP_SHL).lg(ts).c(15).op(OP_AND).op(OP_OR).c(1).op(OP_SHL).ld16(O.flipConj).op(OP_OR)
      .ld8(O.twistFlipPrun).lg(d1).op(OP_GT_S).if_().op(OP_RETURN).end();
    b.end();
    b.lg(d1).c(6).op(OP_GE_S).lg(d1).c(8).op(OP_LE_S).op(OP_AND).if_();
    b.lg(fl).c(495).op(OP_MUL).lg(sl).op(OP_ADD).c(2).op(OP_SHL).ld32(O.flipSliceToSym).ls(fsInfo);
    b.lg(fsInfo).c(4).op(OP_SHR_U).c(2187).op(OP_MUL)
      .lg(tw).c(4).op(OP_SHL).lg(fsInfo).c(15).op(OP_AND).op(OP_OR).c(1).op(OP_SHL).ld16(O.twistConj).op(OP_ADD).ls(p);
    b.lg(p).c(2).op(OP_SHR_U).ld8(O.ex2).lg(p).c(3).op(OP_AND).c(1).op(OP_SHL).op(OP_SHR_U).c(3).op(OP_AND).c(6).op(OP_ADD).lg(d1).op(OP_GT_S).if_().op(OP_RETURN).end();
    b.end();

    b.lg(ccOff).gs(G_CUR_CC).lg(eeOff).gs(G_CUR_EE);
    b.c(-1).gs(G_VALID_C).c(-1).gs(G_VALID_E);
    b.lg(d1).op(OP_EQZ).if_().c(0).call(FN_CHECK_LEAF).op(OP_RETURN).end();
    b.lg(d1).c(1).op(OP_EQ).if_();
    b.lg(fl).c(18).op(OP_MUL).ls(fb).lg(tw).c(18).op(OP_MUL).ls(tb).lg(sl).c(18).op(OP_MUL).ls(sb);
    b.forRange(i, () => b.c(0), () => b.c(18), () => {
      b.lg(i).ld8(O.inM2).op(OP_EQZ)
        .lg(sb).lg(i).op(OP_ADD).c(1).op(OP_SHL).ld16(O.sliceMove).op(OP_EQZ).op(OP_AND)
        .lg(tb).lg(i).op(OP_ADD).c(1).op(OP_SHL).ld16(O.twist).op(OP_EQZ).op(OP_AND)
        .lg(fb).lg(i).op(OP_ADD).c(1).op(OP_SHL).ld16(O.flip).op(OP_EQZ).op(OP_AND).if_();
      b.c(0).lg(i).st8(O.path);
      b.clampGlobalMin(G_VALID_C, () => b.c(0));
      b.clampGlobalMin(G_VALID_E, () => b.c(0));
      b.c(1).call(FN_CHECK_LEAF);
      b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_().op(OP_RETURN).end();
      b.end();
    });
    b.op(OP_RETURN).end();
    b.c(0).lg(d1).lg(fl).lg(tw).lg(sl).c(6).call(FN_P1);
    void m;
  });

  const FN_GEN_SUFFIX = regFn(null, 4, false, (b) => {
    const [pos, srcC, srcE, nf] = [0, 1, 2, 3];
    const k = b.local(), sfxIdx = b.local(), isLast = b.local(), dstC = b.local(), dstE = b.local();
    const len = b.local(), listOff = b.local(), i = b.local(), m = b.local(), lc = b.local();

    b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_().op(OP_RETURN).end();
    b.gg(G_K).ls(k);
    b.lg(k).c(1).op(OP_SUB).lg(pos).op(OP_SUB).ls(sfxIdx);
    b.lg(pos).lg(k).c(1).op(OP_SUB).op(OP_EQ).ls(isLast);
    b.lg(pos).c(1).op(OP_ADD).c(8).op(OP_MUL).c(O.stC).op(OP_ADD).ls(dstC);
    b.lg(pos).c(1).op(OP_ADD).c(12).op(OP_MUL).c(O.stE).op(OP_ADD).ls(dstE);
    b.lg(isLast).if_();
    b.lg(nf).ld8(O.next1RevNG1Len).ls(len);
    b.c(O.next1RevNG1).lg(nf).c(4).op(OP_SHL).op(OP_ADD).ls(listOff);
    b.else_();
    b.lg(nf).ld8(O.next1RevLen).ls(len);
    b.c(O.next1Rev).lg(nf).c(5).op(OP_SHL).op(OP_ADD).ls(listOff);
    b.end();

    b.forRange(i, () => b.c(0), () => b.lg(len), () => {
      b.lg(listOff).lg(i).op(OP_ADD).ld8(0).ls(m);
      b.lg(sfxIdx).lg(m).st8(O.sfx);
      b.lg(m).c(24).op(OP_MUL).ls(lc);
      for (let j = 0; j < 8; j++) {
        b.lg(dstC).c(j).op(OP_ADD).lg(lc).lg(srcC).c(j).op(OP_ADD).ld8(0).op(OP_ADD).ld8(O.leftC).st8(0);
      }
      for (let j = 0; j < 12; j++) {
        b.lg(dstE).c(j).op(OP_ADD).lg(lc).lg(srcE).c(j).op(OP_ADD).ld8(0).op(OP_ADD).ld8(O.leftE).st8(0);
      }
      b.lg(isLast).if_();
      b.lg(dstC).lg(dstE).call(FN_EVAL_STATE);
      b.else_();
      b.lg(pos).c(1).op(OP_ADD).lg(dstC).lg(dstE).lg(m).c(3).op(OP_DIV_U).call(FN_GEN_SUFFIX);
      b.end();
      b.gg(G_SPENT).gg(G_BUDGET).op(OP_GT_S).gg(G_D).gg(G_BEST).op(OP_GE_S).op(OP_OR).if_().op(OP_RETURN).end();
    });
  });

  regFn('runTask', 6, true, (b) => {
    const [fIdx, D, k, d1, bestLen, budget] = [0, 1, 2, 3, 4, 5];
    const c0 = b.local(), e0 = b.local();
    b.lg(D).lg(bestLen).op(OP_GE_S).if_().c(0).op(OP_RETURN).end();
    b.c(0).gs(G_SPENT).lg(budget).gs(G_BUDGET).lg(bestLen).gs(G_BEST).lg(D).gs(G_D).lg(k).gs(G_K).lg(d1).gs(G_D1);
    b.c(O.baseC).lg(fIdx).c(8).op(OP_MUL).op(OP_ADD).ls(c0);
    b.c(O.baseE).lg(fIdx).c(12).op(OP_MUL).op(OP_ADD).ls(e0);
    b.lg(k).op(OP_EQZ).if_();
    b.lg(c0).lg(e0).call(FN_EVAL_STATE);
    b.else_();
    b.c(0).lg(c0).lg(e0).c(6).call(FN_GEN_SUFFIX);
    b.end();
    b.gg(G_SPENT).lg(budget).op(OP_LE_S).if_(0x7f).gg(G_SPENT).else_().lg(budget).end();
  });

  // Serialize WASM module binary
  const ulebArr = (v: number): number[] => { const a: number[] = []; uleb(v, a); return a; };
  const strArr = (s: string): number[] => [...ulebArr(s.length), ...Array.from(s, (ch) => ch.charCodeAt(0))];
  const sec = (id: number, body: number[]): number[] => [id, ...ulebArr(body.length), ...body];

  const typeBody: number[] = [...ulebArr(types.length)];
  for (const t of types) {
    typeBody.push(0x60, ...ulebArr(t.nP), ...Array(t.nP).fill(0x7f), ...(t.hasRet ? [1, 0x7f] : [0]));
  }
  const impBody: number[] = [
    2,
    ...strArr('env'), ...strArr('mem'), 0x02, 0x00, ...ulebArr(WASM_PAGES),
    ...strArr('env'), ...strArr('onHit'), 0x00, 0x00,
  ];
  const fnBody: number[] = [...ulebArr(fns.length), ...fns.map((f) => f.typeIdx)];
  const globBody: number[] = [...ulebArr(N_GLOBALS)];
  for (let i = 0; i < N_GLOBALS; i++) globBody.push(0x7f, 0x01, 0x41, 0x00, 0x0b);
  const exports = fns.filter((f) => f.name !== null);
  const expBody: number[] = [...ulebArr(exports.length)];
  for (const f of exports) expBody.push(...strArr(f.name!), 0x00, ...ulebArr(f.idx));
  const codeBody: number[] = [...ulebArr(fns.length)];
  for (const f of fns) {
    const b = new FnB(f.nParams, 0);
    f.builder(b);
    if (b.stack.length !== 0) throw new Error('WASM unbalanced control stack in fn ' + (f.name ?? f.idx));
    const nLoc = b.nextLocal - f.nParams;
    const body = [...(nLoc > 0 ? [1, ...ulebArr(nLoc), 0x7f] : [0]), ...b.code, OP_END];
    codeBody.push(...ulebArr(body.length), ...body);
  }

  const wasmBytes = Uint8Array.from([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    ...sec(1, typeBody),
    ...sec(2, impBody),
    ...sec(3, fnBody),
    ...sec(6, globBody),
    ...sec(7, expBody),
    ...sec(10, codeBody),
  ]);
  const mod = new WebAssembly.Module(wasmBytes);
  const inst = new WebAssembly.Instance(mod, { env: { mem, onHit } });
  return inst.exports as unknown as WasmEngine;
}

export let wasmEngine!: WasmEngine;
let hitCallback: (d1: number, cp: number, ep: number, mp: number, extraM: number) => number = () => 22;

function g1LookupDist(cp: number, ep: number, mp: number): number {
  return wasmEngine.g1Lookup(cp, ep, mp);
}

export function g1Lookup(cp: number, ep: number, mp: number): { dist: number; prevM2: number; symTotal: number } | null {
  const d = wasmEngine.g1Lookup(cp, ep, mp);
  return d < 0 ? null : { dist: d, prevM2: 0, symTotal: 0 };
}

export function g1Reconstruct(cp0: number, ep0: number, mp0: number): number[] {
  const out: number[] = [];
  let cp = cp0, ep = ep0, mp = mp0;
  let d = g1LookupDist(cp, ep, mp);
  if (d < 0) throw new Error('g1Reconstruct missed state in table');
  while (d > 0) {
    let stepped = false;
    for (let m2 = 0; m2 < 10; m2++) {
      const m = MOVES2[m2];
      const ncp = T.cpermMove18[cp * 18 + m];
      const nep = T.epermMove10[ep * 10 + m2];
      const nmp = T.mpermMove10[mp * 10 + m2];
      if (g1LookupDist(ncp, nep, nmp) === d - 1) {
        out.push(m);
        cp = ncp;
        ep = nep;
        mp = nmp;
        d--;
        stepped = true;
        break;
      }
    }
    if (!stepped) throw new Error('g1Reconstruct stalled at d=' + d);
  }
  return out;
}

export function initTables(): void {
  if (T.ready) return;

  const mem = new WebAssembly.Memory({ initial: WASM_PAGES, maximum: WASM_PAGES });
  const buf = mem.buffer;
  T.mem = mem;

  T.twist = buildMoveTable18U16(true, 'twist', N_TWIST, new Uint16Array(buf, O.twist, N_TWIST * 18));
  T.flip = buildMoveTable18U16(false, 'flip', N_FLIP, new Uint16Array(buf, O.flip, N_FLIP * 18));
  T.FRtoBR = buildMoveTable18U16(false, 'FRtoBR', N_FRtoBR, new Uint16Array(buf, O.FRtoBR, N_FRtoBR * 18));
  T.sliceMove = new Uint16Array(buf, O.sliceMove, N_SLICE1 * 18);
  for (let s = 0; s < N_SLICE1; s++) {
    const base = s * 24 * 18;
    for (let m = 0; m < 18; m++) T.sliceMove[s * 18 + m] = (T.FRtoBR[base + m] / 24) | 0;
  }

  T.URtoUL = buildMoveTable18U16(false, 'URtoUL', N_URtoUL, new Uint16Array(buf, O.URtoUL, N_URtoUL * 18));
  T.UBtoDF = buildMoveTable18U16(false, 'UBtoDF', N_UBtoDF, new Uint16Array(buf, O.UBtoDF, N_UBtoDF * 18));
  T.DLtoDB = buildMoveTable18U16(false, 'DLtoDB', N_DLtoDB, new Uint16Array(buf, O.DLtoDB, N_DLtoDB * 18));
  T.merge = new Int32Array(buf, O.merge, 336 * 336);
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
  T.dlToDbBit = new Uint8Array(buf, O.dlToDbBit, 56);
  for (let idx = 0; idx < 56; idx++) {
    COORD.DLtoDB.set(a, idx);
    let p6 = -1, p7 = -1;
    for (let i = 0; i < 8; i++) {
      if (a.ep[i] === 6) p6 = i;
      else if (a.ep[i] === 7) p7 = i;
    }
    T.dlToDbBit[idx] = p6 < p7 ? 0 : 1;
  }
  T.mergeEPerm = new Uint16Array(buf, O.mergeEPerm, N_URtoDF * 2);
  for (let urtodf = 0; urtodf < N_URtoDF; urtodf++) {
    COORD.URtoDF.set(a, urtodf);
    let s0 = -1, s1 = -1;
    for (let i = 0; i < 8; i++) {
      if (a.ep[i] === -1) {
        if (s0 === -1) s0 = i;
        else s1 = i;
      }
    }
    a.ep[s0] = 6; a.ep[s1] = 7;
    T.mergeEPerm[urtodf * 2] = COORD.EPerm.get(a);
    a.ep[s0] = 7; a.ep[s1] = 6;
    T.mergeEPerm[urtodf * 2 + 1] = COORD.EPerm.get(a);
  }

  T.cpermMove18 = buildPerm8MoveTable(true, 18, Array.from({ length: 18 }, (_, i) => i), new Uint16Array(buf, O.cpermMove18, N_CPERM * 18));
  T.epermMove10 = buildPerm8MoveTable(false, 10, MOVES2, new Uint16Array(buf, O.epermMove10, N_EPERM * 10));
  T.mpermMove10 = new Uint8Array(buf, O.mpermMove10, N_SLICE2 * 10);
  for (let i = 0; i < N_SLICE2; i++) {
    for (let m2 = 0; m2 < 10; m2++) T.mpermMove10[i * 10 + m2] = T.FRtoBR[i * 18 + MOVES2[m2]];
  }
  new Uint8Array(buf, O.moves2, 10).set(MOVES2);
  new Uint8Array(buf, O.inM2, 18).set(IN_MOVES2);

  T.ccombMove10 = new Uint8Array(N_COMB * 10);
  T.ecombMove10 = new Uint8Array(N_COMB * 10);
  T.ccombConj = new Uint8Array(N_COMB * 16);
  T.ecombConj = new Uint8Array(N_COMB * 16);
  const tmpC = new Cube();
  const tmpD = new Cube();
  for (let i = 0; i < N_COMB; i++) {
    setComb4(tmpC.cp, i);
    for (let m2 = 0; m2 < 10; m2++) {
      tmpD.cp = tmpC.cp.slice();
      tmpD.co.fill(0);
      tmpD.turn(MOVES2[m2]);
      T.ccombMove10[i * 10 + m2] = getComb4(tmpD.cp);
    }
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(tmpC, s, tmpD);
      T.ccombConj[i * 16 + s] = getComb4(tmpD.cp);
    }
    setComb4(tmpC.ep, i);
    for (let j = 8; j < 12; j++) tmpC.ep[j] = j;
    for (let m2 = 0; m2 < 10; m2++) {
      tmpD.ep = tmpC.ep.slice();
      tmpD.eo.fill(0);
      tmpD.turn(MOVES2[m2]);
      T.ecombMove10[i * 10 + m2] = getComb4(tmpD.ep);
    }
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(tmpC, s, tmpD);
      T.ecombConj[i * 16 + s] = getComb4(tmpD.ep);
    }
  }

  T.cpermToCComb = new Uint8Array(N_CPERM);
  T.epermToEComb = new Uint8Array(N_EPERM);
  for (let i = 0; i < N_CPERM; i++) {
    COORD.CPerm.set(tmpC, i);
    T.cpermToCComb[i] = getComb4(tmpC.cp);
    COORD.EPerm.set(tmpC, i);
    T.epermToEComb[i] = getComb4(tmpC.ep);
  }

  T.twistConj = new Uint16Array(buf, O.twistConj, N_TWIST * 16);
  buildConjTableSmall('twist', N_TWIST, T.twistConj);
  T.flipConj = new Uint16Array(buf, O.flipConj, N_FLIP * 16);
  buildConjTableSmall('flip', N_FLIP, T.flipConj);
  T.mpermConj = new Uint8Array(buf, O.mpermConj, N_SLICE2 * 16);
  for (let i = 0; i < N_SLICE2; i++) {
    COORD.FRtoBR.set(tmpC, i);
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(tmpC, s, tmpD);
      T.mpermConj[i * 16 + s] = COORD.FRtoBR.get(tmpD);
    }
  }

  T.twistToSym = new Int32Array(buf, O.twistToSym, N_TWIST);
  T.twistSymToRaw = new Uint16Array(N_TWIST_SYM);
  T.twistSelfSym = new Uint16Array(N_TWIST_SYM);
  const nTwistCls = buildSymClasses(N_TWIST, T.twistConj, T.twistToSym, T.twistSymToRaw, T.twistSelfSym, 0x3333);
  if (nTwistCls !== N_TWIST_SYM) throw new Error('TwistSym count mismatch: ' + nTwistCls);

  const cpermConjTmp = new Uint16Array(N_CPERM * 16);
  buildPerm8ConjTable(true, cpermConjTmp);
  T.cpermToSym = new Int32Array(buf, O.cpermToSym, N_CPERM);
  T.cpermSymToRaw = new Uint16Array(buf, O.cpermSymToRaw, N_PERM_SYM);
  T.cpermSelfSym = new Uint16Array(buf, O.cpermSelfSym, N_PERM_SYM);
  const nCPermCls = buildSymClasses(N_CPERM, cpermConjTmp, T.cpermToSym, T.cpermSymToRaw, T.cpermSelfSym);
  if (nCPermCls !== N_PERM_SYM) throw new Error('CPermSym count mismatch: ' + nCPermCls);

  T.epermConj = new Uint16Array(buf, O.epermConj, N_EPERM * 16);
  buildPerm8ConjTable(false, T.epermConj);
  T.epermToSym = new Int32Array(N_EPERM);
  T.epermSymToRaw = new Uint16Array(N_PERM_SYM);
  T.epermSelfSym = new Uint16Array(N_PERM_SYM);
  const nEPermCls = buildSymClasses(N_EPERM, T.epermConj, T.epermToSym, T.epermSymToRaw, T.epermSelfSym);
  if (nEPermCls !== N_PERM_SYM) throw new Error('EPermSym count mismatch: ' + nEPermCls);

  T.sliceTwist = bfsPruning18(N_SLICE1 * N_TWIST, (i, m) => {
    const slice = i % N_SLICE1;
    const twist = (i / N_SLICE1) | 0;
    return T.twist[twist * 18 + m] * N_SLICE1 + T.sliceMove[slice * 18 + m];
  }, new Uint8Array(buf, O.sliceTwist, N_SLICE1 * N_TWIST));
  T.sliceFlip = bfsPruning18(N_SLICE1 * N_FLIP, (i, m) => {
    const slice = i % N_SLICE1;
    const flip = (i / N_SLICE1) | 0;
    return T.flip[flip * 18 + m] * N_SLICE1 + T.sliceMove[slice * 18 + m];
  }, new Uint8Array(buf, O.sliceFlip, N_SLICE1 * N_FLIP));
  T.twistFlipPrun = bfsSymPruning(
    N_TWIST_SYM, N_FLIP, T.twistSymToRaw, T.twistSelfSym,
    T.twist, 18, 18, T.twistToSym, (f, m) => T.flip[f * 18 + m], T.flipConj, false,
    new Uint8Array(buf, O.twistFlipPrun, N_TWIST_SYM * N_FLIP)
  );

  const cpermMove10 = new Uint16Array(N_CPERM * 10);
  for (let i = 0; i < N_CPERM; i++) {
    const base18 = i * 18;
    const base10 = i * 10;
    for (let m2 = 0; m2 < 10; m2++) cpermMove10[base10 + m2] = T.cpermMove18[base18 + MOVES2[m2]];
  }
  T.mcpermPrun = bfsSymPruning(
    N_PERM_SYM, N_SLICE2, T.cpermSymToRaw, T.cpermSelfSym,
    cpermMove10, 10, 10, T.cpermToSym, (mp, m2) => T.mpermMove10[mp * 10 + m2], T.mpermConj, false,
    new Uint8Array(buf, O.mcpermPrun, N_PERM_SYM * N_SLICE2)
  );
  T.mepermPrun = bfsSymPruning(
    N_PERM_SYM, N_SLICE2, T.epermSymToRaw, T.epermSelfSym,
    T.epermMove10, 10, 10, T.epermToSym, (mp, m2) => T.mpermMove10[mp * 10 + m2], T.mpermConj, false
  );
  T.epermCCombPPrun = bfsSymPruning(
    N_PERM_SYM, N_COMB * N_PARITY, T.epermSymToRaw, T.epermSelfSym,
    T.epermMove10, 10, 10, T.epermToSym,
    (cp, m2) => (T.ccombMove10[(cp >> 1) * 10 + m2] << 1) | PARITY_MOVE[cp & 1][MOVES2[m2]], T.ccombConj, true
  );
  T.cpermECombPPrun = bfsSymPruning(
    N_PERM_SYM, N_COMB * N_PARITY, T.cpermSymToRaw, T.cpermSelfSym,
    cpermMove10, 10, 10, T.cpermToSym,
    (ep, m2) => (T.ecombMove10[(ep >> 1) * 10 + m2] << 1) | PARITY_MOVE[ep & 1][MOVES2[m2]], T.ecombConj, true
  );

  // FlipSlice symmetry mapping into WASM memory
  const sliceConj = new Uint16Array(N_SLICE1 * 16);
  const sliceFlipMask = new Uint16Array(N_SLICE1 * 16);
  for (let sl = 0; sl < N_SLICE1; sl++) {
    COORD.FRtoBR.set(tmpC, sl * 24);
    let e = 0;
    for (let i = 0; i < 12; i++) if (tmpC.ep[i] === -1) tmpC.ep[i] = e++;
    tmpC.eo.fill(0);
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(tmpC, s, tmpD);
      sliceConj[sl * 16 + s] = (COORD.FRtoBR.get(tmpD) / 24) | 0;
      sliceFlipMask[sl * 16 + s] = COORD.flip.get(tmpD);
    }
  }
  T.flipSliceToSym = new Int32Array(buf, O.flipSliceToSym, N_FLIPSLICE).fill(-1);
  T.flipSliceSelfSym = new Uint16Array(buf, O.flipSliceSelfSym, N_FLIPSLICE_SYM);
  T.fsSymToFlip = new Uint16Array(buf, O.fsSymToFlip, N_FLIPSLICE_SYM);
  T.fsSymToSlice = new Uint16Array(buf, O.fsSymToSlice, N_FLIPSLICE_SYM);
  let clsCount = 0;
  for (let fs = 0; fs < N_FLIPSLICE; fs++) {
    if (T.flipSliceToSym[fs] !== -1) continue;
    const flip = (fs / N_SLICE1) | 0;
    const sl = fs % N_SLICE1;
    const cls = clsCount++;
    T.fsSymToFlip[cls] = flip;
    T.fsSymToSlice[cls] = sl;
    let mask = 0;
    for (let s = 0; s < 16; s++) {
      const nf = T.flipConj[flip * 16 + s] ^ sliceFlipMask[sl * 16 + s];
      const nsl = sliceConj[sl * 16 + s];
      const nfs = nf * N_SLICE1 + nsl;
      if (nfs === fs) mask |= 1 << s;
      if (T.flipSliceToSym[nfs] === -1) T.flipSliceToSym[nfs] = (cls << 4) | symInv[s];
    }
    T.flipSliceSelfSym[cls] = mask;
  }
  if (clsCount !== N_FLIPSLICE_SYM) throw new Error('FlipSliceSym count mismatch: ' + clsCount);

  // L1 pruning & suffix lookup tables in WASM memory
  T.can1Slice = new Uint8Array(buf, O.can1Slice, N_SLICE1);
  T.can1Twist = new Uint8Array(buf, O.can1Twist, N_TWIST);
  T.can1Flip = new Uint8Array(buf, O.can1Flip, N_FLIP);
  for (let m = 0; m < 18; m++) {
    if (IN_MOVES2[m]) continue;
    const invM = ((m / 3) | 0) * 3 + (2 - (m % 3));
    T.can1Slice[T.sliceMove[invM]] = 1;
    T.can1Twist[T.twist[invM]] = 1;
    T.can1Flip[T.flip[invM]] = 1;
  }
  T.can2Slice = new Uint8Array(buf, O.can2Slice, N_SLICE1);
  T.can2Twist = new Uint8Array(buf, O.can2Twist, N_TWIST);
  T.can2Flip = new Uint8Array(buf, O.can2Flip, N_FLIP);
  for (let s = 0; s < N_SLICE1; s++) for (let m = 0; m < 18; m++) if (T.can1Slice[T.sliceMove[s * 18 + m]]) { T.can2Slice[s] = 1; break; }
  for (let t = 0; t < N_TWIST; t++) for (let m = 0; m < 18; m++) if (T.can1Twist[T.twist[t * 18 + m]]) { T.can2Twist[t] = 1; break; }
  for (let f = 0; f < N_FLIP; f++) for (let m = 0; m < 18; m++) if (T.can1Flip[T.flip[f * 18 + m]]) { T.can2Flip[f] = 1; break; }

  T.leftC = new Uint8Array(buf, O.leftC, 18 * 24);
  T.leftE = new Uint8Array(buf, O.leftE, 18 * 24);
  for (let m = 0; m < 18; m++) {
    const mc = new Cube().turn(m);
    for (let p = 0; p < 8; p++) for (let o = 0; o < 3; o++) T.leftC[m * 24 + (o * 8 + p)] = ((mc.co[p] + o) % 3) * 8 + mc.cp[p];
    for (let p = 0; p < 12; p++) for (let o = 0; o < 2; o++) T.leftE[m * 24 + (o * 12 + p)] = (mc.eo[p] ^ o) * 12 + mc.ep[p];
  }
  T.mask12ToSlice = new Uint16Array(buf, O.mask12ToSlice, 4096);
  for (let sl = 0; sl < N_SLICE1; sl++) {
    COORD.FRtoBR.set(tmpC, sl * 24);
    let mask = 0;
    for (let i = 0; i < 12; i++) if (tmpC.ep[i] >= 8) mask |= 1 << i;
    T.mask12ToSlice[mask] = sl;
  }

  const next1U8 = new Uint8Array(buf, O.next1, 7 * 32);
  const next1LenU8 = new Uint8Array(buf, O.next1Len, 7);
  const next1RevU8 = new Uint8Array(buf, O.next1Rev, 7 * 32);
  const next1RevLenU8 = new Uint8Array(buf, O.next1RevLen, 7);
  const next1RevNG1U8 = new Uint8Array(buf, O.next1RevNG1, 7 * 16);
  const next1RevNG1LenU8 = new Uint8Array(buf, O.next1RevNG1Len, 7);
  for (let f = 0; f < 7; f++) {
    next1U8.set(NEXT1[f], f * 32);
    next1LenU8[f] = NEXT1[f].length;
    next1RevU8.set(NEXT1_REV[f], f * 32);
    next1RevLenU8[f] = NEXT1_REV[f].length;
    next1RevNG1U8.set(NEXT1_REV_NONG1[f], f * 16);
    next1RevNG1LenU8[f] = NEXT1_REV_NONG1[f].length;
  }
  const cnkU16 = new Uint16Array(buf, O.cnk, 12 * 8);
  for (let n = 0; n < 12; n++) for (let r = 0; r < 8; r++) cnkU16[n * 8 + r] = Cnk(n, r);

  T.ex2 = new Uint8Array(buf, O.ex2, N_EX2_BYTES).fill(0xff);
  T.g1Keys = new Uint32Array(buf, O.g1Keys, G1_HASH_SIZE);
  T.g1Dists = new Uint8Array(buf, O.g1Dists, G1_HASH_SIZE);

  wasmEngine = compileWasmEngine(mem, (d1, cp, ep, mp, extraM) => hitCallback(d1, cp, ep, mp, extraM));
  wasmEngine.buildExactP1();
  const g1Count = wasmEngine.buildG1Hash();
  if (g1Count !== 1737491) throw new Error('G1 hash count mismatch: ' + g1Count);

  T.ready = true;
}

export function dist1(flip: number, twist: number, slice: number): number {
  const fsInfo = T.flipSliceToSym[flip * N_SLICE1 + slice];
  const p = (fsInfo >> 4) * N_TWIST + T.twistConj[(twist << 4) | (fsInfo & 15)];
  const code = (T.ex2[p >> 2] >> ((p & 3) << 1)) & 3;
  const exMin = code === 0 ? 0 : code + 6;
  const a = T.sliceFlip[N_SLICE1 * flip + slice];
  const c = T.sliceTwist[N_SLICE1 * twist + slice];
  const ts = T.twistToSym[twist];
  const d = T.twistFlipPrun[((ts >> 4) << 11) | T.flipConj[(flip << 4) | (ts & 15)]];
  let mx = exMin;
  if (a > mx) mx = a;
  if (c > mx) mx = c;
  if (d > mx) mx = d;
  return mx;
}

export function dist2(cperm: number, eperm: number, mperm: number, parity: number): number {
  const cs = T.cpermToSym[cperm];
  const cCls = cs >> 4;
  const cSym = cs & 15;
  const es = T.epermToSym[eperm];
  const eCls = es >> 4;
  const eSym = es & 15;
  const d1 = T.mcpermPrun[cCls * 24 + T.mpermConj[mperm * 16 + cSym]];
  const d2 = T.mepermPrun[eCls * 24 + T.mpermConj[mperm * 16 + eSym]];
  const cc = T.cpermToCComb[cperm];
  const d3 = T.epermCCombPPrun[eCls * 140 + ((T.ccombConj[cc * 16 + eSym] << 1) | parity)];
  const ec = T.epermToEComb[eperm];
  const d4 = T.cpermECombPPrun[cCls * 140 + ((T.ecombConj[ec * 16 + cSym] << 1) | parity)];
  let mx = d1 > d2 ? d1 : d2;
  if (d3 > mx) mx = d3;
  if (d4 > mx) mx = d4;
  return mx;
}

// ---------------------------------------------------------------- 6-Axis WASM Search & Priority Scheduler

interface SearchTask {
  D: number;
  tier: number;
  k: number;
  d1: number;
  fIdx: number;
}

const ALL_TASKS: SearchTask[] = (() => {
  const tasks: SearchTask[] = [];
  const add = (D: number, tier: number, kList: number[]) => {
    for (const k of kList) {
      if (k > (D >> 1)) continue;
      const d1 = D - k;
      const fStep = k === d1 ? 2 : 1;
      for (let fIdx = 0; fIdx < 6; fIdx += fStep) tasks.push({ D, tier, k, d1, fIdx });
    }
  };
  for (let D = 6; D <= 11; D++) add(D, D, [3, 2, 4, 1, 0]);
  add(12, 12.0, [3, 2, 4, 1, 0]);
  add(11, 12.3, [5]);
  add(12, 12.6, [5]);
  add(13, 13.0, [4, 3, 2, 5, 1, 0]);
  add(13, 13.5, [6]);
  add(14, 14.2, [4, 3, 2, 5, 1, 0]);
  return tasks;
})();

interface CubeState {
  origCube: Cube;
  baseC: Uint8Array;
  baseE: Uint8Array;
  bestLen: number;
  bestMoves: number[];
  taskIdx: number;
  spent: number;
}

function quickUpperBound(origCube: Cube): { moves: number[]; spent: number } {
  const c0 = origCube.clone();
  const c1 = conjugateURF(origCube, 1);
  const c2 = conjugateURF(origCube, 2);
  const baseCubes = [c0, c0.invert(), c1, c1.invert(), c2, c2.invert()];
  const path = new Int8Array(32);
  const stCp = new Int32Array(16), stFr = new Int32Array(16), stPa = new Int8Array(16);
  const stUr = new Int32Array(16), stUb = new Int32Array(16), stDl = new Int32Array(16);
  let bestMoves: number[] = [];
  let bestLen = 23;
  let totalSpent = 0;
  let leafCp = 0, leafEp = 0, leafMp = 0, leafD = 0;

  const phase2 = (depth: number, togo: number, cp: number, ep: number, mp: number, par: number, last: number): boolean => {
    totalSpent++;
    if (dist2(cp, ep, mp, par) > togo) return false;
    const next = NEXT2[last];
    if (togo === G1_DEPTH + 1) {
      for (let i = 0; i < next.length; i++) {
        const m2 = next[i], m = MOVES2[m2];
        const ncp = T.cpermMove18[cp * 18 + m];
        const nep = T.epermMove10[ep * 10 + m2];
        const nmp = T.mpermMove10[mp * 10 + m2];
        if (g1LookupDist(ncp, nep, nmp) >= 0) {
          path[depth] = m;
          leafCp = ncp; leafEp = nep; leafMp = nmp; leafD = depth + 1;
          return true;
        }
      }
      return false;
    }
    for (let i = 0; i < next.length; i++) {
      const m2 = next[i], m = MOVES2[m2];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, T.cpermMove18[cp * 18 + m], T.epermMove10[ep * 10 + m2], T.mpermMove10[mp * 10 + m2], PARITY_MOVE[par][m], (m / 3) | 0)) {
        return true;
      }
    }
    return false;
  };

  for (let pass = 0; pass < 2 && bestMoves.length === 0; pass++) {
    if (pass === 1) bestLen = 27;
    for (let fIdx = 0; fIdx < 6; fIdx++) {
      const fc = baseCubes[fIdx];
      const fl0 = COORD.flip.get(fc), tw0 = COORD.twist.get(fc), fr0 = COORD.FRtoBR.get(fc), sl0 = (fr0 / 24) | 0;
      stCp[0] = COORD.CPerm.get(fc); stFr[0] = fr0; stPa[0] = cornerParity(fc);
      stUr[0] = COORD.URtoUL.get(fc); stUb[0] = COORD.UBtoDF.get(fc); stDl[0] = COORD.DLtoDB.get(fc);
      let vc = 0, ve = 0, found = false, budget = pass === 0 ? 2500 : 120000, spent = 0;
      const p1 = (depth: number, togo: number, fl: number, tw: number, sl: number, last: number): void => {
        if (++spent > budget || found) return;
        totalSpent++;
        if (dist1(fl, tw, sl) > togo) return;
        if (togo === 0) {
          for (let i = vc; i < depth; i++) {
            const m = path[i];
            stCp[i + 1] = T.cpermMove18[stCp[i] * 18 + m];
            stFr[i + 1] = T.FRtoBR[stFr[i] * 18 + m];
            stPa[i + 1] = PARITY_MOVE[stPa[i]][m];
          }
          vc = depth;
          const cp = stCp[depth], mp = stFr[depth] % 24, par = stPa[depth];
          const lim = bestLen - 1 - depth;
          if (lim < 0) return;
          const cs = T.cpermToSym[cp];
          if (T.mcpermPrun[(cs >> 4) * 24 + T.mpermConj[mp * 16 + (cs & 15)]] > lim + (depth > 0 ? 1 : 0)) return;
          for (let i = ve; i < depth; i++) {
            const m = path[i];
            stUr[i + 1] = T.URtoUL[stUr[i] * 18 + m];
            stUb[i + 1] = T.UBtoDF[stUb[i] * 18 + m];
            stDl[i + 1] = T.DLtoDB[stDl[i] * 18 + m];
          }
          ve = depth;
          const urdf = T.merge[stUr[depth] * 336 + stUb[depth]];
          const ep = T.mergeEPerm[(urdf << 1) | T.dlToDbBit[stDl[depth]]];
          const d2min = dist2(cp, ep, mp, par);
          if (d2min > lim + (depth > 0 ? 1 : 0)) return;
          const gd = g1LookupDist(cp, ep, mp);
          if (gd >= 0 && gd <= lim + (depth > 0 ? 1 : 0)) {
            const mapped = simplifyMoves(mapMovesBack(Array.from(path.subarray(0, depth)).concat(g1Reconstruct(cp, ep, mp)), fIdx));
            if (mapped.length < bestLen && origCube.clone().apply(mapped).isSolved()) { bestLen = mapped.length; bestMoves = mapped; found = true; }
            return;
          }
          const lastF = depth ? (path[depth - 1] / 3) | 0 : 6;
          for (let d2 = Math.max(G1_DEPTH + 1, d2min); d2 <= lim; d2++) {
            if (phase2(depth, d2, cp, ep, mp, par, lastF)) {
              const mapped = simplifyMoves(mapMovesBack(Array.from(path.subarray(0, leafD)).concat(g1Reconstruct(leafCp, leafEp, leafMp)), fIdx));
              if (mapped.length < bestLen && origCube.clone().apply(mapped).isSolved()) { bestLen = mapped.length; bestMoves = mapped; found = true; }
              return;
            }
          }
          return;
        }
        if (vc > depth) vc = depth;
        if (ve > depth) ve = depth;
        const next = NEXT1[last];
        for (let i = 0; i < next.length; i++) {
          const m = next[i];
          if (togo === 1 && IN_MOVES2[m]) continue;
          path[depth] = m;
          p1(depth + 1, togo - 1, T.flip[fl * 18 + m], T.twist[tw * 18 + m], T.sliceMove[sl * 18 + m], (m / 3) | 0);
          if (vc > depth) vc = depth;
          if (ve > depth) ve = depth;
          if (found || spent > budget) return;
        }
      };
      for (let d1 = dist1(fl0, tw0, sl0); d1 < bestLen && !found && spent < budget; d1++) {
        p1(0, d1, fl0, tw0, sl0, 6);
      }
      if (pass === 1 && bestMoves.length > 0) break;
    }
  }
  return { moves: bestMoves, spent: totalSpent };
}

function makeCubeState(origCube: Cube): CubeState {
  if (origCube.isSolved()) {
    return { origCube, baseC: new Uint8Array(48), baseE: new Uint8Array(72), bestLen: 0, bestMoves: [], taskIdx: ALL_TASKS.length, spent: 0 };
  }
  const c0 = origCube.clone();
  const c1 = conjugateURF(origCube, 1);
  const c2 = conjugateURF(origCube, 2);
  const baseCubes = [c0, c0.invert(), c1, c1.invert(), c2, c2.invert()];
  const baseC = new Uint8Array(48);
  const baseE = new Uint8Array(72);
  for (let f = 0; f < 6; f++) {
    const bc = baseCubes[f];
    for (let i = 0; i < 8; i++) baseC[f * 8 + i] = bc.co[i] * 8 + bc.cp[i];
    for (let i = 0; i < 12; i++) baseE[f * 12 + i] = bc.eo[i] * 12 + bc.ep[i];
  }
  const q = quickUpperBound(origCube);
  return {
    origCube,
    baseC,
    baseE,
    bestLen: q.moves.length > 0 ? q.moves.length : 28,
    bestMoves: q.moves,
    taskIdx: 0,
    spent: q.spent,
  };
}

let activeState: CubeState | null = null;

function runWasmTask(state: CubeState, task: SearchTask, taskBudget: number): number {
  if (task.D >= state.bestLen) return 0;
  const buf = T.mem.buffer;
  const memU8 = new Uint8Array(buf);
  if (activeState !== state) {
    memU8.set(state.baseC, O.baseC);
    memU8.set(state.baseE, O.baseE);
    activeState = state;
  }
  hitCallback = (depth1, cp, ep, mp, extraM) => {
    const raw: number[] = [];
    for (let i = 0; i < depth1; i++) raw.push(memU8[O.path + i]);
    if (extraM >= 0) raw.push(extraM);
    const tail = g1Reconstruct(cp, ep, mp);
    for (let i = 0; i < tail.length; i++) raw.push(tail[i]);
    for (let i = 0; i < task.k; i++) raw.push(memU8[O.sfx + i]);
    const mapped = simplifyMoves(mapMovesBack(raw, task.fIdx));
    if (mapped.length < state.bestLen && state.origCube.clone().apply(mapped).isSolved()) {
      state.bestLen = mapped.length;
      state.bestMoves = mapped;
    }
    return state.bestLen;
  };
  return wasmEngine.runTask(task.fIdx, task.D, task.k, task.d1, state.bestLen, taskBudget);
}

export function solveCube6Axis(origCube: Cube, nodeBudget: number): { moves: number[]; nodes: number } {
  initTables();
  if (origCube.isSolved()) return { moves: [], nodes: 0 };
  const s = makeCubeState(origCube);
  while (s.taskIdx < ALL_TASKS.length && s.spent < nodeBudget) {
    s.spent += runWasmTask(s, ALL_TASKS[s.taskIdx++], nodeBudget - s.spent);
  }
  return { moves: s.bestMoves, nodes: s.spent };
}

export function solveBatch(cubes: Cube[], totalWorkBudget: number): number[][] {
  initTables();
  const states = cubes.map(makeCubeState);
  let totalSpent = states.reduce((acc, s) => acc + s.spent, 0);

  // Pass 1: fast D <= 11 tiers across all cubes
  for (const s of states) {
    while (s.taskIdx < ALL_TASKS.length && ALL_TASKS[s.taskIdx].tier <= 11 && totalSpent < totalWorkBudget) {
      const sp = runWasmTask(s, ALL_TASKS[s.taskIdx++], Math.min(5_000_000, totalWorkBudget - totalSpent));
      s.spent += sp;
      totalSpent += sp;
    }
  }

  // Pass 2: balanced priority scheduler across remaining tasks
  const TASK_CAP = 25_000_000;
  while (totalSpent < totalWorkBudget) {
    let bestIdx = -1;
    let bestPrio = -1e9;
    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      if (s.taskIdx >= ALL_TASKS.length) continue;
      const t = ALL_TASKS[s.taskIdx];
      if (t.D >= s.bestLen) {
        s.taskIdx = ALL_TASKS.length;
        continue;
      }
      const prio = s.bestLen * 10 - t.tier * 20 - s.spent / 1e9;
      if (prio > bestPrio) {
        bestPrio = prio;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const s = states[bestIdx];
    const sp = runWasmTask(s, ALL_TASKS[s.taskIdx++], Math.min(TASK_CAP, totalWorkBudget - totalSpent));
    s.spent += sp;
    totalSpent += sp;
  }

  return states.map((s) => s.bestMoves);
}

// ---------------------------------------------------------------- Entrypoint

function main(): void {
  const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const O_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  initTables();
  const ids = readdirSync(I).sort();
  const cubes = ids.map((id) => {
    const c = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
    if (c === null) throw new Error(`${id}/cube.txt names no cube`);
    return c;
  });
  const GLOBAL_WORK_BUDGET = 175_000_000;
  const solutions = solveBatch(cubes, GLOBAL_WORK_BUDGET);
  for (let i = 0; i < ids.length; i++) {
    mkdirSync(join(O_DIR, ids[i]), { recursive: true });
    writeFileSync(join(O_DIR, ids[i], 'solution.txt'), solutions[i].map(moveName).join(' ') + '\n');
  }
}

const isMain = process.argv[1] && (process.argv[1].endsWith('main.ts') || process.argv[1].endsWith('main.mjs'));
if (isMain) main();
