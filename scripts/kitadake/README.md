# Kitadake panorama bake

Rebuilds `public/kitadake/pano.webp` from GSI elevation tiles (国土地理院 地理院タイル, 標高タイル:
DEM1A near the hut, DEM5A to 6 km, DEM10B out to Mount Fuji). Needs Python with numpy and Pillow.

    python3 fetch.py tiles                                  # download the tiles (about 64 MB, not committed)
    KITADAKE_TILES=tiles python3 bake.py . 6.5 48 out       # camera 6.5 m east, 48 m north of the hut map point
    cp out.webp ../../public/kitadake/pano.webp; cp out-light.webp ../../public/kitadake/pano-light.webp

The terrain, skyline and sun direction are computed. The hut, benches and sign are hand-built
solids placed from the GSI aerial photo and a visitor photo; they are approximations.
