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

// Viteのmodeで入口を分離し、公開バンドルからfixtureを除外する。
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing app root');
if (import.meta.env.MODE === 'fixture') {
  void import('../tests/fixtures/mount').then(({ mountFixture }) => mountFixture(root));
} else {
  void import('./app/public-entry').then(({ mountPublic }) => mountPublic(root));
}
