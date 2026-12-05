import './styles/tokens.css';
import './styles/base.css';
import './styles/room.css';
import './styles/header.css';
import './styles/artwork.css';
import './styles/navigation.css';
import './styles/caption.css';
import './styles/footer.css';
import './styles/layers.css';
import './styles/entrance.css';
import './styles/welcome.css';
import './styles/dialogs.css';

// fixtureの入口を明示する。本番入口は07c〜07eで実装し、公開時にfixtureを除外する。
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing app root');
if (import.meta.env.MODE !== 'fixture') throw new Error('Production entry is not ready');
void import('../tests/fixtures/mount').then(({ mountFixture }) => mountFixture(root));
