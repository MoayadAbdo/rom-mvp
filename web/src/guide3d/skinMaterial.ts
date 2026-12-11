import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, ShaderChunk, type Texture, Vector2 } from 'three'

/** The person's pictures: colour, and the optional surface detail (see tools/guide3d/textures.mjs). */
export interface SkinMaps {
  color: Texture
  /** Fine relief: cloth folds, knuckles, pores. */
  normal: Texture | null
  /** Red = how much is skin, green = roughness. */
  surface: Texture | null
}

/** How much of the measured part's own colour gives way to amber (the rest keeps skin and cloth detail). */
const HIGHLIGHT_MIX = 0.72

/** How far light wraps past the shadow edge on skin, and its colour there (red travels furthest in skin). */
const SCATTER_WRAP = 0.5
const SCATTER_TINT = '0.62, 0.24, 0.16'

/**
 * Direct light on skin, with light passing a little into it: past the shadow edge the skin still
 * glows warm, as real skin does, instead of turning grey like plastic. Cloth is lit as before.
 */
const SKIN_LIGHT = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );'
const scatteredLights = () =>
  `float skinShare = 0.0;\n${ShaderChunk.lights_physical_pars_fragment.replace(
    SKIN_LIGHT,
    `float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + ${SCATTER_WRAP.toFixed(3)} ) / ${(1 + SCATTER_WRAP).toFixed(3)} );
    vec3 scatter = skinShare * ( wrapNL - dotNL ) * vec3( ${SCATTER_TINT} ) * directLight.color;
    reflectedLight.directDiffuse += ( irradiance + scatter ) * diffuseBRDF * ( 1.0 - F );`,
  )}`

/**
 * The person's photo-textured material, physically based: skin a little glossy, cloth matt, both
 * with the texture's fine relief. The measured part is drawn over in amber: a per-vertex
 * `highlight` (0–1) mixes the texture toward amber, keeping its light and shade so it still reads
 * as skin and cloth.
 */
export function highlightedSkin(maps: SkinMaps, amber: string): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    map: maps.color,
    normalMap: maps.normal,
    normalScale: new Vector2(0.9, 0.9),
    roughnessMap: maps.surface,
    roughness: maps.surface ? 1 : 0.62,
    metalness: 0,
    // skin and cloth reflect about 3% head-on
    ior: 1.4,
    // a soft fabric and skin-down sheen at the edges, in the texture's own colour
    sheen: 0.35,
    sheenRoughness: 0.75,
    sheenColor: new Color('#ffffff'),
    sheenColorMap: maps.color,
  })
  const tint = new Color(amber)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.highlightColor = { value: tint }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float highlight;\nvarying float vHighlight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHighlight = highlight;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 highlightColor;\nvarying float vHighlight;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float shade = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, highlightColor * (0.18 + 1.6 * shade), vHighlight * ${HIGHLIGHT_MIX.toFixed(2)});`,
      )
    if (maps.surface) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_physical_pars_fragment>', scatteredLights())
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nskinShare = texelRoughness.r;')
    }
  }
  return material
}

/** Hair cards and lashes: cut out by the texture's alpha, seen from both sides. */
export const hairMaterial = (map: Texture) => new MeshStandardMaterial({ map, alphaTest: 0.4, side: DoubleSide, roughness: 0.7, metalness: 0 })
