import { useTheme } from '../theme/ThemeContext';
import { pt } from './i18n';
import { Sheet } from './ui';

export function RulesSheet({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const body = theme.t('game.rules.body');
  const steps = body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^\d+[.、]\s*/, ''));
  return (
    <Sheet title={theme.t('game.rules.title', { title: theme.manifest.vocabulary.gameTitle })} onClose={onClose}>
      <p className="p-sheet-lead">{theme.manifest.tagline}</p>
      <ol className="rule-steps">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <button type="button" className="p-btn-primary wide" onClick={onClose}>
        {pt('rules.close')}
      </button>
    </Sheet>
  );
}
