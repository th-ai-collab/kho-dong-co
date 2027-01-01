import * as T from 'three';

type Manh = { g: T.BufferGeometry; mau: T.ColorRepresentation; tai?: [number, number, number] };
export const hop = (a: number, b: number, c: number) => new T.BoxGeometry(a, b, c);

/** Gộp nhiều khối thành một hình có màu theo đỉnh, để cả kho chỉ tốn vài lệnh vẽ. */
export function gop(ds: Manh[]) {
  const P: number[] = [], N: number[] = [], C: number[] = [];
  for (const { g, mau, tai = [0, 0, 0] } of ds) {
    const h = g.toNonIndexed().translate(tai[0], tai[1], tai[2]);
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

/** Thùng gỗ rộng, cao, sâu 1 đơn vị, đáy ở y = 0: mặt trước có lỗ tay cầm và tem trắng. */
export const hinhThung = (mau: string) => {
  const vien = new T.Color(mau).multiplyScalar(0.72);
  return gop([
    { g: hop(0.97, 0.97, 0.98), mau, tai: [0, 0.485, 0] },
    ...[0.02, 0.95].map((y): Manh => ({ g: hop(0.98, 0.04, 0.99), mau: vien, tai: [0, y, 0] })),
    { g: hop(0.3, 0.1, 0.02), mau: '#2b1d14', tai: [0, 0.74, 0.49] },
    { g: hop(0.44, 0.3, 0.02), mau: '#ffffff', tai: [0, 0.38, 0.49] },
  ]);
};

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
