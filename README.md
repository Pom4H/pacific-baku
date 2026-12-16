# Pacific · A coastal scene in Baku

Make an eight-second vertical background with a moving camera, wind in the palms and shadows that travel across the parking bays. The scene uses [Baku](https://github.com/anomalyco/baku) to build an editable Blender project from Psychoscript. The default ocean is procedural. You can render the whole shot without supplying footage.

[Download the 8-second MP4](https://github.com/Pom4H/pacific-baku/raw/refs/heads/main/docs/Pacific.mp4) · 1080 × 1920 · 24 fps

| Default · 26 mm | Softer shadows · 28 mm |
| :---: | :---: |
| <img src="docs/coast.png" width="300" alt="Tall palms framing a broad view of the ocean, with crisp leaf shadows across the foreground"> | <img src="docs/late.png" width="300" alt="A tighter crop of the same view with longer, softer shadows"> |

Both previews show frame 45. [Recreate the second look](#try-a-softer-look) or [jump to the photorealism guide](#make-the-shot-more-photorealistic).

## Build your first shot

Tested on Windows with PowerShell 7, Baku 0.7.2, Blender 5.3.0 and EEVEE on an AMD Radeon 760M. The script runs in Baku's JavaScript environment. It uses `C.scene`, `D.objects` and `bulk.mesh_upload`. Node.js and the Blender Python console cannot run it directly.

1. Install [Baku for Windows](https://github.com/anomalyco/baku#install). Use the default installation or pass the path to `ba.exe` with `-Ba`.
2. Run these commands in PowerShell.

```powershell
git clone https://github.com/Pom4H/pacific-baku.git
cd pacific-baku
./rebuild.ps1 -Preview
```

Open the new `pacific-<id>.blend` and the matching 540 × 960 PNG. The preview always uses six samples. For a full 1080 × 1920 render, run the following command.

```powershell
./rebuild.ps1 -Render
```

Each run creates a fresh session and a unique project. The render also writes a silent MP4 at 24 fps and 192 PNGs in a matching frames directory. Leave about 1 GB free for a render. Running `./rebuild.ps1` alone builds just the scene. To render manual changes made in Blender, use Blender's Render Animation on your edited file. The script rebuilds from source every time.

## Tune the scene

Edit the `look` object at the [top of Pacific.js](Pacific.js#L6-L20), save and run `./rebuild.ps1 -Preview` again. Change one value per comparison. Keep the seed fixed until the lighting is right.

| Control | Default | What to try |
| --- | ---: | --- |
| `lensMM` | 26 | Try 24 to include more sky or 28 to bring the trunks closer to the edges. |
| `cameraHeight` | 2.12 | Lower it to 1.65 metres for a standing viewpoint. Check how much beach the fence hides. |
| `cameraMotion` | 1 | Use 0 for a locked camera, 0.4 for a gentle drift. At 1 the camera travels 1.72 m from side to side. |
| `wind` | 1 | Use 0 to freeze the palms, 0.55 for a light breeze. This scales crown rotation and leaflet bending together. |
| `seed` | 64158 | Try 64159 for a different arrangement of leaves, small plants and surface detail. |
| `sunDirection` | [0.75, -0.63, -1] | Direction of light travel in world coordinates. Reduce the magnitude of the last number to lengthen shadows. |
| `sunEnergy`, `skyFill` | 4.75, 0.52 | The first controls direct sun. The second lifts shaded surfaces. Watch the sand and tree trunks together. |
| `sunAngle` | 0.012 | Angular diameter in radians. Try 0.009 for crisp leaves or 0.026 for softer shadow edges. |
| `asphaltNormal` | 0.72 | Lower toward 0.45 if the asphalt sparkles as the camera moves. |
| `leafGlow` | 0.108 | Lower to 0.06 if shaded fronds look luminous. This is a small emission boost. |
| `samples` | 12 | Try 32 or 64 for the full sequence if leaf edges shimmer. This setting does not affect the quick preview. |
| `useVideo` | false | Switch to a local clip only after following the [water instructions](#use-your-own-surf-footage). |

### Try a softer look

Replace the entire `look` block with this preset to match the right-hand preview. The tighter lens makes the nearest palm larger. The lower sun makes its shadow longer, while the larger angular diameter softens its edge.

```js
const look = {
  seed: 64158,
  lensMM: 28,
  cameraHeight: 2.12,
  cameraMotion: 0.4,
  wind: 0.55,
  sunEnergy: 4.2,
  sunAngle: 0.026,
  sunDirection: [0.89, -0.74, -0.84],
  skyFill: 0.67,
  asphaltNormal: 0.48,
  leafGlow: 0.06,
  samples: 12,
  useVideo: false,
};
```

### Move a palm

Search for `let palms =` in Pacific.js. Each row has seven fields. For example, the first palm uses this row.

```js
// x, y, height, leanX, leanY, size, number of fronds
[-3.89, -2.16, 9.82, -0.37, 0.1, 1.03, 26]
```

The first two numbers place the base in the rotated parking lot. The helper `point()` converts that position to world space. Height and lean are in metres. Try changing the fourth number to -0.65 to open up the centre without moving the base. Check that the trunk still meets the planting bed. The first six crowns have animated shape keys. The last two palms sit off camera and cast foreground shadows.

## Make the shot more photorealistic

Use frames **1, 49, 97 and 145** to check the four extremes of the camera path. A single still can hide sliding highlights, repetitive patterns and objects that enter the edge of the frame.

1. **Start with the contact shadows.** Look at the bases of the trunks, curb stones and fence posts. If an object appears to float, inspect its height from the side. Fix the contact before increasing ambient occlusion. Search for `fast_gi_distance` to adjust the existing 2.1 m range.
2. **Match the light to the sky.** The sky gradient and optical veil are hand-positioned. If you move the sun across the frame, move the bright side of the gradient and veil too. Search for `glow =` and `Optical veil`. The brightest sky should agree with the direction of the shadows.
3. **Break up the road surface.** The last argument of `box(road, ...)` sets the 4.4 m texture repeat. If the same crack appears in several bays, mix in a second, larger-scale noise texture with low contrast. For roughness variation, connect a roughness map set to Non-Color to the Principled BSDF Roughness input. Keep the normal maps in OpenGL convention.
4. **Give leaves depth.** Inspect the backlit tips against the sky. For a closer shot, reduce `leafGlow` and mix a Translucent BSDF tinted by the leaf vertex color into the frond shader. Begin with a mix factor of 0.1 and compare the sunny and shaded sides. Check for detached leaflets at peak wind.
5. **Choose water for the shot.** The default shader animates noise and foam on a distant plane. It works for this view across the parking lot. A low flight over water needs real surface geometry, reflections and a shoreline. For that shot, replace `08 • Breakers` with a mesh using Blender's Ocean modifier and test wave scale against the fence posts.
6. **Check motion before spending more render time.** Compare full-size crops of the palm edges and shadows on consecutive frames. If they flicker, raise `samples`. If a texture crawls, first reduce its normal strength or increase its physical scale. More samples will not fix repeated patterns.

### Use your own surf footage

Place a clip you can use at `assets/breakers.mp4`, then set `useVideo: true`. The original crop expects a 720 × 1280 portrait source at 24 fps, at least eight seconds long. The material takes the strip between 18% and 68% of the width and rows 786–882 from the top. It mirrors adjacent strips and fades the sky into the procedural horizon. Search for `882 / 1280` and `815 / 1280` to adjust the crop and fade for a different source.

Keep that clip beside your project under `assets/`. The eight still textures are packed into the blend. The movie stays external and is ignored by Git. A non-looping clip may jump at the cut. For the procedural version, the camera, crown motion, leaflet deformation and surf phase return to their starting pose at frame 193. Render frames 1–192 to avoid holding the first pose twice.

## Files and credits

- [Pacific.js](Pacific.js) creates the meshes, materials, lights, camera and animation.
- [portable.js](portable.js) makes image paths relative after the first save.
- [rebuild.ps1](rebuild.ps1) runs Baku, saves the project and optionally renders it.
- The included diffuse and OpenGL normal maps come from Poly Haven under [CC0](https://polyhaven.com/license). The four material sets are [Asphalt 04](https://polyhaven.com/a/asphalt_04), [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark), [Coast Sand 02](https://polyhaven.com/a/coast_sand_02) and [Gravel Ground 01](https://polyhaven.com/a/gravel_ground_01).
