import './ecrans/styles.css'
import { accueil } from './ecrans/accueil'
import { lecteur } from './ecrans/lecteur'

const racine = document.getElementById('app')!

/** Deux écrans : #/ (accueil) et #/doc/<id> (lecteur). */
function router() {
  const id = location.hash.match(/^#\/doc\/(.+)$/)?.[1]
  if (id) lecteur(racine, id, () => (location.hash = '#/'))
  else accueil(racine, (doc) => (location.hash = `#/doc/${doc}`))
}
addEventListener('hashchange', router)
router()
