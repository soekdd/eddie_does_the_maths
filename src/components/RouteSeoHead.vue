<!-- i18n-ally-scope: useI18n("components.lang") -->
<template>
<span class="sr-only" />
</template>

<script setup>
import { useHead } from "@unhead/vue";
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "@/utils/i18n.mjs";
import {
	normalizeSeoText, resolveLocaleFromPath, resolveRouteMetaDescription, resolveRouteMetaTitle
} from "@/router.js";

const route = useRoute();
const { locale, t } = useI18n( "components.lang" );
const siteName = computed( () => t( "routeSeoHead.siteName" ) );

const pageTitle = computed( () => {
	const titleFromRoute = normalizeSeoText( resolveRouteMetaTitle( route, locale.value ) );
	return titleFromRoute ? `${siteName.value}: ${titleFromRoute}` : siteName.value;
} );

const pageDescription = computed( () => normalizeSeoText( resolveRouteMetaDescription( route, locale.value ) ) );

useHead( () => ( {
	htmlAttrs: { lang: resolveLocaleFromPath( route.path ) === "se" ? "sv" : resolveLocaleFromPath( route.path ) },
	title: pageTitle.value,
	meta:  [
		{
			name:    "description",
			content: pageDescription.value
		}
	]
} ) );
</script>

<style scoped>
.sr-only {
  display: none;
}
</style>
