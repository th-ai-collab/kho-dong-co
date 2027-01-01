# Tạo PDF tem mã vị trí. Cần: pip install reportlab, và phông DejaVu Sans.
# Mặc định kệ A 12 ô, kệ B 10 ô, 3 tầng. Kệ mới: python3 tao_tem.py D 4 3 (tên kệ, số ô, số tầng)
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FONT = '/usr/share/fonts/truetype/dejavu/'  # đổi đường dẫn này trên Windows/Mac
KE = [(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))] if len(sys.argv) == 4 else [('A', 12, 3), ('B', 10, 3)]

pdfmetrics.registerFont(TTFont('B', FONT + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('N', FONT + 'DejaVuSans.ttf'))
c = canvas.Canvas('Tem ma vi tri kho.pdf', pagesize=A4)
c.setTitle('Tem mã vị trí kho')
W, H = 95 * mm, 45 * mm
x0, y0 = (A4[0] - 2 * W) / 2, (A4[1] - 6 * H) / 2
tem = [(f'{r}-{b:02d}-{l}{s}', f'Kệ {r}, ô {b:02d}', f'Tầng {l}, ' + ('trái' if s == 'T' else 'phải'))
       for r, so_o, so_tang in KE for b in range(1, so_o + 1) for l in range(1, so_tang + 1) for s in 'TP']
for i, (ma, d1, d2) in enumerate(tem):
    j = i % 12
    if i and j == 0:
        c.showPage()
    x, y = x0 + (j % 2) * W, A4[1] - y0 - (j // 2 + 1) * H
    c.setLineWidth(.4); c.setDash(2, 2); c.rect(x, y, W, H); c.setDash()
    c.setFont('B', 29); c.drawString(x + 4 * mm, y + 25 * mm, ma)
    c.setFont('N', 12); c.drawString(x + 4 * mm, y + 14 * mm, d1); c.drawString(x + 4 * mm, y + 8 * mm, d2)
    q = QrCodeWidget(ma, barLevel='M', barBorder=0)
    a = q.getBounds(); z = 24 * mm
    d = Drawing(z, z, transform=[z / (a[2] - a[0]), 0, 0, z / (a[3] - a[1]), 0, 0]); d.add(q)
    renderPDF.draw(d, c, x + W - z - 4 * mm, y + (H - z) / 2)
c.save()
print(len(tem), 'tem')
