# Tiling detail textures for the Unreal ground material (all seamless, made from filtered noise in Fourier space).
#   T_PSG_Noise.png   R: fine colour variation, G: broad patches, B: clumpy mottling (rough/turf wear)
#   T_PSG_GrassN.png  normal map of short upright grass blades seen from above (fine streaks + clumps)
#   T_PSG_SandN.png   normal map of raked sand: soft parallel rake grooves with grain noise
# usage: python3 make_detail_textures.py <outDir>
import sys, os
import numpy as np
from PIL import Image

N = 1024
rng = np.random.default_rng(7)

def band(lo, hi, aniso=(1, 1), size=N):
    # seamless noise with energy between spatial frequencies lo..hi (cycles per tile)
    f = np.fft.fftfreq(size) * size
    fx, fy = np.meshgrid(f, f)
    r = np.sqrt((fx * aniso[0]) ** 2 + (fy * aniso[1]) ** 2)
    amp = np.exp(-((np.log(r + 1e-6) - np.log((lo * hi) ** .5)) ** 2) / (2 * (np.log(hi / lo) / 2.5) ** 2))
    ph = rng.standard_normal((size, size)) + 1j * rng.standard_normal((size, size))
    n = np.real(np.fft.ifft2(ph * amp))
    return (n - n.mean()) / (n.std() + 1e-9)

def to01(n):
    return np.clip(0.5 + n * 0.18, 0, 1)

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255 + .5).astype(np.uint8)

def main(out):
    os.makedirs(out, exist_ok=True)
    fine = band(60, 300); broad = band(2, 10); clump = band(12, 40)
    Image.fromarray((np.stack([to01(fine), to01(broad), to01(clump)], -1) * 255).astype(np.uint8), 'RGB').save(os.path.join(out, 'T_PSG_Noise.png'))
    # grass: many tiny blade tips (very fine, slightly stretched) plus clumps
    blades = band(180, 480, aniso=(1, 0.55)) + 0.6 * band(90, 200) + 0.5 * band(14, 40)
    Image.fromarray(normal_from_height(blades, 0.9), 'RGB').save(os.path.join(out, 'T_PSG_GrassN.png'))
    # sand: rake grooves along one axis (4 per tile repeat, wobbling), plus grain
    y = np.arange(N) / N
    wob = band(1, 4)[:, :1] * 0.004
    grooves = np.sin((y[:, None] + wob + band(2, 6) * 0.003) * 2 * np.pi * 48) * 0.8
    grain = band(250, 500) * 0.6 + band(20, 60) * 0.5
    Image.fromarray(normal_from_height(grooves + grain, 0.5), 'RGB').save(os.path.join(out, 'T_PSG_SandN.png'))
    print('ok')

if __name__ == '__main__':
    main(sys.argv[1])
