import {
	defineAsyncComponent, h, nextTick, onMounted, onUnmounted, Suspense, useSSRContext, watch
} from "vue";
import {
	RouterView, useRoute, useRouter
} from "vue-router";
import { ViteSSG } from "vite-ssg";
import { useTheme } from "vuetify";
import { VApp } from "vuetify/components";
import AppFrame from "@/components/App.vue";
import AniImage from "@/components/AniImage.vue";
import ImageZoomer from "@/components/ImageZoomer.vue";
import RouteSeoHead from "@/components/RouteSeoHead.vue";
import EddieComment from "@/components/EddieComment.vue";
import { catalogSsrModules, createI18n } from "@/utils/i18n.mjs";
import { resolveLocaleFromPath, resolveRouteTranslationNamespace } from "@/route-meta.js";
import {
	installRouteLocale, resolveLocaleEntry, routes, scrollBehavior
} from "@/router.js";
import { createEddieVuetify } from "@/utils/vuetify";
import "@/eddie.css";
import { installMatomoTracking } from "@/utils/matomo.mjs";

function rewriteLegacyShortcuts() {
	const loc = globalThis.location;

	if ( !loc ) {
		return;
	}

	const toTopicPath = ( code ) => {
		const basePath = loc.pathname.endsWith( "/" ) ? loc.pathname.slice( 0, -1 ) : loc.pathname;
		return `${basePath}/${code}`.replace( /\/{2,}/g, "/" );
	};

	const shortQuery = loc.search.match( /^\?([A-Z0-9]{2})$/ )?.[ 1 ];

	if ( shortQuery ) {
		loc.replace( toTopicPath( shortQuery ) );
		return;
	}

	const shortHash = loc.hash.match( /^#\/?([A-Z0-9]{2})$/ )?.[ 1 ];

	if ( shortHash ) {
		loc.replace( toTopicPath( shortHash ) );
	}
}

function listenForMediaChange( query, callback ) {
	if ( query?.addEventListener ) {
		query.addEventListener( "change", callback );
		return () => query.removeEventListener( "change", callback );
	}

	query?.addListener( callback );
	return () => query?.removeListener( callback );
}

// Match the SSR theme during hydration, then apply the system and print preferences.
function setupThemeSync( theme ) {
	const darkMode = window.matchMedia?.( "(prefers-color-scheme: dark)" );
	const printMode = window.matchMedia?.( "print" );
	let isPrinting = Boolean( printMode?.matches );

	function apply() {
		const next = !isPrinting && darkMode?.matches ? "eddieDark" : "eddieLight";

		if ( theme.global.name.value !== next ) {
			theme.change( next );
		}
	}

	function setPrinting( value ) {
		isPrinting = value;
		apply();
	}

	const onBeforePrint = () => setPrinting( true );
	const onAfterPrint = () => setPrinting( false );
	const stopDarkMode = listenForMediaChange( darkMode, apply );
	const stopPrintMode = listenForMediaChange( printMode, ( event ) => setPrinting( event.matches ) );

	apply();
	window.addEventListener( "beforeprint", onBeforePrint );
	window.addEventListener( "afterprint", onAfterPrint );

	return () => {
		stopDarkMode();
		stopPrintMode();
		window.removeEventListener( "beforeprint", onBeforePrint );
		window.removeEventListener( "afterprint", onAfterPrint );
	};
}

function scrollPageToTop() {
	if ( typeof window === "undefined" || typeof document === "undefined" ) {
		return;
	}

	window.scrollTo( 0, 0 );
	document.documentElement.scrollTop = 0;
	document.body.scrollTop = 0;

	const scrollingElement = document.scrollingElement;

	if ( scrollingElement ) {
		scrollingElement.scrollTop = 0;
	}

	const mainScroller = document.querySelector( ".v-main__scroller" );

	if ( mainScroller instanceof HTMLElement ) {
		mainScroller.scrollTop = 0;
	}
}

function installScrollReset( router ) {
	if ( typeof window === "undefined" ) {
		return;
	}

	if ( "scrollRestoration" in window.history ) {
		window.history.scrollRestoration = "manual";
	}

	router.afterEach( (
		to, from, failure
	) => {
		if ( failure || to.hash || to.path === from.path ) {
			return;
		}

		void nextTick( () => {
			window.requestAnimationFrame( () => {
				scrollPageToTop();
			} );
		} );
	} );
}

const Root = {
	name: "Root",
	setup() {
		if ( import.meta.env.SSR ) {
			const route = useRoute();
			const context = useSSRContext();
			const modules = context.modules ??= new Set();

			for ( const id of catalogSsrModules( resolveLocaleFromPath( route.path ), resolveRouteTranslationNamespace( route ) ) ) {
				modules.add( id );
			}
		} else {
			const router = useRouter();
			const theme = useTheme();
			let stopThemeSync;

			onMounted( () => {
				stopThemeSync = setupThemeSync( theme );

				// The static root is English. Resolve browser preferences after that DOM is hydrated.
				watch(
					router.currentRoute, ( route ) => {
						if ( route.path === "/" ) {
							void router.replace( resolveLocaleEntry( route ) );
						}
					}, { immediate: true, flush: "post" }
				);
			} );
			onUnmounted( () => stopThemeSync?.() );
		}

		return () => h(
			VApp,
			null,
			{
				default: () => [
					h( RouteSeoHead ),
					h(
						Suspense,
						null,
						{
							default:  () => h( RouterView ),
							fallback: () => h(
								"div",
								{ class: "pa-6 text-body-1 text-medium-emphasis" },
								"Loading..."
							)
						}
					)
				]
			}
		);
	}
};

const pbUrl = "https://pb.soek.de";
const routerBase = import.meta.env.BASE_URL || "/";

export const createApp = ViteSSG(
	Root,
	{
		base: routerBase,
		routes,
		scrollBehavior
	},
	( {
		app, router, isClient
	} ) => {
		const i18n = createI18n( isClient ? document.documentElement.lang : undefined );
		installRouteLocale( router, i18n );

		app.use( createEddieVuetify() );
		app.use( i18n );

		// Global layout component so views don't need to import it explicitly.
		app.component( "AppFrame", AppFrame );
		// eslint-disable-next-line vue/multi-word-component-names
		app.component( "Katex", defineAsyncComponent( () => import( "@/components/Katex.vue" ) ) );
		app.component( "EddieComment", EddieComment );
		app.component( "AniImage", AniImage );
		app.component( "ImageZoomer", ImageZoomer );
		app.provide( "pbUrl", pbUrl );

		if ( isClient ) {
			rewriteLegacyShortcuts();
			installScrollReset( router );
			installMatomoTracking( router );
		}
	},
	{
		hydration: true,
		useHead:   true
	}
);
