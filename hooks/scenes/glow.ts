// Mouse glow: a soft pool of light that follows the pointer over a still scene, in the theme's own tint.
// It never flashes: it fades in over a third of a second, fades out within half a second of the pointer leaving,
// and is fainter where the pointer is over part of the app (`over` 1) than over the bare backdrop.
import { clamp, length, max, mix, picture, pointers, scene, shader, smoothstep, values, vec2, vec3, vec4 } from 'claude-code/shader'

// The tint (0 to 1 each) and how strongly it shows (0 = off). The mod sends these with each theme.
const look = values({ r: [0, 1], g: [0, 1], b: [0, 1], strength: [0, 1], reach: [40, 320] })

const lit = picture(p => {
  const under = scene.sample(p.uv)
  let light = 0
  for (const finger of pointers) {
    const here = clamp(finger.age / 0.35, 0, 1) * (1 - clamp(finger.gone / 0.5, 0, 1)) * mix(1, 0.4, finger.over)
    const away = length(vec2(p.point - finger.at))
    light = max(light, here * (1 - smoothstep(0, look.reach, away)))
  }
  const tint = vec3(look.r, look.g, look.b)
  return vec4(mix(vec3(under.rgb), tint, light * light * look.strength), 1)
})

export default shader({ fps: 30, passes: [lit] })
