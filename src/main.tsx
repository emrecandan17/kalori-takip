import { render } from 'preact';
import { App } from './ui/App';
import './ui/styles.css';

render(<App />, document.getElementById('app')!);
// Telefonun verileri kendiliğinden silmemesini iste.
void navigator.storage?.persist?.();
