<template>
  <section class="SignInView mx-auto grid max-w-md justify-items-center gap-5 py-16 text-center">
    <span class="SignInView__Dot size-12 bg-accent"></span>
    <h1 class="text-3xl font-extrabold">{{ t("header.brand") }}</h1>
    <p class="text-muted">{{ texts.intro }}</p>
    <p
      v-if="message"
      class="rounded-card bg-warn-soft px-4 py-3 text-warn"
      role="alert">{{ message }}</p>
    <form
      class="grid w-full gap-4 text-left"
      @submit.prevent="submit">
      <label class="grid gap-1.5 font-semibold">
        {{ t("signIn.email") }}
        <input
          v-model.trim="email"
          type="email"
          required
          autocomplete="username"
          class="w-full rounded-card border-[1.5px] border-line bg-surface px-4 py-3 text-base font-normal">
      </label>
      <label class="grid gap-1.5 font-semibold">
        {{ mode === "signIn" ? t("signIn.password") : t("signIn.newPassword") }}
        <input
          v-model="password"
          :type="isPasswordShown ? 'text' : 'password'"
          required
          :minlength="mode === 'signIn' ? undefined : MIN_PASSWORD_LENGTH"
          :autocomplete="mode === 'signIn' ? 'current-password' : 'new-password'"
          class="w-full rounded-card border-[1.5px] border-line bg-surface px-4 py-3 text-base font-normal">
      </label>
      <label class="flex items-center gap-2.5">
        <input
          v-model="isPasswordShown"
          type="checkbox"
          class="size-5 accent-accent">
        {{ t("signIn.showPassword") }}
      </label>
      <button
        type="submit"
        class="Btn justify-center px-8 py-3.5 text-lg"
        :disabled="isSigningIn">{{ texts.submit }}</button>
    </form>
    <p
      v-if="mode === 'signIn'"
      class="text-sm text-muted">{{ t("signIn.forgotten") }}</p>
    <button
      v-if="mode !== 'choose'"
      type="button"
      class="min-h-11 font-semibold underline underline-offset-4"
      @click="switchMode">{{ mode === "signIn" ? t("signIn.toCreate") : t("signIn.toSignIn") }}</button>
    <p
      v-if="mode !== 'choose'"
      class="text-muted">{{ t("signIn.or") }}</p>
    <a
      v-if="mode !== 'choose'"
      class="Btn Btn--ghost w-full justify-center bg-surface px-6 py-3.5 text-lg"
      :href="SIGN_IN_URL">
      <svg
        width="22"
        height="22"
        viewBox="0 0 48 48"
        aria-hidden="true">
        <path
          v-for="part in GOOGLE_LOGO"
          :key="part.colour"
          :fill="part.colour"
          :d="part.path" />
      </svg>
      {{ t("signIn.google") }}
    </a>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { choosePassword, createAccount, readLinkToken, readSignInOutcome, SIGN_IN_URL, signInWithPassword } from "@/core/account";
import { NoAnswerError } from "@/core/server";

const MIN_PASSWORD_LENGTH = 8;

// Google asks for its logo in its own colours, whatever the theme
const GOOGLE_LOGO = [
  { colour: "#EA4335", path: "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" },
  { colour: "#4285F4", path: "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" },
  { colour: "#FBBC05", path: "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" },
  { colour: "#34A853", path: "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" },
];

/** "choose": the person came with a personal link. */
type Mode = "signIn" | "create" | "choose";

const { t } = useI18n();
const outcome = readSignInOutcome();
const message = ref(outcome && t(`signIn.outcome.${outcome}`));
const linkToken = readLinkToken();
const mode = ref<Mode>(linkToken ? "choose" : "signIn");
const texts = computed(() => ({
  signIn: { intro: t("signIn.intro"), submit: t("signIn.submit") },
  create: { intro: t("signIn.create.intro"), submit: t("signIn.create.submit") },
  choose: { intro: t("signIn.choose.intro"), submit: t("signIn.choose.submit") },
})[mode.value]);
const email = ref("");
const password = ref("");
const isPasswordShown = ref(false);
const isSigningIn = ref(false);

// Said once: reloading the page should not say it again
if (outcome) history.replaceState(null, "", location.pathname);

function switchMode(): void {
  mode.value = mode.value === "signIn" ? "create" : "signIn";
  message.value = null;
  password.value = "";
}

async function submit(): Promise<void> {
  isSigningIn.value = true;
  try {
    if (linkToken) await choosePassword(linkToken, email.value, password.value);
    else if (mode.value === "create") await createAccount(email.value, password.value);
    else await signInWithPassword(email.value, password.value);
  } catch (error) {
    console.error("[SignInView] sign-in refused", error);
    message.value = error instanceof Error && !(error instanceof NoAnswerError) ? error.message : t("signIn.outcome.echec");
    isSigningIn.value = false;
  }
}
</script>

<style scoped>
.SignInView__Dot {
  border-radius: 50% 50% 50% 8px;
  transform: rotate(-20deg);
}
</style>
