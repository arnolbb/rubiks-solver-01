// 6-Axis Deterministic Kociemba Two-Phase Rubik's Cube Solver (Cycle 3: D4h Symmetry + Depth-7 G1 Hash Table)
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
const moveConj2 = new Uint8Array(10 * 16);
const invMove2 = new Uint8Array(10);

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
  for (let m2 = 0; m2 < 10; m2++) {
    const m = MOVES2[m2];
    const invM = ((m / 3) | 0) * 3 + (2 - (m % 3));
    invMove2[m2] = M_TO_M2[invM];
    for (let s = 0; s < 16; s++) {
      moveConj2[m2 * 16 + s] = M_TO_M2[moveConj[m * 16 + s]];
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
const EXACT_P1_EXPAND = 7; // marks exact 0..8, unknown = 9
const EXACT_P1_UNKNOWN = 9;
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

export const G1_DEPTH = 7;
const G1_HASH_BITS = 18;
const G1_HASH_SIZE = 1 << G1_HASH_BITS; // 262,144 slots
const G1_HASH_MASK = G1_HASH_SIZE - 1;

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
  flipSliceSymToRaw: Int32Array;
  flipSliceSelfSym: Uint16Array;
  exactP1: Uint8Array;
  can1Slice: Uint8Array;
  can1Twist: Uint8Array;
  can1Flip: Uint8Array;
  mcpermPrun: Uint8Array;
  mepermPrun: Uint8Array;
  epermCCombPPrun: Uint8Array;
  cpermECombPPrun: Uint8Array;
  g1Key1: Uint32Array;
  g1Val: Uint16Array;
}

export const T = { ready: false } as Tables;

function buildMoveTable18U16(corners: boolean, coord: keyof typeof COORD, size: number): Uint16Array {
  const table = new Uint16Array(size * 18);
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
function buildPerm8MoveTable(isCorner: boolean, nMoves: number, movesList: number[]): Uint16Array {
  const size = 40320;
  const table = new Uint16Array(size * nMoves);
  const perm = new Int8Array(8);
  const nextPerm = new Int8Array(8);
  const our = new Int8Array(8);
  const basicMaps = movesList.map((m) => {
    const c = new Cube().turn(m);
    return isCorner ? Int8Array.from(c.cp.slice(0, 8)) : Int8Array.from(c.ep.slice(0, 8));
  });

  // Precompute factoradic decode/encode directly on 8 elements
  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];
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
  void FACT;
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

function bfsPruning18(size: number, next: (i: number, m: number) => number): Uint8Array {
  const table = new Uint8Array(size).fill(255);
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
  coordHasParity: boolean
): Uint8Array {
  const total = nCls * nCoord;
  const table = new Uint8Array(total).fill(255);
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

// Canonicalize (cperm, eperm, mperm) -> [key1, epermCanon, mpermCanon, symTotal]
// where symTotal satisfies conj((cp, ep, mp), symTotal) == (symToRaw[cCls], epCanon, mpCanon)
function g1Canon(cp: number, ep: number, mp: number): [number, number, number, number] {
  const cs = T.cpermToSym[cp];
  const cCls = cs >> 4;
  const cSym = cs & 15;
  let epC = T.epermConj[ep * 16 + cSym];
  let mpC = T.mpermConj[mp * 16 + cSym];
  let symTotal = cSym;
  const ss = T.cpermSelfSym[cCls];
  if (ss !== 1) {
    let bestPair = (epC << 5) | mpC;
    for (let s = 1; s < 16; s++) {
      if (((ss >> s) & 1) === 0) continue;
      const es = T.epermConj[epC * 16 + s];
      const ms = T.mpermConj[mpC * 16 + s];
      const pair = (es << 5) | ms;
      if (pair < bestPair) {
        bestPair = pair;
        symTotal = symMult[s * 16 + cSym];
      }
    }
    epC = bestPair >> 5;
    mpC = bestPair & 31;
  }
  return [(cCls << 16) | epC, epC, mpC, symTotal];
}

function g1HashInsert(key1: number, mp: number, prevM2: number, dist: number): boolean {
  let h = (Math.imul(key1 ^ (mp << 23), 0x9e3779b1) >>> (32 - G1_HASH_BITS)) & G1_HASH_MASK;
  const k1 = key1 >>> 0;
  for (;;) {
    const existing = T.g1Val[h];
    if (existing === 0) {
      T.g1Key1[h] = k1;
      T.g1Val[h] = (mp << 8) | (prevM2 << 4) | (dist + 1);
      return true;
    }
    if (T.g1Key1[h] === k1 && (existing >> 8) === mp) {
      return false;
    }
    h = (h + 1) & G1_HASH_MASK;
  }
}

export function g1Lookup(cp: number, ep: number, mp: number): { dist: number; prevM2: number; symTotal: number } | null {
  const cs = T.cpermToSym[cp];
  const cCls = cs >> 4;
  const cSym = cs & 15;
  let epC = T.epermConj[ep * 16 + cSym];
  let mpC = T.mpermConj[mp * 16 + cSym];
  let symTotal = cSym;
  const ss = T.cpermSelfSym[cCls];
  if (ss !== 1) {
    let bestPair = (epC << 5) | mpC;
    for (let s = 1; s < 16; s++) {
      if (((ss >> s) & 1) === 0) continue;
      const es = T.epermConj[epC * 16 + s];
      const ms = T.mpermConj[mpC * 16 + s];
      const pair = (es << 5) | ms;
      if (pair < bestPair) {
        bestPair = pair;
        symTotal = symMult[s * 16 + cSym];
      }
    }
    epC = bestPair >> 5;
    mpC = bestPair & 31;
  }
  const k1 = ((cCls << 16) | epC) >>> 0;
  let h = (Math.imul(k1 ^ (mpC << 23), 0x9e3779b1) >>> (32 - G1_HASH_BITS)) & G1_HASH_MASK;
  for (;;) {
    const val = T.g1Val[h];
    if (val === 0) return null;
    if (T.g1Key1[h] === k1 && (val >> 8) === mpC) {
      return { dist: (val & 15) - 1, prevM2: (val >> 4) & 15, symTotal };
    }
    h = (h + 1) & G1_HASH_MASK;
  }
}

// Fast inline lookup returning dist (-1 if not found) with zero object allocations
function g1LookupDist(cp: number, ep: number, mp: number): number {
  const cs = T.cpermToSym[cp];
  const cCls = cs >> 4;
  const cSym = cs & 15;
  let epC = T.epermConj[ep * 16 + cSym];
  let mpC = T.mpermConj[mp * 16 + cSym];
  const ss = T.cpermSelfSym[cCls];
  if (ss !== 1) {
    let bestPair = (epC << 5) | mpC;
    for (let s = 1; s < 16; s++) {
      if (((ss >> s) & 1) === 0) continue;
      const pair = (T.epermConj[epC * 16 + s] << 5) | T.mpermConj[mpC * 16 + s];
      if (pair < bestPair) bestPair = pair;
    }
    epC = bestPair >> 5;
    mpC = bestPair & 31;
  }
  const k1 = ((cCls << 16) | epC) >>> 0;
  let h = (Math.imul(k1 ^ (mpC << 23), 0x9e3779b1) >>> (32 - G1_HASH_BITS)) & G1_HASH_MASK;
  for (;;) {
    const val = T.g1Val[h];
    if (val === 0) return -1;
    if (T.g1Key1[h] === k1 && (val >> 8) === mpC) return (val & 15) - 1;
    h = (h + 1) & G1_HASH_MASK;
  }
}

export function g1Reconstruct(cp0: number, ep0: number, mp0: number): number[] {
  const out: number[] = [];
  let cp = cp0;
  let ep = ep0;
  let mp = mp0;
  for (let step = 0; step < G1_DEPTH; step++) {
    if (cp === 0 && ep === 0 && mp === 0) break;
    const hit = g1Lookup(cp, ep, mp);
    if (hit === null) throw new Error('g1Reconstruct missed state in table');
    const origM2 = moveConj2[hit.prevM2 * 16 + symInv[hit.symTotal]];
    const m = MOVES2[origM2];
    out.push(m);
    cp = T.cpermMove18[cp * 18 + m];
    ep = T.epermMove10[ep * 10 + origM2];
    mp = T.mpermMove10[mp * 10 + origM2];
  }
  return out;
}

function buildG1HashTable(): void {
  T.g1Key1 = new Uint32Array(G1_HASH_SIZE);
  T.g1Val = new Uint16Array(G1_HASH_SIZE);
  const maxQ = 80_000;
  const qKey1 = new Uint32Array(maxQ);
  const qMp = new Uint8Array(maxQ);
  const qDist = new Uint8Array(maxQ);
  let head = 0, tail = 0;

  g1HashInsert(0, 0, 0, 0);
  qKey1[tail] = 0;
  qMp[tail] = 0;
  qDist[tail] = 0;
  tail++;

  while (head < tail) {
    const k1 = qKey1[head];
    const mp = qMp[head];
    const d = qDist[head];
    head++;
    if (d >= G1_DEPTH) continue;

    const cCls = k1 >>> 16;
    const ep = k1 & 0xffff;
    const cpRaw = T.cpermSymToRaw[cCls];

    for (let m2 = 0; m2 < 10; m2++) {
      const m = MOVES2[m2];
      const ncp = T.cpermMove18[cpRaw * 18 + m];
      const nep = T.epermMove10[ep * 10 + m2];
      const nmp = T.mpermMove10[mp * 10 + m2];
      const [nk1, , nmpC, symZ] = g1Canon(ncp, nep, nmp);
      const backM2 = moveConj2[invMove2[m2] * 16 + symZ];
      if (g1HashInsert(nk1, nmpC, backM2, d + 1)) {
        if (d + 1 < G1_DEPTH) {
          qKey1[tail] = nk1;
          qMp[tail] = nmpC;
          qDist[tail] = d + 1;
          tail++;
        }
      }
    }
  }
}

function buildExactP1Table(): void {
  const sliceConj = new Uint16Array(N_SLICE1 * 16);
  const sliceFlipMask = new Uint16Array(N_SLICE1 * 16);
  const tmpC = new Cube();
  const tmpD = new Cube();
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

  T.flipSliceToSym = new Int32Array(N_FLIPSLICE).fill(-1);
  T.flipSliceSymToRaw = new Int32Array(N_FLIPSLICE_SYM);
  T.flipSliceSelfSym = new Uint16Array(N_FLIPSLICE_SYM);

  let clsCount = 0;
  for (let fs = 0; fs < N_FLIPSLICE; fs++) {
    if (T.flipSliceToSym[fs] !== -1) continue;
    const flip = (fs / N_SLICE1) | 0;
    const sl = fs % N_SLICE1;
    const cls = clsCount++;
    T.flipSliceSymToRaw[cls] = fs;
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

  const totalStates = N_FLIPSLICE_SYM * N_TWIST;
  T.exactP1 = new Uint8Array(Math.ceil(totalStates / 2)).fill((EXACT_P1_UNKNOWN << 4) | EXACT_P1_UNKNOWN);

  const setNibble = (p: number, val: number): void => {
    const idx = p >> 1;
    if ((p & 1) === 0) T.exactP1[idx] = (T.exactP1[idx] & 0xf0) | val;
    else T.exactP1[idx] = (T.exactP1[idx] & 0x0f) | (val << 4);
  };
  const getNibble = (p: number): number => {
    const b = T.exactP1[p >> 1];
    return (p & 1) === 0 ? b & 0x0f : b >> 4;
  };

  // BFS expanding depths 0..EXACT_P1_EXPAND (marking 0..EXACT_P1_EXPAND+1)
  const qMax = 4_500_000;
  let q = new Int32Array(qMax);
  let qHead = 0;
  let qTail = 0;
  setNibble(0, 0);
  q[qTail++] = 0;

  let currentDepth = 0;
  let depthEnd = 1;

  while (qHead < qTail && currentDepth <= EXACT_P1_EXPAND) {
    const nextDepth = currentDepth + 1;
    const pushChildren = nextDepth <= EXACT_P1_EXPAND;
    while (qHead < depthEnd) {
      const state = q[qHead++];
      const fsCls = (state / N_TWIST) | 0;
      const tw = state % N_TWIST;
      const fsRaw = T.flipSliceSymToRaw[fsCls];
      const fl = (fsRaw / N_SLICE1) | 0;
      const sl = fsRaw % N_SLICE1;

      for (let m = 0; m < 18; m++) {
        const nfl = T.flip[fl * 18 + m];
        const nsl = T.sliceMove[sl * 18 + m];
        const ntw = T.twist[tw * 18 + m];
        const fsInfo = T.flipSliceToSym[nfl * N_SLICE1 + nsl];
        const nCls = fsInfo >> 4;
        const sym = fsInfo & 15;
        const twCanon = T.twistConj[ntw * 16 + sym];
        const ss = T.flipSliceSelfSym[nCls];
        const base = nCls * N_TWIST;
        if (ss === 1) {
          const np = base + twCanon;
          if (getNibble(np) === EXACT_P1_UNKNOWN) {
            setNibble(np, nextDepth);
            if (pushChildren) {
              if (qTail >= qMax) throw new Error('exactP1 BFS queue overflow');
              q[qTail++] = np;
            }
          }
        } else {
          for (let s = 0; s < 16; s++) {
            if (((ss >> s) & 1) === 0) continue;
            const np = base + T.twistConj[twCanon * 16 + s];
            if (getNibble(np) === EXACT_P1_UNKNOWN) {
              setNibble(np, nextDepth);
              if (pushChildren) {
                if (qTail >= qMax) throw new Error('exactP1 BFS queue overflow');
                q[qTail++] = np;
              }
            }
          }
        }
      }
    }
    currentDepth = nextDepth;
    depthEnd = qTail;
  }
  q = new Int32Array(0);
  void q;
}

export function initTables(): void {
  if (T.ready) return;

  T.twist = buildMoveTable18U16(true, 'twist', N_TWIST);
  T.flip = buildMoveTable18U16(false, 'flip', N_FLIP);
  T.FRtoBR = buildMoveTable18U16(false, 'FRtoBR', N_FRtoBR);
  T.sliceMove = new Uint16Array(N_SLICE1 * 18);
  for (let s = 0; s < N_SLICE1; s++) {
    const base = s * 24 * 18;
    for (let m = 0; m < 18; m++) T.sliceMove[s * 18 + m] = (T.FRtoBR[base + m] / 24) | 0;
  }

  T.URtoUL = buildMoveTable18U16(false, 'URtoUL', N_URtoUL);
  T.UBtoDF = buildMoveTable18U16(false, 'UBtoDF', N_UBtoDF);
  T.DLtoDB = buildMoveTable18U16(false, 'DLtoDB', N_DLtoDB);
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
  T.dlToDbBit = new Uint8Array(56);
  for (let idx = 0; idx < 56; idx++) {
    COORD.DLtoDB.set(a, idx);
    let p6 = -1, p7 = -1;
    for (let i = 0; i < 8; i++) {
      if (a.ep[i] === 6) p6 = i;
      else if (a.ep[i] === 7) p7 = i;
    }
    T.dlToDbBit[idx] = p6 < p7 ? 0 : 1;
  }
  T.mergeEPerm = new Uint16Array(N_URtoDF * 2);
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

  T.cpermMove18 = buildPerm8MoveTable(true, 18, Array.from({ length: 18 }, (_, i) => i));
  T.epermMove10 = buildPerm8MoveTable(false, 10, MOVES2);
  T.mpermMove10 = new Uint8Array(N_SLICE2 * 10);
  for (let i = 0; i < N_SLICE2; i++) {
    for (let m2 = 0; m2 < 10; m2++) T.mpermMove10[i * 10 + m2] = T.FRtoBR[i * 18 + MOVES2[m2]];
  }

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

  T.twistConj = new Uint16Array(N_TWIST * 16);
  buildConjTableSmall('twist', N_TWIST, T.twistConj);
  T.flipConj = new Uint16Array(N_FLIP * 16);
  buildConjTableSmall('flip', N_FLIP, T.flipConj);
  T.mpermConj = new Uint8Array(N_SLICE2 * 16);
  for (let i = 0; i < N_SLICE2; i++) {
    COORD.FRtoBR.set(tmpC, i);
    for (let s = 0; s < 16; s++) {
      conjCubeCubie(tmpC, s, tmpD);
      T.mpermConj[i * 16 + s] = COORD.FRtoBR.get(tmpD);
    }
  }

  T.twistToSym = new Int32Array(N_TWIST);
  T.twistSymToRaw = new Uint16Array(N_TWIST_SYM);
  T.twistSelfSym = new Uint16Array(N_TWIST_SYM);
  const nTwistCls = buildSymClasses(N_TWIST, T.twistConj, T.twistToSym, T.twistSymToRaw, T.twistSelfSym, 0x3333);
  if (nTwistCls !== N_TWIST_SYM) throw new Error('TwistSym count mismatch: ' + nTwistCls);

  const cpermConjTmp = new Uint16Array(N_CPERM * 16);
  buildPerm8ConjTable(true, cpermConjTmp);
  T.cpermToSym = new Int32Array(N_CPERM);
  T.cpermSymToRaw = new Uint16Array(N_PERM_SYM);
  T.cpermSelfSym = new Uint16Array(N_PERM_SYM);
  const nCPermCls = buildSymClasses(N_CPERM, cpermConjTmp, T.cpermToSym, T.cpermSymToRaw, T.cpermSelfSym);
  if (nCPermCls !== N_PERM_SYM) throw new Error('CPermSym count mismatch: ' + nCPermCls);

  T.epermConj = new Uint16Array(N_EPERM * 16);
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
  });
  T.sliceFlip = bfsPruning18(N_SLICE1 * N_FLIP, (i, m) => {
    const slice = i % N_SLICE1;
    const flip = (i / N_SLICE1) | 0;
    return T.flip[flip * 18 + m] * N_SLICE1 + T.sliceMove[slice * 18 + m];
  });
  T.twistFlipPrun = bfsSymPruning(
    N_TWIST_SYM,
    N_FLIP,
    T.twistSymToRaw,
    T.twistSelfSym,
    T.twist,
    18,
    18,
    T.twistToSym,
    (f, m) => T.flip[f * 18 + m],
    T.flipConj,
    false
  );

  const cpermMove10 = new Uint16Array(N_CPERM * 10);
  for (let i = 0; i < N_CPERM; i++) {
    const base18 = i * 18;
    const base10 = i * 10;
    for (let m2 = 0; m2 < 10; m2++) cpermMove10[base10 + m2] = T.cpermMove18[base18 + MOVES2[m2]];
  }
  T.mcpermPrun = bfsSymPruning(
    N_PERM_SYM,
    N_SLICE2,
    T.cpermSymToRaw,
    T.cpermSelfSym,
    cpermMove10,
    10,
    10,
    T.cpermToSym,
    (mp, m2) => T.mpermMove10[mp * 10 + m2],
    T.mpermConj,
    false
  );
  T.mepermPrun = bfsSymPruning(
    N_PERM_SYM,
    N_SLICE2,
    T.epermSymToRaw,
    T.epermSelfSym,
    T.epermMove10,
    10,
    10,
    T.epermToSym,
    (mp, m2) => T.mpermMove10[mp * 10 + m2],
    T.mpermConj,
    false
  );
  T.epermCCombPPrun = bfsSymPruning(
    N_PERM_SYM,
    N_COMB * N_PARITY,
    T.epermSymToRaw,
    T.epermSelfSym,
    T.epermMove10,
    10,
    10,
    T.epermToSym,
    (cp, m2) => (T.ccombMove10[(cp >> 1) * 10 + m2] << 1) | PARITY_MOVE[cp & 1][MOVES2[m2]],
    T.ccombConj,
    true
  );
  T.cpermECombPPrun = bfsSymPruning(
    N_PERM_SYM,
    N_COMB * N_PARITY,
    T.cpermSymToRaw,
    T.cpermSelfSym,
    cpermMove10,
    10,
    10,
    T.cpermToSym,
    (ep, m2) => (T.ecombMove10[(ep >> 1) * 10 + m2] << 1) | PARITY_MOVE[ep & 1][MOVES2[m2]],
    T.ecombConj,
    true
  );

  buildG1HashTable();
  buildExactP1Table();

  T.can1Slice = new Uint8Array(N_SLICE1);
  T.can1Twist = new Uint8Array(N_TWIST);
  T.can1Flip = new Uint8Array(N_FLIP);
  for (let m = 0; m < 18; m++) {
    if (IN_MOVES2[m]) continue;
    // Reverse of non-G1 move m reaches solved (0,0,0) via m
    const invM = ((m / 3) | 0) * 3 + (2 - (m % 3));
    T.can1Slice[T.sliceMove[invM]] = 1;
    T.can1Twist[T.twist[invM]] = 1;
    T.can1Flip[T.flip[invM]] = 1;
  }
  T.ready = true;
}

export function dist1(flip: number, twist: number, slice: number): number {
  const fsInfo = T.flipSliceToSym[flip * N_SLICE1 + slice];
  const p = (fsInfo >> 4) * N_TWIST + T.twistConj[(twist << 4) | (fsInfo & 15)];
  const b = T.exactP1[p >> 1];
  const ex = (p & 1) === 0 ? b & 0x0f : b >> 4;
  if (ex < EXACT_P1_UNKNOWN) return ex;
  const a = T.sliceFlip[N_SLICE1 * flip + slice];
  const c = T.sliceTwist[N_SLICE1 * twist + slice];
  const ts = T.twistToSym[twist];
  const d = T.twistFlipPrun[((ts >> 4) << 11) | T.flipConj[(flip << 4) | (ts & 15)]];
  let mx = ex;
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

// ---------------------------------------------------------------- 6-Axis Search

interface FrameCoords {
  flip: number;
  twist: number;
  frtobr: number;
  slice: number;
  parity: number;
  cperm: number;
  urtoul: number;
  ubtodf: number;
  dltodb: number;
  minD1: number;
}

function extractFrameCoords(cube: Cube): FrameCoords {
  const flip = COORD.flip.get(cube);
  const twist = COORD.twist.get(cube);
  const frtobr = COORD.FRtoBR.get(cube);
  const slice = (frtobr / 24) | 0;
  const parity = cornerParity(cube);
  const cperm = COORD.CPerm.get(cube);
  const urtoul = COORD.URtoUL.get(cube);
  const ubtodf = COORD.UBtoDF.get(cube);
  const dltodb = COORD.DLtoDB.get(cube);
  const minD1 = dist1(flip, twist, slice);
  return { flip, twist, frtobr, slice, parity, cperm, urtoul, ubtodf, dltodb, minD1 };
}

export function solveCube6Axis(origCube: Cube, nodeBudget: number): { moves: number[]; nodes: number } {
  initTables();
  if (origCube.isSolved()) return { moves: [], nodes: 0 };

  const c0 = origCube.clone();
  const c1 = conjugateURF(origCube, 1);
  const c2 = conjugateURF(origCube, 2);
  const baseCubes: Cube[] = [c0, c0.invert(), c1, c1.invert(), c2, c2.invert()];
  const frames: FrameCoords[] = baseCubes.map(extractFrameCoords);

  const path = new Int8Array(64);
  const stCperm = new Int32Array(64);
  const stFrtobr = new Int32Array(64);
  const stParity = new Int8Array(64);
  const stUrtoul = new Int32Array(64);
  const stUbtodf = new Int32Array(64);
  const stDltodb = new Int32Array(64);
  const tmpCubes = [new Cube(), new Cube(), new Cube(), new Cube(), new Cube()];
  const sfxMoves = new Int8Array(8);

  // Hoisted typed-array locals for V8 hot-loop optimization
  const fMove = T.flip;
  const tMove = T.twist;
  const sMove = T.sliceMove;
  const fsToSym = T.flipSliceToSym;
  const twConj = T.twistConj;
  const exP1 = T.exactP1;
  const slFlip = T.sliceFlip;
  const slTwist = T.sliceTwist;
  const twToSym = T.twistToSym;
  const flConj = T.flipConj;
  const tfPrun = T.twistFlipPrun;
  const cpMove18 = T.cpermMove18;
  const epMove10 = T.epermMove10;
  const mpMove10 = T.mpermMove10;
  const frMove = T.FRtoBR;
  const urulMove = T.URtoUL;
  const ubdfMove = T.UBtoDF;
  const dldbMove = T.DLtoDB;
  const c1Slice = T.can1Slice;
  const c1Twist = T.can1Twist;
  const c1Flip = T.can1Flip;

  let bestMoves: number[] = [];
  let bestLen = 23;
  let totalSpent = 0;

  function recordCandidate(raw: number[], fIdx: number): boolean {
    const mapped = simplifyMoves(mapMovesBack(raw, fIdx));
    if (mapped.length < bestLen && origCube.clone().apply(mapped).isSolved()) {
      bestMoves = mapped;
      bestLen = mapped.length;
      return true;
    }
    return false;
  }

  function runFrameSearch(
    fIdx: number,
    d1: number,
    callBudget: number,
    stopOnFirst: boolean,
    d2Cap = 99
  ): { spent: number; hitBudget: boolean; found: boolean } {
    const fc = frames[fIdx];
    stCperm[0] = fc.cperm;
    stFrtobr[0] = fc.frtobr;
    stParity[0] = fc.parity;
    stUrtoul[0] = fc.urtoul;
    stUbtodf[0] = fc.ubtodf;
    stDltodb[0] = fc.dltodb;
    let validC = 0;
    let validE = 0;
    let spent = 0;
    let hitBudget = false;
    let found = false;
    let leafHitCp = 0, leafHitEp = 0, leafHitMp = 0, leafHitDepth = 0;

    function phase2(depth: number, togo: number, cperm: number, eperm: number, mperm: number, parity: number, last: number): boolean {
      if (++spent > callBudget) {
        hitBudget = true;
        return false;
      }
      if (dist2(cperm, eperm, mperm, parity) > togo) return false;
      const next = NEXT2[last];
      if (togo === G1_DEPTH + 1) {
        for (let k = 0; k < next.length; k++) {
          const m2 = next[k];
          const m = MOVES2[m2];
          const ncp = cpMove18[cperm * 18 + m];
          const nep = epMove10[eperm * 10 + m2];
          const nmp = mpMove10[mperm * 10 + m2];
          if (g1LookupDist(ncp, nep, nmp) >= 0) {
            path[depth] = m;
            leafHitCp = ncp;
            leafHitEp = nep;
            leafHitMp = nmp;
            leafHitDepth = depth + 1;
            return true;
          }
        }
        return false;
      }
      for (let k = 0; k < next.length; k++) {
        const m2 = next[k];
        const m = MOVES2[m2];
        path[depth] = m;
        if (
          phase2(
            depth + 1,
            togo - 1,
            cpMove18[cperm * 18 + m],
            epMove10[eperm * 10 + m2],
            mpMove10[mperm * 10 + m2],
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
      const rawD2Limit = bestLen - 1 - depth1;
      if (rawD2Limit < 0) return;
      const d2Limit = rawD2Limit < d2Cap ? rawD2Limit : d2Cap;

      for (let i = validC; i < depth1; i++) {
        const m = path[i];
        stCperm[i + 1] = cpMove18[stCperm[i] * 18 + m];
        stFrtobr[i + 1] = frMove[stFrtobr[i] * 18 + m];
        stParity[i + 1] = PARITY_MOVE[stParity[i]][m];
      }
      validC = depth1;

      const cperm = stCperm[depth1];
      const mperm = stFrtobr[depth1] % 24;
      const parity = stParity[depth1];
      const maxD2Allowed = depth1 > 0 ? d2Limit + 1 : d2Limit;

      const cs = T.cpermToSym[cperm];
      if (T.mcpermPrun[(cs >> 4) * 24 + T.mpermConj[mperm * 16 + (cs & 15)]] > maxD2Allowed) return;

      for (let i = validE; i < depth1; i++) {
        const m = path[i];
        stUrtoul[i + 1] = urulMove[stUrtoul[i] * 18 + m];
        stUbtodf[i + 1] = ubdfMove[stUbtodf[i] * 18 + m];
        stDltodb[i + 1] = dldbMove[stDltodb[i] * 18 + m];
      }
      validE = depth1;

      const urtodf = T.merge[stUrtoul[depth1] * 336 + stUbtodf[depth1]];
      const eperm = T.mergeEPerm[(urtodf << 1) | T.dlToDbBit[stDltodb[depth1]]];
      const d2min = dist2(cperm, eperm, mperm, parity);
      if (d2min > maxD2Allowed) return;

      const gd = g1LookupDist(cperm, eperm, mperm);
      if (gd >= 0) {
        if (gd <= rawD2Limit || (gd === rawD2Limit + 1 && depth1 > 0)) {
          const suffix = g1Reconstruct(cperm, eperm, mperm);
          const raw = Array.from(path.subarray(0, depth1)).concat(suffix);
          if (recordCandidate(raw, fIdx)) found = true;
        }
        return;
      }

      if (d2min > d2Limit || d2Limit <= G1_DEPTH) return;
      const d2Start = G1_DEPTH + 1 > d2min ? G1_DEPTH + 1 : d2min;
      if (d2Start > d2Limit) return;

      const last = depth1 === 0 ? 6 : (path[depth1 - 1] / 3) | 0;
      for (let d2 = d2Start; d2 <= d2Limit; d2++) {
        if (phase2(depth1, d2, cperm, eperm, mperm, parity, last)) {
          const suffix = g1Reconstruct(leafHitCp, leafHitEp, leafHitMp);
          const raw = Array.from(path.subarray(0, leafHitDepth)).concat(suffix);
          if (recordCandidate(raw, fIdx)) found = true;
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
      const fsInfo = fsToSym[flip * N_SLICE1 + slice];
      const p = (fsInfo >> 4) * N_TWIST + twConj[(twist << 4) | (fsInfo & 15)];
      const pb = exP1[p >> 1];
      const ex = (p & 1) === 0 ? pb & 0x0f : pb >> 4;
      if (ex > togo) return;

      if (togo === 2) {
        if (validC > depth) validC = depth;
        if (validE > depth) validE = depth;
        const next = NEXT1[last];
        const fBase = flip * 18;
        const tBase = twist * 18;
        const sBase = slice * 18;
        for (let k = 0; k < next.length; k++) {
          const m1 = next[k];
          const sl1 = sMove[sBase + m1];
          if (c1Slice[sl1] === 0) continue;
          const tw1 = tMove[tBase + m1];
          if (c1Twist[tw1] === 0) continue;
          const fl1 = fMove[fBase + m1];
          if (c1Flip[fl1] === 0) continue;
          path[depth] = m1;
          const next2 = NEXT1[(m1 / 3) | 0];
          const f1Base = fl1 * 18;
          const t1Base = tw1 * 18;
          const s1Base = sl1 * 18;
          for (let k2 = 0; k2 < next2.length; k2++) {
            const m2 = next2[k2];
            if (sMove[s1Base + m2] === 0 && tMove[t1Base + m2] === 0 && fMove[f1Base + m2] === 0 && !IN_MOVES2[m2]) {
              path[depth + 1] = m2;
              startPhase2(depth + 2);
              if (validC > depth + 1) validC = depth + 1;
              if (validE > depth + 1) validE = depth + 1;
              if (hitBudget || (stopOnFirst && found)) {
                if (validC > depth) validC = depth;
                if (validE > depth) validE = depth;
                return;
              }
            }
          }
          if (validC > depth) validC = depth;
          if (validE > depth) validE = depth;
        }
        return;
      }

      if (ex === EXACT_P1_UNKNOWN && togo >= EXACT_P1_UNKNOWN) {
        if (slFlip[N_SLICE1 * flip + slice] > togo) return;
        if (slTwist[N_SLICE1 * twist + slice] > togo) return;
        const ts = twToSym[twist];
        if (tfPrun[((ts >> 4) << 11) | flConj[(flip << 4) | (ts & 15)]] > togo) return;
      }

      if (validC > depth) validC = depth;
      if (validE > depth) validE = depth;
      const next = NEXT1[last];
      const fBase = flip * 18;
      const tBase = twist * 18;
      const sBase = slice * 18;
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        phase1(depth + 1, togo - 1, fMove[fBase + m], tMove[tBase + m], sMove[sBase + m], (m / 3) | 0);
        if (validC > depth) validC = depth;
        if (validE > depth) validE = depth;
        if (hitBudget || (stopOnFirst && found)) return;
      }
    }

    if (d1 === 0) {
      if (fc.minD1 === 0) {
        spent = 1;
        startPhase2(0);
      }
    } else if (d1 === 1) {
      if (fc.minD1 <= 1) {
        spent = 1;
        const fBase = fc.flip * 18;
        const tBase = fc.twist * 18;
        const sBase = fc.slice * 18;
        for (let m = 0; m < 18; m++) {
          if (sMove[sBase + m] === 0 && tMove[tBase + m] === 0 && fMove[fBase + m] === 0 && !IN_MOVES2[m]) {
            path[0] = m;
            validC = 0;
            validE = 0;
            startPhase2(1);
            if (hitBudget || (stopOnFirst && found)) break;
          }
        }
      }
    } else {
      phase1(0, d1, fc.flip, fc.twist, fc.slice, 6);
    }
    return { spent: Math.min(spent, callBudget), hitBudget, found };
  }

  function searchSandwichK(fIdx: number, kLen: number, targetD1: number, callBudget: number): { spent: number; hitBudget: boolean } {
    if (kLen + targetD1 >= bestLen) return { spent: 0, hitBudget: false };
    let spent = 0;
    let hitBudget = false;
    let validC = 0;
    let validE = 0;

    function checkSandwichLeaf(depth1: number): void {
      const d2Lim = bestLen - 1 - depth1 - kLen;
      if (d2Lim < 0) return;
      const capD2 = d2Lim < G1_DEPTH ? d2Lim : G1_DEPTH;

      for (let i = validC; i < depth1; i++) {
        const m = path[i];
        stCperm[i + 1] = cpMove18[stCperm[i] * 18 + m];
        stFrtobr[i + 1] = frMove[stFrtobr[i] * 18 + m];
      }
      validC = depth1;

      const cp = stCperm[depth1];
      const mp = stFrtobr[depth1] % 24;
      const cs = T.cpermToSym[cp];
      if (T.mcpermPrun[(cs >> 4) * 24 + T.mpermConj[mp * 16 + (cs & 15)]] > capD2 + 1) return;

      for (let i = validE; i < depth1; i++) {
        const m = path[i];
        stUrtoul[i + 1] = urulMove[stUrtoul[i] * 18 + m];
        stUbtodf[i + 1] = ubdfMove[stUbtodf[i] * 18 + m];
        stDltodb[i + 1] = dldbMove[stDltodb[i] * 18 + m];
      }
      validE = depth1;

      const urtodf = T.merge[stUrtoul[depth1] * 336 + stUbtodf[depth1]];
      const ep = T.mergeEPerm[(urtodf << 1) | T.dlToDbBit[stDltodb[depth1]]];
      const gd = g1LookupDist(cp, ep, mp);
      if (gd >= 0 && gd <= d2Lim + 1) {
        const raw = Array.from(path.subarray(0, depth1)).concat(
          g1Reconstruct(cp, ep, mp),
          Array.from(sfxMoves.subarray(0, kLen))
        );
        recordCandidate(raw, fIdx);
      }
    }

    function p1Sandwich(depth: number, togo: number, flip: number, twist: number, slice: number, last: number): void {
      if (++spent > callBudget) {
        hitBudget = true;
        return;
      }
      const fsInfo = fsToSym[flip * N_SLICE1 + slice];
      const p = (fsInfo >> 4) * N_TWIST + twConj[(twist << 4) | (fsInfo & 15)];
      const pb = exP1[p >> 1];
      const ex = (p & 1) === 0 ? pb & 0x0f : pb >> 4;
      if (ex > togo) return;

      if (togo === 2) {
        if (validC > depth) validC = depth;
        if (validE > depth) validE = depth;
        const next = NEXT1[last];
        const fBase = flip * 18;
        const tBase = twist * 18;
        const sBase = slice * 18;
        for (let k = 0; k < next.length; k++) {
          const m1 = next[k];
          const sl1 = sMove[sBase + m1];
          if (c1Slice[sl1] === 0) continue;
          const tw1 = tMove[tBase + m1];
          if (c1Twist[tw1] === 0) continue;
          const fl1 = fMove[fBase + m1];
          if (c1Flip[fl1] === 0) continue;
          path[depth] = m1;
          const next2 = NEXT1[(m1 / 3) | 0];
          const f1Base = fl1 * 18;
          const t1Base = tw1 * 18;
          const s1Base = sl1 * 18;
          for (let k2 = 0; k2 < next2.length; k2++) {
            const m2 = next2[k2];
            if (sMove[s1Base + m2] === 0 && tMove[t1Base + m2] === 0 && fMove[f1Base + m2] === 0 && !IN_MOVES2[m2]) {
              path[depth + 1] = m2;
              checkSandwichLeaf(depth + 2);
              if (validC > depth + 1) validC = depth + 1;
              if (validE > depth + 1) validE = depth + 1;
              if (hitBudget || kLen + targetD1 >= bestLen) {
                if (validC > depth) validC = depth;
                if (validE > depth) validE = depth;
                return;
              }
            }
          }
          if (validC > depth) validC = depth;
          if (validE > depth) validE = depth;
        }
        return;
      }

      if (ex === EXACT_P1_UNKNOWN && togo >= EXACT_P1_UNKNOWN) {
        if (slFlip[N_SLICE1 * flip + slice] > togo) return;
        if (slTwist[N_SLICE1 * twist + slice] > togo) return;
        const ts = twToSym[twist];
        if (tfPrun[((ts >> 4) << 11) | flConj[(flip << 4) | (ts & 15)]] > togo) return;
      }

      if (validC > depth) validC = depth;
      if (validE > depth) validE = depth;
      const next = NEXT1[last];
      const fBase = flip * 18;
      const tBase = twist * 18;
      const sBase = slice * 18;
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        p1Sandwich(depth + 1, togo - 1, fMove[fBase + m], tMove[tBase + m], sMove[sBase + m], (m / 3) | 0);
        if (validC > depth) validC = depth;
        if (validE > depth) validE = depth;
        if (hitBudget || kLen + targetD1 >= bestLen) return;
      }
    }

    function runCubeState(sc: Cube): void {
      if (++spent > callBudget) {
        hitBudget = true;
        return;
      }
      if (kLen + targetD1 >= bestLen) return;
      let fl0 = 0;
      for (let i = 0; i <= 10; i++) fl0 = 2 * fl0 + sc.eo[i];
      let tw0 = 0;
      for (let i = 0; i <= 6; i++) tw0 = 3 * tw0 + sc.co[i];
      const fr0 = COORD.FRtoBR.get(sc);
      const sl0 = (fr0 / 24) | 0;

      const fsInfo = fsToSym[fl0 * N_SLICE1 + sl0];
      const p = (fsInfo >> 4) * N_TWIST + twConj[(tw0 << 4) | (fsInfo & 15)];
      const pb = exP1[p >> 1];
      const ex = (p & 1) === 0 ? pb & 0x0f : pb >> 4;
      if (ex > targetD1) return;
      if (ex === EXACT_P1_UNKNOWN && targetD1 >= EXACT_P1_UNKNOWN && dist1(fl0, tw0, sl0) > targetD1) return;

      stCperm[0] = COORD.CPerm.get(sc);
      stFrtobr[0] = fr0;
      stUrtoul[0] = COORD.URtoUL.get(sc);
      stUbtodf[0] = COORD.UBtoDF.get(sc);
      stDltodb[0] = COORD.DLtoDB.get(sc);
      validC = 0;
      validE = 0;

      if (targetD1 === 0) {
        checkSandwichLeaf(0);
      } else if (targetD1 === 1) {
        const fBase = fl0 * 18;
        const tBase = tw0 * 18;
        const sBase = sl0 * 18;
        for (let m = 0; m < 18; m++) {
          if (sMove[sBase + m] === 0 && tMove[tBase + m] === 0 && fMove[fBase + m] === 0 && !IN_MOVES2[m]) {
            path[0] = m;
            validC = 0;
            validE = 0;
            checkSandwichLeaf(1);
            if (kLen + targetD1 >= bestLen) break;
          }
        }
      } else {
        p1Sandwich(0, targetD1, fl0, tw0, sl0, 6);
      }
    }

    function genSuffix(pos: number, srcCube: Cube, nextFace: number): void {
      if (hitBudget || kLen + targetD1 >= bestLen) return;
      const sfxIdx = kLen - 1 - pos;
      const dstCube = tmpCubes[pos + 1];
      if (pos === kLen - 1) {
        const list = NEXT1_REV_NONG1[nextFace];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          sfxMoves[0] = m;
          leftTurnCube(m, srcCube, dstCube);
          runCubeState(dstCube);
          if (hitBudget || kLen + targetD1 >= bestLen) return;
        }
      } else {
        const list = NEXT1_REV[nextFace];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          sfxMoves[sfxIdx] = m;
          leftTurnCube(m, srcCube, dstCube);
          genSuffix(pos + 1, dstCube, (m / 3) | 0);
          if (hitBudget || kLen + targetD1 >= bestLen) return;
        }
      }
    }

    genSuffix(0, baseCubes[fIdx], 6);
    return { spent: Math.min(spent, callBudget), hitBudget };
  }

  // Stage 1: Quick upper-bound pass across all 6 frames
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

  // Stage 2: Complete k = 0 search for d1 = 0..11 across all 6 frames (handles deep Phase 2 d2 >= 8)
  const frameDoneAtD1 = new Int8Array(6).fill(-1);
  for (let d1 = 0; d1 <= 11 && d1 < bestLen && totalSpent < nodeBudget; d1++) {
    if (bestLen <= 14) break;
    let remDepth = nodeBudget - totalSpent;
    for (let f = 0; f < 6 && totalSpent < nodeBudget; f++) {
      const frameCap = Math.max(1, Math.floor(remDepth / (6 - f)));
      if (d1 < frames[f].minD1 || d1 >= bestLen || frameDoneAtD1[f] >= d1) continue;
      const quota = Math.min(frameCap, nodeBudget - totalSpent);
      if (quota <= 0) break;
      const r = runFrameSearch(f, d1, quota, false);
      totalSpent += r.spent;
      remDepth = Math.max(0, remDepth - r.spent);
      if (!r.hitBudget) frameDoneAtD1[f] = d1;
      if (bestLen <= 14) break;
    }
  }

  // Stage 3: Level-ordered 6-axis G1-Sandwich search D = k + d1 (k = 0..4, O(1) G1 lookup)
  for (let D = 9; D < bestLen && totalSpent < nodeBudget; D++) {
    if (bestLen <= 14) break;
    const kList = D <= 12 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 0];
    const remAtD = nodeBudget - totalSpent;
    const dBudget = D <= 12 ? remAtD : D === 13 ? Math.floor(remAtD * 0.85) : remAtD;
    let remD = Math.min(dBudget, remAtD);

    for (let ki = 0; ki < kList.length && totalSpent < nodeBudget && D < bestLen; ki++) {
      const k = kList[ki];
      const d1 = D - k;
      if (d1 < 0 || (k === 0 && d1 <= 11)) continue;
      const kBudget = D <= 12 ? remD : Math.max(1, Math.floor(remD / (kList.length - ki)));
      let remK = Math.min(kBudget, nodeBudget - totalSpent);

      for (let f = 0; f < 6 && totalSpent < nodeBudget && D < bestLen; f++) {
        const frameCap = Math.max(1, Math.floor(remK / (6 - f)));
        const quota = Math.min(frameCap, nodeBudget - totalSpent);
        if (quota <= 0) break;
        if (k === 0) {
          if (d1 < frames[f].minD1 || frameDoneAtD1[f] >= d1) continue;
          const r = runFrameSearch(f, d1, quota, false);
          totalSpent += r.spent;
          remK = Math.max(0, remK - r.spent);
          remD = Math.max(0, remD - r.spent);
          if (!r.hitBudget) frameDoneAtD1[f] = d1;
        } else {
          const r = searchSandwichK(f, k, d1, quota);
          totalSpent += r.spent;
          remK = Math.max(0, remK - r.spent);
          remD = Math.max(0, remD - r.spent);
        }
        if (bestLen <= 14) break;
      }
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
  const TOTAL_BUDGET = 95_000_000;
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
