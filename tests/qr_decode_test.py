"""Leitura real do QR Code do museu com OpenCV (um leitor independente do gerador).

Roda com: python -m unittest tests/qr_decode_test.py
Sem OpenCV instalado, os testes são pulados (não falham).
"""
import re
import unittest
from pathlib import Path

try:
    import cv2
    import numpy as np
except ImportError:  # pragma: no cover
    cv2 = None

ROOT = Path(__file__).resolve().parent.parent
QR_DIR = ROOT / 'dist' / 'assets' / 'qr'
URL = 'https://galeriapresidencial3d.vercel.app/'


def rasterize_svg(path, scale=12):
    """Desenha o SVG do QR (quadrados 'M x y h1v1h-1z') sem depender de renderizador."""
    svg = path.read_text(encoding='utf-8')
    dim = int(re.search(r'viewBox="0 0 (\d+) \d+"', svg).group(1))
    img = np.full((dim * scale, dim * scale, 3), 255, np.uint8)
    for x, y in re.findall(r'M(\d+) (\d+)h1v1h-1z', svg):
        x, y = int(x), int(y)
        img[y * scale:(y + 1) * scale, x * scale:(x + 1) * scale] = (54, 63, 25)
    return img


@unittest.skipIf(cv2 is None, 'OpenCV não instalado')
class QRDecodeTest(unittest.TestCase):
    def setUp(self):
        self.det = cv2.QRCodeDetector()
        self.png = cv2.imread(str(QR_DIR / 'galeria-presidencial-qr.png'))

    def read(self, img):
        return self.det.detectAndDecode(img)[0]

    def test_png_leva_ao_museu(self):
        self.assertEqual(self.read(self.png), URL)

    def test_svg_leva_ao_museu(self):
        self.assertEqual(self.read(rasterize_svg(QR_DIR / 'galeria-presidencial-qr.svg')), URL)

    def test_leitura_em_condicoes_de_camera(self):
        base = cv2.resize(self.png, (400, 400), interpolation=cv2.INTER_AREA)
        rot = cv2.warpAffine(base, cv2.getRotationMatrix2D((200, 200), 30, 0.8), (400, 400), borderValue=(255, 255, 255))
        src = np.float32([[0, 0], [400, 0], [400, 400], [0, 400]])
        dst = np.float32([[40, 20], [370, 50], [390, 380], [10, 360]])
        persp = cv2.warpPerspective(base, cv2.getPerspectiveTransform(src, dst), (400, 400), borderValue=(255, 255, 255))
        noisy = np.clip(base.astype(int) + np.random.default_rng(1).normal(0, 35, base.shape), 0, 255).astype(np.uint8)
        damaged = base.copy()
        cv2.circle(damaged, (200, 215), 38, (255, 255, 255), -1)
        cases = {
            'girado 30°': rot, 'foto inclinada': persp, 'ruído': noisy,
            'baixo contraste': (base * 0.45 + 110).astype(np.uint8),
            'borrado': cv2.GaussianBlur(base, (7, 7), 2), 'dano no centro': damaged,
            '120 px': cv2.resize(self.png, (120, 120), interpolation=cv2.INTER_AREA),
        }
        for name, img in cases.items():
            with self.subTest(name):
                self.assertEqual(self.read(img), URL)


if __name__ == '__main__':
    unittest.main()
