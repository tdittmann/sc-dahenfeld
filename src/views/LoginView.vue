<script setup lang="ts">
import { IonContent, IonHeader, IonPage, IonToolbar, useIonRouter } from '@ionic/vue';
import { nextTick, ref } from 'vue';
import { ApiError } from '@/api/http';
import AppIcon from '@/components/AppIcon.vue';
import { de } from '@/i18n/de';
import { useAuthStore } from '@/stores/auth';
import { useDeviceStore } from '@/stores/device';
import { loginErrorText } from '@/utils/loginError';
import { showToast } from '@/utils/toast';

/**
 * Admin-Anmeldung (spec §4.13.8.5): step 1 user name + password, step 2 (accounts with two-factor
 * login) the TOTP code. Password and code are kept only while the form is open.
 */
const auth = useAuthStore();
const deviceStore = useDeviceStore();
const router = useIonRouter();

const step = ref<'password' | 'code'>('password');
const username = ref('');
const password = ref('');
const code = ref('');
const error = ref('');
const busy = ref(false);
let challenge = '';

const passwordInput = ref<HTMLInputElement | null>(null);
const codeInput = ref<HTMLInputElement | null>(null);

async function installId(): Promise<string | null> {
  if (!deviceStore.device) await deviceStore.register();
  return deviceStore.device?.id ?? null;
}

async function done(): Promise<void> {
  password.value = '';
  code.value = '';
  challenge = '';
  await showToast(de.login.welcome);
  router.navigate({ name: 'admin-birthdays' }, 'root', 'replace');
}

async function submitPassword(): Promise<void> {
  if (busy.value) return;
  error.value = '';
  if (!username.value.trim() || !password.value) {
    error.value = de.login.errors.required;
    return;
  }
  busy.value = true;
  try {
    const id = await installId();
    if (!id) {
      error.value = de.login.errors.device;
      return;
    }
    const next = await auth.login(username.value.trim(), password.value, id);
    if (next) {
      challenge = next;
      password.value = '';
      step.value = 'code';
      await nextTick();
      codeInput.value?.focus();
    } else {
      await done();
    }
  } catch (e) {
    error.value = loginErrorText(e);
    await nextTick();
    passwordInput.value?.focus();
  } finally {
    busy.value = false;
  }
}

async function submitCode(): Promise<void> {
  if (busy.value) return;
  error.value = '';
  const value = code.value.replace(/\s+/g, '');
  if (!value) {
    error.value = de.login.errors.codeRequired;
    return;
  }
  busy.value = true;
  try {
    await auth.confirmCode(challenge, value);
    await done();
  } catch (e) {
    error.value = loginErrorText(e);
    code.value = '';
    // An expired or discarded challenge needs the password again.
    if (e instanceof ApiError && (e.code === 'mfa_expired' || e.isRateLimited)) backToPassword(error.value);
  } finally {
    busy.value = false;
  }
}

function backToPassword(message = ''): void {
  step.value = 'password';
  challenge = '';
  code.value = '';
  error.value = message;
}

function close(): void {
  password.value = '';
  if (router.canGoBack()) router.back();
  else router.navigate({ name: 'profile' }, 'back', 'replace');
}
</script>

<template>
  <IonPage>
    <IonHeader>
      <IonToolbar class="app-toolbar">
        <div class="app-bar__inner">
          <button v-if="step === 'password'" class="icon-btn" type="button" :aria-label="de.login.close" @click="close">
            <AppIcon name="close" />
          </button>
          <button v-else class="icon-btn" type="button" :aria-label="de.login.back" @click="backToPassword()">
            <AppIcon name="back" />
          </button>
          <h1 class="app-bar__title">{{ de.login.title }}</h1>
        </div>
      </IonToolbar>
    </IonHeader>
    <IonContent>
      <template v-if="step === 'password'">
        <div class="page-title">
          <h2>{{ de.login.heading }}</h2>
          <p>{{ de.login.intro }}</p>
        </div>
        <form class="stack" novalidate @submit.prevent="submitPassword">
          <label class="field">
            <span class="field__label">{{ de.login.username }}</span>
            <input
              v-model="username"
              name="username"
              type="text"
              autocomplete="username"
              autocapitalize="none"
              autocorrect="off"
              spellcheck="false"
              enterkeyhint="next"
            />
          </label>
          <label :class="['field', { 'field--error': error }]">
            <span class="field__label">{{ de.login.password }}</span>
            <input
              ref="passwordInput"
              v-model="password"
              name="password"
              type="password"
              autocomplete="current-password"
              enterkeyhint="go"
              :aria-invalid="error ? 'true' : undefined"
              :aria-describedby="error ? 'login-err' : undefined"
            />
            <span v-if="error" id="login-err" class="field__error" role="alert"
              ><AppIcon name="info" size="sm" />{{ error }}</span
            >
          </label>
          <div class="pad">
            <button class="btn btn--block btn--lg" type="submit" :disabled="busy" :aria-busy="busy">
              {{ busy ? de.login.busy : de.login.submit }}
            </button>
          </div>
        </form>
        <p class="data-note">{{ de.login.note }}</p>
      </template>

      <template v-else>
        <div class="page-title">
          <h2>{{ de.login.codeHeading }}</h2>
          <p>{{ de.login.codeIntro }}</p>
        </div>
        <form class="stack" novalidate @submit.prevent="submitCode">
          <label :class="['field', { 'field--error': error }]">
            <span class="field__label">{{ de.login.code }}</span>
            <input
              ref="codeInput"
              v-model="code"
              class="code"
              name="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="10"
              enterkeyhint="done"
              :aria-invalid="error ? 'true' : undefined"
              :aria-describedby="error ? 'code-err code-hint' : 'code-hint'"
            />
            <span v-if="error" id="code-err" class="field__error" role="alert"
              ><AppIcon name="info" size="sm" />{{ error }}</span
            >
          </label>
          <p id="code-hint" class="set-hint">{{ de.login.codeHint }}</p>
          <div class="pad">
            <button class="btn btn--block btn--lg" type="submit" :disabled="busy" :aria-busy="busy">
              {{ busy ? de.login.busy : de.login.confirm }}
            </button>
          </div>
        </form>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.app-bar__inner {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--app-bar-h);
}
.app-bar__title {
  flex: 1;
}
.page-title h2 {
  font-size: 2rem;
  text-transform: uppercase;
}
</style>
