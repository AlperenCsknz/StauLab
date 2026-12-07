import { createRoot } from 'react-dom/client';
import DecryptedText from './components/DecryptedText';
import AsciiWorld from './components/AsciiWorld';
import './styles.css';
import './site.js';

const decrypt = document.getElementById('decrypt-root');
if (decrypt) {
  decrypt.textContent = '';
  createRoot(decrypt).render(
    <DecryptedText
      text="dönüştürüyoruz."
      animateOn="inViewHover"
      effect="scramble"
      sequential
      revealDirection="random"
      speed={45}
      maxIterations={20}
      hoverRadius={110}
      scrambleColor="#B497E0"
      characters="01{}[]<>/\#$%&*+=;:?_"
      encryptedClassName="encrypted"
    />
  );
}

const world = document.getElementById('world-root');
if (world) createRoot(world).render(<AsciiWorld />);
