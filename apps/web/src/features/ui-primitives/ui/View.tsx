import { Field } from '#shared/ui';
import styles from './View.module.css';
const themeLabels: Readonly<Record<string, string>> = {
  'warm-light-v2': 'Главная',
  gray: 'Нейтральная',
  contrast: 'Контрастная',
};
const accentLabels: Readonly<Record<string, string>> = {
  cobalt: 'Кобальт',
  arctic: 'Арктика',
  pine: 'Хвоя',
  lichen: 'Лишайник',
  elderberry: 'Бузина',
  mulberry: 'Шелковица',
  mocha: 'Мокко',
  cashmere: 'Кашемир',
};
interface ViewProps {
  theme: string;
  accent: string;
  themes: readonly string[];
  accents: readonly string[];
  onChange: (value: { theme: string; accent: string }) => void;
}
export function View({ theme, accent, themes, accents, onChange }: ViewProps): React.JSX.Element {
  return (
    <div className={styles['controls']} aria-label="Внешний вид">
      <Field label="Тема">
        {(props) => (
          <select
            {...props}
            value={theme}
            onChange={(event) => {
              onChange({ theme: event.target.value, accent });
            }}
          >
            {themes.map((value) => (
              <option key={value} value={value}>
                {themeLabels[value] ?? value}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Акцент">
        {(props) => (
          <select
            {...props}
            value={accent}
            onChange={(event) => {
              onChange({ theme, accent: event.target.value });
            }}
          >
            {accents.map((value) => (
              <option key={value} value={value}>
                {accentLabels[value] ?? value}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  );
}
