import * as THREE from "three";

/** for a weak phone, what stands far off and out of focus: points nearer to each other than `cell` metres become one, and the faces that have closed are left out */
export function coarser(o: THREE.Object3D, cell: number): void {
  o.traverse((q) => {
    const m = q as THREE.Mesh, g = m.geometry; if (!m.isMesh || !g.getAttribute("position") || Object.keys(g.morphAttributes).length) return; const p = g.getAttribute("position"), n = p.count, first = new Map<string, number>(), to = new Uint32Array(n);
    for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)}`, had = first.get(k); if (had === undefined) first.set(k, i); to[i] = had ?? i; }
    const src = g.index, len = src?.count ?? n, idx: number[] = []; for (let i = 0; i + 2 < len; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => to[src ? src.getX(i + k) : i + k]); if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
    if (idx.length < len * 0.9 && idx.length) { g.setIndex(idx); g.setDrawRange(0, Infinity); }
  });
}
