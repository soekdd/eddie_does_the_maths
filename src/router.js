import { createRouter, createWebHistory } from "vue-router";
import { createI18n, loadCatalogs } from "@/utils/i18n.mjs";
import {
	LOCALE_ROUTE_PATTERN, SUPPORTED_LOCALES, contentRoutes, findContentRouteForBasePath, getRouteSupportedLocales,
	localizePath, normalizeSupportedLocale, resolveLocaleFromPath, resolveRouteLocaleForPath, resolveRouteTranslationNamespace
} from "@/route-meta.js";

const chapterViews = import.meta.glob( "./book*/*/??.vue" );
const loadWelcome = () => import( "@/components/Welcome.vue" );
const loadCatchAll = () => import( "@/components/CatchAll.vue" );

function resolveRouteView( route ) {
	if ( route.name === "ER" ) {
		return loadWelcome;
	}

	const namespace = resolveRouteTranslationNamespace( route );
	const loadChapter = chapterViews[ `./${namespace}/${route.name}.vue` ];

	if ( loadChapter ) {
		return loadChapter;
	}

	if ( route.meta.wip || route.name === "CatchAll" ) {
		return loadCatchAll;
	}

	throw new Error( `Missing chapter component for ${route.name}` );
}

export function installRouteLocale( router, i18n ) {
	router.beforeResolve( ( to ) => loadCatalogs( resolveLocaleFromPath( to.path ), resolveRouteTranslationNamespace( to ) ) );
	router.afterEach( (
		to, _from, failure
	) => {
		if ( !failure ) {
			i18n.setLocale( resolveLocaleFromPath( to.path ) );
		}
	} );
}

function withTrailingSlash( pathValue ) {
	const normalizedPath = String( pathValue || "/" ).trim() || "/";

	if ( normalizedPath.includes( ":" ) ) {
		return normalizedPath;
	}

	return normalizedPath === "/" || normalizedPath.endsWith( "/" ) ? normalizedPath : `${normalizedPath}/`;
}

function buildLocalizedRedirect( to,
	nextLocale ) {
	const nextQuery = { ...to.query };
	delete nextQuery.lang;

	return {
		path:    withTrailingSlash( localizePath( to.path, nextLocale ) ),
		hash:    to.hash,
		params:  to.params,
		query:   nextQuery,
		replace: true
	};
}

function localizedRouteName( name,
	locale ) {
	const normalizedName = String( name ?? "" ).trim();
	return normalizedName ? `${normalizedName}__${locale}` : undefined;
}

function detectBrowserLocale() {
	if ( typeof navigator === "undefined" ) {
		return FALLBACK_LOCALE;
	}

	const browserLocales = Array.isArray( navigator.languages ) ?
		navigator.languages :
		[ navigator.language ];

	for ( const browserLocale of browserLocales ) {
		const normalized = normalizeSupportedLocale( browserLocale );

		if ( SUPPORTED_LOCALES.includes( normalized ) ) {
			return normalized;
		}
	}

	return FALLBACK_LOCALE;
}

export const scrollBehavior = (
	to, _from, savedPosition
) => {
	if ( savedPosition ) {
		return savedPosition;
	}

	if ( to.hash ) {
		const hashOffset = globalThis.matchMedia?.( "(max-width: 860px)" )?.matches ? 132 : 96;

		return {
			el:       to.hash,
			top:      hashOffset,
			behavior: "smooth"
		};
	}

	return {
		top:      0,
		left:     0,
		behavior: "auto"
	};
};

const localizedRoutes = SUPPORTED_LOCALES.flatMap( ( locale ) =>
	contentRoutes
		.filter( ( route ) => getRouteSupportedLocales( route ).includes( locale ) )
		.map( ( route ) => ( {
			...route,
			component: resolveRouteView( route ),
			path:      withTrailingSlash( localizePath( route.path, locale ) ),
			name:      localizedRouteName( route.name, locale )
		} ) ) );

export const routes = [
	{
		path:     "/",
		name:     "LocaleRoot",
		redirect: ( to ) => {
			const queryLocale = typeof to.query.lang === "string" ? to.query.lang : "";
			const nextLocale = resolveRouteLocaleForPath( "/", queryLocale || detectBrowserLocale() );
			const nextQuery = { ...to.query };
			delete nextQuery.lang;

			return {
				path:    withTrailingSlash( localizePath( "/", nextLocale ) ),
				query:   nextQuery,
				hash:    to.hash,
				replace: true
			};
		}
	},
	...localizedRoutes,
	{
		path:        `/:locale(${LOCALE_ROUTE_PATTERN})/:pathMatch(.*)*`,
		name:        "LocalizedCatchAll",
		component:   loadCatchAll,
		beforeEnter: ( to ) => {
			const matchedRoute = findContentRouteForBasePath( to.path );

			if ( !matchedRoute || matchedRoute.path === "/:pathMatch(.*)*" ) {
				return true;
			}

			const requestedLocale = typeof to.params.locale === "string" ? to.params.locale : resolveLocaleFromPath( to.path );
			const nextLocale = resolveRouteLocaleForPath( to.path, requestedLocale );

			if ( requestedLocale !== nextLocale ) {
				return buildLocalizedRedirect( to, nextLocale );
			}

			return true;
		},
		meta: {
			languages: SUPPORTED_LOCALES,
			title:     {
				de: "Thema in Arbeit",
				en: "Topic in Progress"
			}
		}
	}
];

export function createClientRouter( i18n = createI18n() ) {
	const router = createRouter( {
		history: createWebHistory( import.meta.env.BASE_URL ),
		scrollBehavior,
		routes
	} );

	router.beforeEach( ( to ) => {
		const rawPath = typeof to.path === "string" && to.path.trim() ? to.path : "/";
		const pathLocaleMatch = rawPath.match( new RegExp( `^/(${LOCALE_ROUTE_PATTERN})(?=/|$)` ) );
		const queryLocale = typeof to.query.lang === "string" ? to.query.lang : "";
		const requestedLocale = pathLocaleMatch?.[ 1 ] || queryLocale || detectBrowserLocale();
		const nextLocale = resolveRouteLocaleForPath( rawPath, requestedLocale );

		if ( pathLocaleMatch ) {
			if ( pathLocaleMatch[ 1 ] !== nextLocale ) {
				return buildLocalizedRedirect( to, nextLocale );
			}

			if ( queryLocale ) {
				const nextQuery = { ...to.query };
				delete nextQuery.lang;

				return {
					path:    withTrailingSlash( rawPath ),
					hash:    to.hash,
					params:  to.params,
					query:   nextQuery,
					replace: true
				};
			}

			return true;
		}

		return {
			path:   withTrailingSlash( localizePath( rawPath, nextLocale ) ),
			hash:   to.hash,
			params: to.params,
			query:  Object.fromEntries( Object.entries( to.query )
				.filter( ( [ key ] ) => key !== "lang" ) ),
			replace: true
		};
	} );

	installRouteLocale( router, i18n );
	return router;
}

// Backward-compatible export for pure SPA entry points.
export const router = typeof window !== "undefined" ? /* @__PURE__ */ createClientRouter() : undefined;
