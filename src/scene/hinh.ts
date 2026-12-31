import * as T from 'three';

type Manh = { g: T.BufferGeometry; mau: T.ColorRepresentation; tai?: [number, number, number]; xoayX?: number };
export const hop = (a: number, b: number, c: number) => new T.BoxGeometry(a, b, c);
const tru = (r: number, h: number, n = 18) => new T.CylinderGeometry(r, r, h, n);

/** Gộp nhiều khối thành một hình có màu theo đỉnh, để cả kho chỉ tốn vài lệnh vẽ. */
export function gop(ds: Manh[]) {
  const P: number[] = [], N: number[] = [], C: number[] = [];
  for (const { g, mau, tai = [0, 0, 0], xoayX = 0 } of ds) {
    const h = g.toNonIndexed().rotateX(xoayX).translate(tai[0], tai[1], tai[2]);
    const c = new T.Color(mau);
    P.push(...h.attributes.position.array);
    N.push(...h.attributes.normal.array);
    for (let i = 0; i < h.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  return o;
}

const GO = '#c99a5f';
export const hinhPallet = () => gop([
  { g: hop(1.12, 0.05, 1.1), mau: GO, tai: [0, 0.13, 0] },
  { g: hop(1.12, 0.03, 1.1), mau: GO, tai: [0, 0.02, 0] },
  ...[-0.48, 0, 0.48].map((x): Manh => ({ g: hop(0.12, 0.08, 1.1), mau: GO, tai: [x, 0.07, 0] })),
]);

/** Motor giảm tốc, kích thước chuẩn 1: thân, nắp quạt, hộp đấu dây, hộp số, trục ra. GH có chân đế, GV có mặt bích. */
export function hinhMotor(mau: string, dong: 'GH' | 'GV') {
  const toi = new T.Color(mau).multiplyScalar(0.5), q = Math.PI / 2;
  const chung: Manh[] = [
    { g: tru(0.85, 1.5), mau, tai: [0, 1.15, -0.55], xoayX: q },
    { g: tru(0.9, 0.35), mau: toi, tai: [0, 1.15, -1.35], xoayX: q },
    { g: hop(0.75, 0.45, 0.75), mau: toi, tai: [0, 2.1, -0.5] },
    { g: tru(0.3, 0.75, 12), mau: '#d9dee6', tai: [0, 0.95, 1.7], xoayX: q },
  ];
  return gop(dong === 'GH'
    ? [...chung, { g: hop(1.6, 1.75, 1.15), mau, tai: [0, 1.05, 0.75] }, { g: hop(2.1, 0.2, 1.5), mau: toi, tai: [0, 0.1, 0.75] }]
    : [...chung, { g: tru(0.95, 1.1), mau, tai: [0, 1.1, 0.7], xoayX: q }, { g: tru(1.12, 0.2, 24), mau: toi, tai: [0, 1.12, 1.3], xoayX: q }]);
}

export function chuTexture(chu: string, w: number, h: number, px: number, mau: string, nen?: string) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  if (nen) { x.fillStyle = nen; x.fillRect(0, 0, w, h); }
  x.fillStyle = mau;
  x.font = `700 ${px}px "Be Vietnam Pro",sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(chu, w / 2, h / 2 + px * 0.05);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
