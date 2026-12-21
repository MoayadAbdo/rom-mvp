# 3D guide model

`person.glb`, `skin.webp`, `normal.webp` and `surface.webp` are made from the avatar
**Sports_Male_04** (Assets/Avatars/Professions) of the Microsoft Rocketbox Avatar Library
(https://github.com/microsoft/Microsoft-Rocketbox), released under the MIT License (below).

Changed for this app by `tools/guide3d/convert-model.mjs --textured`: kept the high-detail body mesh,
folded the face bones into the head bone, stored the model in metres, and put the body and head
textures side by side: colour (`skin.webp`) and the normal maps (`normal.webp`) at half size,
2048×1024 (the TGAs halved with `tga.mjs` `shrink` first; full size cost each guide 85 MB of
graphics memory and looked the same on screen), and a small map made from the colour and specular
textures with skin share and roughness (`surface.webp`). The model also keeps flat part colours,
used if the textures don't load.

Paper: Gonzalez-Franco M, Ofek E, Pan Y, et al. "The Rocketbox library and the utility of freely
available rigged avatars." Frontiers in Virtual Reality, 2020. DOI 10.3389/frvir.2020.561558

## MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
