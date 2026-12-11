import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goldenLayerOn, readSwitches, silhouetteColour, switchClasses } from '../build-tests/features/display/displaySwitches.js'
import { figureArt } from '../build-tests/features/records/bodyArt.js'

test('the golden layer is on unless ?golden=0', () => {
  assert.equal(goldenLayerOn(''), true)
  assert.equal(goldenLayerOn('?joint=elbow'), true)
  assert.equal(goldenLayerOn('?golden=1'), true)
  assert.equal(goldenLayerOn('?golden=0'), false)
})

test('with no switches the app opens golden, navy, with silhouettes and the simple page', () => {
  assert.deepEqual(switchClasses(readSwitches('')), ['golden', 'palette-navy', 'body-silhouette', 'view-simple'])
  assert.deepEqual(switchClasses(readSwitches('?joint=elbow&palette=red')), ['golden', 'palette-navy', 'body-silhouette', 'view-simple'])
})

test('each default can be turned back', () => {
  assert.deepEqual(switchClasses(readSwitches('?golden=0&palette=sage&body=photo&view=full')), [])
  assert.equal(readSwitches('?view=full').view, null)
  assert.equal(readSwitches('?body=photo').body, null)
  assert.equal(readSwitches('?palette=sage').palette, null)
})

test('palette takes one value, and an unknown one keeps navy', () => {
  assert.equal(readSwitches('?palette=deep').palette, 'deep')
  assert.equal(readSwitches('?palette=teal').palette, 'teal')
  assert.equal(readSwitches('?palette=sky').palette, 'sky')
  assert.equal(readSwitches('?palette=purple').palette, 'navy')
  assert.equal(readSwitches('?dev=1').dev, true)
  assert.equal(readSwitches('?joint=elbow').dev, false)
})

test('the silhouette takes the palette colour, sage on the first palette, and is off with ?body=photo', () => {
  assert.equal(silhouetteColour(readSwitches('')), 'navy')
  assert.equal(silhouetteColour(readSwitches('?palette=sage')), 'sage')
  assert.equal(silhouetteColour(readSwitches('?palette=deep')), 'deep')
  assert.equal(silhouetteColour(readSwitches('?palette=teal')), 'teal')
  assert.equal(silhouetteColour(readSwitches('?body=photo')), null)
})

test('a silhouette keeps the joint points of the picture and only changes the file', () => {
  const photo = figureArt('woman', false, '/')
  const sage = figureArt('woman', false, '/', 'sage')
  assert.equal(photo.src, '/bodies/woman-cardigan-front.png')
  assert.equal(sage.src, '/bodies/silhouettes/woman-cardigan-sage.png')
  assert.equal(figureArt('man', true, '/', 'navy').src, '/bodies/silhouettes/man-shirt-navy-160.png')
  assert.deepEqual(sage.points, photo.points)
  assert.equal(sage.aspect, photo.aspect)
})
