# Pacific · A coastal scene in Baku

A wake boat crosses a sunlit bay, a surfer carves behind the stern and the camera drifts past a row of windblown palms. Five gulls cross the bay. The eight-second soundtrack combines recorded surf, a distant outboard motor and gull calls. Set `wakesurf: false` and `gulls: false` for a looping picture without the crossing. The scene uses [Baku](https://github.com/anomalyco/baku) to build an editable Blender project from Psychoscript. The default ocean is procedural. You can render the whole shot without supplying footage.

[Download the 8-second MP4](https://github.com/Pom4H/pacific-baku/raw/refs/heads/main/docs/Pacific.mp4) · 1080 × 1920 · 24 fps · AAC sound. The published MP4 uses 18 samples per frame. The default rebuild uses 24.

| Default · 26 mm | Quiet coast · 28 mm |
| :---: | :---: |
| <img src="docs/coast.png" width="300" alt="A wake boat and a surfer framed by two groups of palms"> | <img src="docs/late.png" width="300" alt="The same bay without the wake boat, with longer, softer shadows"> |

The previews show the middle of the shot. [Recreate the second look](#try-a-softer-look) or [jump to the photorealism guide](#make-the-shot-more-photorealistic).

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

Each run creates a fresh session and a unique project. The render also writes an MP4 with sound at 24 fps and 192 PNGs in a matching frames directory. Leave about 3 GB free for a render. Running `./rebuild.ps1` alone builds just the scene. To render manual changes made in Blender, use Blender's Render Animation on your edited file. The script rebuilds from source every time.

## Tune the scene

Edit the `look` object at the [top of Pacific.js](Pacific.js#L6-L23), save and run `./rebuild.ps1 -Preview` again. Change one value per comparison. Keep the seed fixed until the lighting is right.

| Control | Default | What to try |
| --- | ---: | --- |
| `lensMM` | 26 | Try 24 to include more sky or 28 to bring the trunks closer to the edges. |
| `cameraHeight` | 2.12 | Lower it to 1.65 metres for a standing viewpoint. Check how much beach the fence hides. |
| `cameraMotion` | 1 | Use 0 for a locked camera, 0.4 for a gentle drift. At 1 the camera travels 1.32 m from side to side. |
| `wind` | 1 | Use 0 to freeze the palms, 0.55 for a light breeze. This scales crown rotation and leaflet bending together. |
| `seed` | 64158 | Try 64159 for a different arrangement of leaves, small plants and surface detail. |
| `sunDirection` | [0.69, -0.69, -1] | Direction of light travel in world coordinates. Reduce the magnitude of the last number to lengthen shadows. |
| `sunEnergy`, `skyFill` | 6.35, 1.04 | The first controls direct sun. The second lifts shaded surfaces. Watch the sand and tree trunks together. |
| `sunAngle` | 0.016 | Angular diameter in radians. Try 0.009 for crisp leaves or 0.026 for softer shadow edges. |
| `asphaltNormal` | 0.89 | Lower toward 0.45 if the asphalt sparkles as the camera moves. |
| `leafGlow` | 0.092 | Lower to 0.06 if shaded fronds look luminous. This is a small emission boost. |
| `samples` | 24 | Try 32 or 64 for the full sequence if leaf edges shimmer. This setting does not affect the quick preview. |
| `wakesurf` | true | Set to false to remove the boat, driver, surfer, wake and spray together. |
| `swell` | 0.86 | The Ocean wave scale. Try 0.52 for gentle water or 1.0 for a stronger swell. Rebuild to resample the boat and board. |
| `gulls` | true | Five birds with independent glide and flap cycles. Disable to omit the birds and their calls. |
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
  sunEnergy: 5.2,
  sunAngle: 0.026,
  sunDirection: [0.89, -0.74, -0.84],
  skyFill: 1.11,
  asphaltNormal: 0.48,
  leafGlow: 0.06,
  samples: 24,
  wakesurf: false,
  swell: 0.62,
  gulls: false,
  useVideo: false,
};
```

### Tune the crossing and waves

The boat and birds make one-way passes. For a repeating picture, set `wakesurf`, `gulls` and `useVideo` to false. This switches the ocean to a crossfade between two offset wave spectra. The beach recording has its own timing. Crossfade the audio in your editor if you repeat the shot.

- Search for `17.25 - 38.5` in Pacific.js. The first coordinate starts at 17.25 m and decreases by 38.5 m over the shot. Reduce 38.5 to 30 for a slower pass. The second coordinate places the action about 112 m from the camera. Move the entire group to preserve the alignment of the wake and the board.
- Search for `board.location`. Its third component controls how high the rider sits on the crest. Change it in 0.02 m steps. Check frames 49, 89 and 145 for a visible gap under the board.
- The Blender Ocean modifier displaces a mesh with more vertices near the beach. The script samples it every three frames into 65 shape keys, then ray casts the resulting surface beneath the bow, stern, port, starboard and board. Pitch, roll and heave follow the surface. The wake follows it with a Shrinkwrap modifier. Foam and glints are shaded separately.
- To change the gull paths, edit `flight` and the nearby bird location keys. The first bird flies diagonally past the camera. Each wing has separate upstroke, downstroke and wrist poses.

### Mix the sound

[rebuild.ps1](rebuild.ps1) renders the pictures. [mix.ps1](mix.ps1) assembles the MP4 using Baku's native editor with the three 48 kHz WAVs in [audio](audio/). The blend holds the visual scene. The soundtrack is added at export.

Edit [audio/mix.json](audio/mix.json) to adjust the engine trim, low-pass cutoff, Doppler speed and pan curve. The motor moves from right to left with the boat. For a quieter pass, lower its gain from -14.4 to -17 dB. The master targets -22 LUFS with a -1.6 dBTP ceiling. When substituting a recording, keep its sample rate at 48 kHz and adjust the sample offsets and lengths.

### Move a palm

Search for `let palms =` in Pacific.js. Each row has seven fields. For example, the first palm uses this row.

```js
// x, y, height, leanX, leanY, size, number of fronds
[-4.09, -2.16, 9.76, 0.08, 0.1, 1.0, 32]
```

The first two numbers place the base in the rotated parking lot. The helper `point()` converts that position to world space. Height and lean are in metres. Try changing the fourth number to -0.65 to open up the centre without moving the base. Check that the trunk still meets the planting bed. The first six crowns have animated shape keys. The last two palms sit off camera and cast foreground shadows.

## Make the shot more photorealistic

Use frames **1, 49, 97 and 145** to check the four extremes of the camera path. A single still can hide sliding highlights, repetitive patterns and objects that enter the edge of the frame.

1. **Start with the contact shadows.** Look at the bases of the trunks, curb stones and fence posts. If an object appears to float, inspect its height from the side. Fix the contact before increasing ambient occlusion. Search for `fast_gi_distance` to adjust the existing 2.1 m range.
2. **Match the light to the sky.** The 4K HDR panorama supplies cloud detail and ambient light. The shader limits its brightest pixels so the separate Sun controls cast shadows. When changing the angle, rotate the world Mapping node and move the optical veil toward the light. Check both the shaded bark and the brightest clouds.
3. **Break up the road surface.** The last argument of `box(road, ...)` sets the 3.26 m repeat. The `patina()` function adds a larger scan, stains and fine grain. If the surface looks too busy, lower the 0.6 multiplier on the grain layer. Roughness and OpenGL normal maps use Non-Color data.
4. **Give leaves depth.** Inspect the backlit tips against the sky. The frond material mixes in a Translucent BSDF at 0.31. Compare 0.18 and 0.38 at the same seed. The frond geometry has a central fold, dry tips and separate shape keys for bending. Inspect the edges at peak wind.

5. **Watch the wave crests.** Check where the hull meets the water and whether the board vanishes behind a crest. Increase `swell` in small increments. The sky glints and breaking foam are tuned for this shore camera. A water-level close-up would need a more detailed surface shader.
6. **Check motion before spending more render time.** Compare full-size crops of the palm edges and shadows on consecutive frames. If they flicker, raise `samples`. If a texture crawls, first reduce its normal strength or increase its physical scale. More samples will not fix repeated patterns.

### Use your own surf footage

Place a clip you can use at `assets/breakers.mp4`, then set `useVideo: true`. The original crop expects a 720 × 1280 portrait source at 24 fps, at least eight seconds long. The material takes the strip between 18% and 68% of the width and rows 786–882 from the top. It mirrors adjacent strips and fades the sky into the procedural horizon. Search for `882 / 1280` and `815 / 1280` to adjust the crop and fade for a different source.

Keep that clip beside your project under `assets/`. The twelve still textures including the HDR sky are packed into the blend. The movie stays external and is ignored by Git. A non-looping clip may jump at the cut. With procedural water and both the boat and gulls disabled, the camera, crown motion, leaflet deformation and surf phase return to their starting pose at frame 193. Render frames 1–192 to avoid holding the first pose twice.

## Files and credits

- [Pacific.js](Pacific.js) creates the meshes, materials, lights, camera and animation.
- [portable.js](portable.js) makes image paths relative after the first save.
- [rebuild.ps1](rebuild.ps1) runs Baku, saves the project and optionally renders it.
- The included diffuse and OpenGL normal maps come from Poly Haven under [CC0](https://polyhaven.com/license). The sources are [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Asphalt 04](https://polyhaven.com/a/asphalt_04), [Palm Bark](https://polyhaven.com/a/palm_bark), [Coast Sand 02](https://polyhaven.com/a/coast_sand_02) and [Gravel Ground 01](https://polyhaven.com/a/gravel_ground_01).
- [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) from Poly Haven supplies the HDR sky under CC0.
- [alkaibeach.aif by jasinski](https://freesound.org/people/jasinski/sounds/18363/) is a field recording of waves in Seattle. The original MP3 preview and a 48 kHz excerpt are included.
- [River boat with outboard engine by nomadas](https://freesound.org/people/nomadas/sounds/690161/) and [seagull.wav by speakingmusic](https://freesound.org/people/speakingmusic/sounds/586831/) supply the distant motor and gulls. All three recordings are [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The WAV excerpts were decoded from the high-quality previews.
