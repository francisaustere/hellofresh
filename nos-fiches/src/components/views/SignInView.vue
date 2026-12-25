<template>
  <section class="SignInView mx-auto grid max-w-md justify-items-center gap-5 py-16 text-center">
    <span class="SignInView__Dot size-12 bg-accent"></span>
    <h1 class="text-3xl font-extrabold">{{ t("header.brand") }}</h1>
    <p class="text-muted">{{ linkToken ? t("signIn.linkIntro") : t("signIn.intro") }}</p>
    <p
      v-if="message"
      class="rounded-card bg-warn-soft px-4 py-3 text-warn"
      role="alert">{{ message }}</p>
    <button
      v-if="linkToken"
      type="button"
      class="Btn px-8 py-3.5 text-lg"
      :disabled="isSigningIn"
      @click="openWithLink(linkToken)">{{ t("signIn.link") }}</button>
    <a
      v-else
      class="Btn Btn--ghost bg-surface px-6 py-3.5 text-lg"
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
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { readLinkToken, readSignInOutcome, SIGN_IN_URL, signInWithLink } from "@/core/account";

// Google asks for its logo in its own colours, whatever the theme
const GOOGLE_LOGO = [
  { colour: "#EA4335", path: "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" },
  { colour: "#4285F4", path: "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" },
  { colour: "#FBBC05", path: "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" },
  { colour: "#34A853", path: "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" },
];

const { t } = useI18n();
const outcome = readSignInOutcome();
const message = ref(outcome && t(`signIn.outcome.${outcome}`));
const linkToken = ref(readLinkToken());
const isSigningIn = ref(false);

// Said once: reloading the page should not say it again
if (outcome) history.replaceState(null, "", location.pathname);

async function openWithLink(token: string): Promise<void> {
  isSigningIn.value = true;
  try {
    await signInWithLink(token);
  } catch (error) {
    console.error("[SignInView] link refused", error);
    message.value = t("signIn.linkFailed");
    linkToken.value = null;
    history.replaceState(null, "", location.pathname);
  } finally {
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
