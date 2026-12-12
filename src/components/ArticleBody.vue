<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { openInBrowser } from '@/native/platform';
import { classifyLink, sanitizeArticleHtml } from '@/utils/sanitize';

/**
 * Article HTML (cleaned on the server, sanitised again here). Link taps are intercepted:
 * club article links open in the app, in-page anchors (course week plan) scroll to their
 * target, everything else opens in the in-app browser. Icon placeholders of the club page
 * blocks (`<span data-icon="pin">`) get the icon of the app's sprite (no SVG in article HTML).
 */
const props = defineProps<{ html: string }>();
const router = useRouter();
const root = ref<HTMLElement | null>(null);
const safe = computed(() => sanitizeArticleHtml(props.html));

const SVG = 'http://www.w3.org/2000/svg';

function fillIcons(): void {
  root.value?.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    if (el.firstElementChild) return;
    const name = /^[a-z0-9-]+$/.test(el.dataset.icon ?? '') ? el.dataset.icon! : 'check';
    const id = document.getElementById(`i-${name}`) ? name : 'check';
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', `#i-${id}`);
    svg.appendChild(use);
    el.appendChild(svg);
  });
}

onMounted(fillIcons);
watch(safe, fillIcons, { flush: 'post' });

async function onClick(event: MouseEvent): Promise<void> {
  const link = (event.target as HTMLElement | null)?.closest('a');
  if (!link) return;
  const href = link.getAttribute('href') ?? '';
  const target = classifyLink(href);
  if (target.kind === 'anchor') {
    const id = href.slice(1);
    const el = id ? root.value?.querySelector(`[id="${CSS.escape(id)}"]`) : null;
    if (el) {
      event.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }
  event.preventDefault();
  if (target.kind === 'article' && link.dataset.external !== '1')
    await router.push({ name: 'article', params: { id: target.id } });
  else await openInBrowser(target.kind === 'browser' ? target.url : href);
}
</script>

<template>
  <div ref="root" class="prose" @click="onClick" v-html="safe" />
</template>

<style scoped>
.prose :deep(img) {
  max-width: 100%;
  height: auto;
}
.prose :deep(table) {
  display: block;
  overflow-x: auto;
}
.prose :deep(.app-embed) {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--color-surface-alt);
  border: 1px dashed var(--color-border);
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.prose :deep(.app-embed a) {
  font-family: var(--font-display);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
/* Club pages: blocks the server builds from the website layouts' custom fields (PageFields). */
.prose :deep(.page-lead) {
  font-size: 1.0625rem;
  color: var(--color-ink-muted);
}
.prose :deep(.page-note) {
  padding: var(--space-3) var(--space-4);
  background: var(--color-surface-alt);
  border-left: 3px solid var(--color-brand);
  font-size: var(--fs-small);
}
.prose :deep(.page-card) {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-top: 3px solid var(--color-brand);
}
.prose :deep(.page-card > * + *) {
  margin-top: var(--space-3);
}
.prose :deep(.page-card h2),
.prose :deep(.page-card h3) {
  margin-top: 0;
}
.prose :deep(.page-card h3) {
  font-size: var(--fs-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-ink-muted);
}
.prose :deep(.page-card h2 + h3),
.prose :deep(.page-card__sub + h3),
.prose :deep(ul + h3),
.prose :deep(img + h3) {
  margin-top: var(--space-4);
}
.prose :deep(.page-card__sub) {
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.prose :deep(.page-contacts),
.prose :deep(.page-times),
.prose :deep(.page-facts),
.prose :deep(.page-people),
.prose :deep(.page-docs),
.prose :deep(.page-list) {
  list-style: none;
  padding: 0;
}
.prose :deep(.page-contacts li) {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  padding: var(--space-2) 0;
}
.prose :deep(.page-contacts li > span:last-child),
.prose :deep(.page-people li) {
  display: flex;
  flex-direction: column;
}
.prose :deep(.page-contacts li span span) {
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
/* Avatar with initials: red circle like the website (.avatar). */
.prose :deep(.page-contacts__avatar) {
  display: grid;
  place-items: center;
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.125rem;
}
.prose :deep(.page-people li),
.prose :deep(.page-list li),
.prose :deep(.page-docs li:not(:has(.page-doc))) {
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
}
.prose :deep(.page-people__role) {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-ink-muted);
}
.prose :deep(.page-steps) {
  padding-left: 1.25rem;
}
.prose :deep(.page-steps li + li) {
  margin-top: var(--space-3);
}
.prose :deep(.page-sponsors) {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
  list-style: none;
  padding: 0;
}
.prose :deep(.page-sponsors li) {
  display: grid;
  place-items: center;
  min-height: 72px;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  background: #fff;
}
.prose :deep(.page-sponsors img) {
  max-height: 56px;
  width: auto;
}
.prose :deep(.page-link) {
  font-family: var(--font-display);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
/* ---- Website department / courses layouts (template components.css: .slot, .offer, .fact,
   .time, .week, .course, .contact-card, .notice), same tokens. ---- */
.prose :deep(.page-icon) {
  display: inline-flex;
  flex: none;
}
.prose :deep(.page-icon .icon) {
  width: 100%;
  height: 100%;
}
.prose :deep(.page-section) {
  margin-top: var(--space-6);
  font-size: 1.645rem;
  text-transform: uppercase;
  letter-spacing: 0.01em;
}
.prose :deep(.page-label) {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--fs-xs);
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-ink-muted);
}
.prose :deep(.page-times) {
  display: grid;
  gap: var(--space-2);
}
.prose :deep(.page-times li) {
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: var(--space-1) var(--space-3);
  align-items: center;
  padding: var(--space-3);
  border-radius: var(--radius-sm);
  background: var(--color-surface-alt);
}
.prose :deep(.page-times__day) {
  grid-row: span 2;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  background: var(--color-dark);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 700;
  text-transform: uppercase;
}
.prose :deep(.page-times strong) {
  font-family: var(--font-display);
  font-size: 1.125rem;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.prose :deep(.page-times small) {
  display: block;
  font-family: var(--font-body);
  font-weight: 400;
  font-size: var(--fs-xs);
  color: var(--color-ink-muted);
}
.prose :deep(.page-times li > span:last-child:not(.page-times__day)),
.prose :deep(.page-course__where) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.prose :deep(.page-times .page-icon),
.prose :deep(.page-course__where .page-icon) {
  width: 14px;
  height: 14px;
}
.prose :deep(.page-slot) {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-5);
  background: var(--color-primary-fill, var(--color-primary));
  color: #fff;
}
.prose :deep(.page-slot__day) {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--fs-xs);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: 0.85;
}
.prose :deep(.page-slot__time) {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 2.5rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.prose :deep(.page-slot__place) {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}
.prose :deep(.page-slot__place .page-icon) {
  width: 18px;
  height: 18px;
}
.prose :deep(.page-offer),
.prose :deep(.page-course) {
  padding: var(--space-6) var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}
.prose :deep(.page-offer) {
  border-left: 4px solid var(--color-primary);
}
.prose :deep(.page-course) {
  border-top: 4px solid var(--color-primary);
}
.prose :deep(.page-offer + .page-offer),
.prose :deep(.page-course + .page-course) {
  margin-top: var(--space-5);
}
.prose :deep(.page-offer > * + *),
.prose :deep(.page-course > * + *) {
  margin-top: var(--space-3);
}
.prose :deep(.page-offer__head) {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2) var(--space-3);
}
.prose :deep(.page-offer h3),
.prose :deep(.page-course h3) {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 600;
  text-transform: uppercase;
}
.prose :deep(.page-offer__age) {
  padding: 2px var(--space-2);
  background: var(--color-dark);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 0.9375rem;
  letter-spacing: 0.04em;
}
.prose :deep(.page-offer__tagline) {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 1.125rem;
  color: var(--color-ink-muted);
}
.prose :deep(.page-offer p:not([class])),
.prose :deep(.page-course p:not([class])) {
  color: var(--color-ink-muted);
}
.prose :deep(.page-offer .page-label) {
  margin-top: var(--space-5);
}
.prose :deep(.page-offer .page-label + .page-times) {
  margin-top: var(--space-2);
}
.prose :deep(.page-course__when) {
  display: flex;
  flex-direction: column;
  font-family: var(--font-display);
  font-weight: 600;
  color: var(--color-primary);
}
.prose :deep(.page-course__when + .page-course__where) {
  margin-top: var(--space-2);
}
.prose :deep(.page-facts) {
  display: grid;
  gap: var(--space-3);
}
.prose :deep(.page-facts li) {
  display: flex;
  flex-direction: column;
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface-alt);
}
.prose :deep(.page-facts .page-icon) {
  width: 28px;
  height: 28px;
  color: var(--color-primary);
}
.prose :deep(.page-facts strong) {
  margin-top: var(--space-2);
  font-family: var(--font-display);
  font-size: 1.375rem;
  line-height: 1.1;
}
.prose :deep(.page-facts li span:not(.page-icon)) {
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.prose :deep(.page-week) {
  display: grid;
  gap: var(--space-4);
}
.prose :deep(.page-week__day h3) {
  margin: 0;
  padding: var(--space-2) var(--space-4);
  background: var(--color-dark);
  color: #fff;
  font-size: 1.125rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.prose :deep(.page-week__day ol) {
  display: grid;
  gap: var(--space-2);
  margin: var(--space-2) var(--space-2) 0;
  padding: 0;
  list-style: none;
}
.prose :deep(.page-chip) {
  display: block;
  padding: var(--space-3);
  background: var(--color-surface-alt);
  border-left: 3px solid var(--color-primary);
  color: var(--color-ink);
  text-decoration: none;
}
.prose :deep(.page-chip b) {
  display: block;
  font-family: var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--color-primary);
}
.prose :deep(.page-chip span) {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 1.125rem;
  line-height: 1.15;
}
.prose :deep(.page-contact) {
  margin-top: var(--space-6);
  padding: var(--space-5);
  background: var(--color-dark);
  color: #fff;
}
.prose :deep(.page-contact h2) {
  margin: 0 0 var(--space-4);
  font-size: 1.25rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #fff;
}
.prose :deep(.page-contact p),
.prose :deep(.page-contact .page-contacts li span span) {
  color: var(--color-on-dark-muted);
}
.prose :deep(.page-btn) {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 48px;
  margin-top: var(--space-5);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-sm);
  background: #fff;
  color: var(--color-primary);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 0.9375rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  text-align: center;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.prose :deep(.page-btn + .page-btn) {
  margin-top: var(--space-2);
}
.prose :deep(.page-btn--outline) {
  background: transparent;
  color: #fff;
  border: 1px solid rgb(255 255 255 / 0.5);
}
.prose :deep(.page-btn .page-icon) {
  width: 18px;
  height: 18px;
}
.prose :deep(.page-notice) {
  padding: var(--space-4) var(--space-5);
  background: var(--color-primary-soft);
  border-left: 4px solid var(--color-brand);
  font-size: var(--fs-small);
}
.prose :deep(.page-notice strong) {
  color: var(--color-primary);
}
.prose :deep(.page-notice > p) {
  display: inline;
}
/* ---- Website membership layout (template .join, .step, .fee, .doc, .section--alt) ---- */
.prose :deep(.page-join) {
  padding: var(--space-6) var(--space-5);
  background: var(--color-primary-fill, var(--color-primary));
  color: #fff;
}
.prose :deep(.page-join h2) {
  margin: 0;
  font-size: 2rem;
  line-height: 1.05;
  text-transform: uppercase;
  color: #fff;
}
.prose :deep(.page-join p) {
  margin-top: var(--space-3);
  color: rgb(255 255 255 / 0.92);
}
.prose :deep(.page-join__steps) {
  display: grid;
  gap: var(--space-5);
  margin-top: var(--space-6);
  padding: 0;
  list-style: none;
  counter-reset: step;
}
.prose :deep(.page-join__steps li) {
  counter-increment: step;
  padding-top: var(--space-3);
  border-top: 2px solid #fff;
}
.prose :deep(.page-join__steps li::before) {
  content: counter(step);
  display: block;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 2.5rem;
  line-height: 1;
}
.prose :deep(.page-join__steps h3) {
  margin-top: var(--space-2);
  font-size: 1.25rem;
  text-transform: uppercase;
  color: #fff;
}
.prose :deep(.page-join__steps p) {
  margin-top: var(--space-1);
  font-size: var(--fs-small);
}
.prose :deep(.page-join__steps a) {
  color: #fff;
  font-weight: 700;
  overflow-wrap: anywhere;
}
/* Grey section from the fees on, full width like the website. */
.prose :deep(.page-alt) {
  margin: var(--space-6) calc(-1 * var(--space-4)) calc(-1 * var(--space-6));
  padding: var(--space-2) var(--space-4) var(--space-8, 4rem);
  background: var(--color-surface-alt);
}
.prose :deep(.page-alt > * + *) {
  margin-top: var(--space-4);
}
.prose :deep(.page-alt > .page-fees__group) {
  margin-top: var(--space-7, 48px);
}
.prose :deep(.page-alt > .page-section ~ .page-section) {
  margin-top: var(--space-8, 64px);
}
.prose :deep(.page-fees) {
  display: grid;
  gap: var(--space-4);
  padding: 0;
  list-style: none;
}
.prose :deep(.page-fee) {
  display: grid;
  gap: var(--space-1);
  padding: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}
.prose :deep(.page-fee--hl) {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}
.prose :deep(.page-fee h3) {
  margin: 0;
  font-size: 1.375rem;
  font-weight: 600;
  text-transform: uppercase;
}
.prose :deep(.page-fee__price) {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 3.5rem;
  line-height: 1;
}
.prose :deep(.page-fee__price small) {
  font-size: 1.125rem;
  font-weight: 600;
}
.prose :deep(.page-fee p) {
  margin: 0;
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.prose :deep(.page-fee--hl p) {
  color: rgb(255 255 255 / 0.9);
}
.prose :deep(.page-fees--small .page-fee__price) {
  font-size: 2.25rem;
}
.prose :deep(.page-fees__group) {
  margin-top: var(--space-6);
  font-size: 1.375rem;
  text-transform: uppercase;
}
.prose :deep(.page-fees__group + .page-fees) {
  margin-top: var(--space-3);
}
.prose :deep(.page-docs) {
  display: grid;
  gap: 2px;
}
.prose :deep(.page-doc) {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 48px;
  padding: var(--space-3) var(--space-4);
  background: var(--color-surface-alt);
  color: var(--color-ink);
  text-decoration: none;
}
.prose :deep(.page-alt .page-doc) {
  background: transparent;
}
.prose :deep(.page-doc .page-icon) {
  width: 22px;
  height: 22px;
  color: var(--color-primary);
}
.prose :deep(.page-doc strong) {
  flex: 1;
}
.prose :deep(.page-doc small) {
  font-size: var(--fs-xs);
  color: var(--color-ink-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.prose :deep(.page-doc--main) {
  background: var(--color-dark);
  color: #fff;
}
.prose :deep(.page-doc--main .page-icon),
.prose :deep(.page-doc--main small) {
  color: var(--color-on-dark-muted);
}
.prose :deep(.page-alt .page-contact) {
  margin-top: var(--space-6);
}
</style>
