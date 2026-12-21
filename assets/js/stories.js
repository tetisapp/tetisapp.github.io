const translations = [
  'Abro a janela e vejo o mar.',
  'Um barco se aproxima.',
  'É o meu pai!',
  'Ele acena para mim.',
]

export const stories = {
  italiano: {
    locale: 'it-IT',
    title: 'La barca',
    lines: ['Apro la finestra e vedo il mare.', 'Si avvicina una barca.', 'È mio padre!', 'Mi saluta con la mano.'],
  },
  ingles: {
    locale: 'en-US',
    title: 'The boat',
    lines: ['I open the window and see the sea.', 'A boat comes closer.', 'It’s my dad!', 'He waves at me.'],
    morningTitle: 'My morning',
    morning: ['I wake up at seven every morning.', 'First, I go to the bathroom.', 'I wash my face and brush my teeth.',
      'Then I go to the kitchen.', 'I make coffee and have breakfast.', 'I usually eat a brioche and drink coffee.',
      'After breakfast, I get dressed.', 'I leave home at eight thirty.'],
  },
  espanhol: {
    locale: 'es-ES',
    title: 'El barco',
    lines: ['Abro la ventana y veo el mar.', 'Se acerca un barco.', '¡Es mi padre!', 'Me saluda con la mano.'],
    morningTitle: 'Mi mañana',
    morning: ['Me despierto a las siete cada mañana.', 'Primero voy al baño.', 'Me lavo la cara y me cepillo los dientes.',
      'Luego voy a la cocina.', 'Preparo café y desayuno.', 'Suelo comer un brioche y tomar un café.',
      'Después de desayunar, me visto.', 'Salgo de casa a las ocho y media.'],
  },
  frances: {
    locale: 'fr-FR',
    title: 'Le bateau',
    lines: ['J’ouvre la fenêtre et je vois la mer.', 'Un bateau approche.', 'C’est mon père !', 'Il me fait signe de la main.'],
    morningTitle: 'Ma matinée',
    morning: ['Je me réveille à sept heures tous les matins.', 'Je vais d’abord à la salle de bains.', 'Je me lave le visage et je me brosse les dents.',
      'Puis je vais dans la cuisine.', 'Je prépare du café et je prends mon petit déjeuner.', 'D’habitude, je mange une brioche et je bois un café.',
      'Après le petit déjeuner, je m’habille.', 'Je pars de chez moi à huit heures et demie.'],
  },
}

export function languageFrom(search) {
  const value = new URLSearchParams(search).get('idioma')
  return Object.hasOwn(stories, value) ? value : ''
}

export function storyLine(language, index) {
  const story = stories[language || 'italiano']
  return { title: story.title, locale: story.locale, text: story.lines[index], translation: translations[index], total: story.lines.length }
}
