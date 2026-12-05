import { Color, DoubleSide, MeshStandardMaterial, type Texture } from 'three'

/**
 * The person's photo-textured material, with the measured part drawn over in amber: a per-vertex
 * `highlight` (0–1) mixes the texture toward amber, keeping its light and shade so it still reads
 * as skin and cloth.
 */
export function highlightedSkin(map: Texture, amber: string): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map, roughness: 0.74, metalness: 0 })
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
        diffuseColor.rgb = mix(diffuseColor.rgb, highlightColor * (0.3 + 1.25 * shade), vHighlight);`,
      )
  }
  return material
}

/** Hair cards and lashes: cut out by the texture's alpha, seen from both sides. */
export const hairMaterial = (map: Texture) => new MeshStandardMaterial({ map, alphaTest: 0.4, side: DoubleSide, roughness: 0.7, metalness: 0 })
