import { test } from 'node:test'
import assert from 'node:assert/strict'
import { languageFrom, stories, storyLine } from '../assets/js/stories.js'

test('links de campanha só preenchem idiomas disponíveis', () => {
  for (const key of Object.keys(stories)) assert.equal(languageFrom('?utm_source=meta&idioma=' + key), key)
  for (const search of ['', '?idioma=', '?idioma=alemao', '?idioma=constructor', '?idioma=__proto__']) {
    assert.equal(languageFrom(search), '')
  }
})

test('o exemplo inicial não declara uma preferência de cadastro', () => {
  assert.equal(languageFrom(''), '')
  assert.equal(storyLine('', 0).text, 'Apro la finestra e vedo il mare.')
})

test('trocar de idioma mantém a tradução e a posição na história', () => {
  for (const [key, story] of Object.entries(stories)) {
    assert.equal(story.lines.length, 4)
    if (story.morning) assert.equal(story.morning.length, 8)
    for (const [index, text] of story.lines.entries()) {
      const line = storyLine(key, index)
      assert.equal(line.text, text)
      assert.ok(line.translation)
      assert.equal(line.translation, storyLine('italiano', index).translation)
      assert.equal(line.locale, story.locale)
    }
  }
})
