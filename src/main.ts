import '@fontsource/dotgothic16';
import './styles/main.css';
import { newSave } from './game/rules';
import { createApp } from './ui/app';
import { loadSave } from './ui/store';
import './ui/screens/title';
import './ui/screens/map';
import './ui/screens/stage';
import './ui/screens/market';
import './ui/screens/battle';
import './ui/screens/boss';
import './ui/screens/kitchen';
import './ui/screens/party';
import './ui/screens/dex';

const root = document.getElementById('app')!;
const app = createApp(root, loadSave() ?? newSave());
app.go({ name: 'title' });
