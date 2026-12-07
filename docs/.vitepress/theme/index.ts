import DefaultTheme from 'vitepress/theme';
import { defineClientComponent } from 'vitepress';
import type { Theme } from 'vitepress';

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // PHP runs in the browser only: the page is built without it
    app.component('Playground', defineClientComponent(() => import('./Playground.vue')));
  },
} satisfies Theme;
