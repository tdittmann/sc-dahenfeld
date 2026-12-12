import pluginVue from 'eslint-plugin-vue';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting';

export default defineConfigWithVueTs(
  {
    ignores: [
      'www/**',
      'android/**',
      'ios/**',
      'resources/**',
      'node_modules/**',
      'src/environments/**',
      'coverage/**',
    ],
  },
  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  {
    rules: {
      // Never log tokens or personal data; debugging output must not reach release builds.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'vue/multi-word-component-names': 'off',
      // Article HTML is cleaned on the server and again with DOMPurify (utils/sanitize.ts).
      'vue/no-v-html': 'off',
      // Ionic web components use native slots (slot="fixed", slot="start" …).
      'vue/no-deprecated-slot-attribute': [
        'error',
        { ignore: ['IonRefresher', 'IonButtons', 'IonFab', 'IonIcon', 'IonLabel'] },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  skipFormatting,
);
