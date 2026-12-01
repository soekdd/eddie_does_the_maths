import chapterTitles from "virtual:eddie-chapter-titles";

const error = true;
const warning = true;
const wip = true;
const FALLBACK_LOCALE = "en";
const SUPPORTED_LOCALES = [ "de", "en", "sv", "fi" ];
const DEFAULT_ROUTE_LOCALES = [ "de", "en" ];
export const LOCALE_ROUTE_PATTERN = SUPPORTED_LOCALES.join( "|" );
const fallbackDescription = {
	de: "Interaktive Mathematik mit Eddie: Rechenwege, Visualisierungen und Übungen zum Mitmachen.",
	en: "Interactive mathematics with Eddie: calculations, visualizations, and hands-on exercises.",
	sv: "Interaktiv matematik med Eddie: uträkningar, visualiseringar och övningar att prova själv.",
	fi: "Vuorovaikutteista matematiikkaa Eddien kanssa: laskelmia, visualisointeja ja harjoituksia."
};
const chapterDescription = {
	de: ( title ) => `Interaktive Mathe-Seite: ${title}. Rechenwege, Visualisierungen und Übungen zum Mitmachen.`,
	en: ( title ) => `Interactive math page: ${title}. Calculations, visualizations, and hands-on exercises.`,
	sv: ( title ) => `Interaktiv matematiksida: ${title}. Uträkningar, visualiseringar och övningar att prova själv.`,
	fi: ( title ) => `Vuorovaikutteinen matematiikkasivu: ${title}. Laskelmia, visualisointeja ja harjoituksia.`
};

function normalizeMetaLocale( value ) {
	return String( value ?? FALLBACK_LOCALE ).trim()
		.toLowerCase()
		.split( /[-_]/ )[ 0 ] || FALLBACK_LOCALE;
}

export function normalizeSupportedLocale( value, fallback = FALLBACK_LOCALE ) {
	const normalized = String( value ?? "" ).trim()
		.toLowerCase()
		.split( /[-_]/ )[ 0 ];
	return SUPPORTED_LOCALES.includes( normalized ) ? normalized : fallback;
}

export { SUPPORTED_LOCALES };

export function stripLocalePrefix( pathValue ) {
	const normalizedPath = String( pathValue || "/" ).trim() || "/";
	const match = normalizedPath.match( new RegExp( `^/(${LOCALE_ROUTE_PATTERN})(?=/|$)` ) );

	if ( !match ) {
		return normalizedPath;
	}

	const stripped = normalizedPath.slice( match[ 0 ].length );
	return stripped ? stripped.startsWith( "/" ) ? stripped : `/${stripped}` : "/";
}

export function localizePath( pathValue,
	localeValue ) {
	const locale = normalizeSupportedLocale( localeValue );
	const strippedPath = stripLocalePrefix( pathValue );

	if ( strippedPath === "/" ) {
		return `/${locale}`;
	}

	return `/${locale}${strippedPath}`;
}

export function resolveLocaleFromPath( pathValue ) {
	const normalizedPath = String( pathValue || "/" ).trim() || "/";
	const match = normalizedPath.match( new RegExp( `^/(${LOCALE_ROUTE_PATTERN})(?=/|$)` ) );
	return normalizeSupportedLocale( match?.[ 1 ] || FALLBACK_LOCALE );
}

function normalizeConcretePath( pathValue ) {
	const normalizedPath = String( pathValue || "/" ).trim() || "/";
	return normalizedPath === "/" ? "/" : normalizedPath.endsWith( "/" ) ? normalizedPath.slice( 0, -1 ) : normalizedPath;
}

function resolveBaseRouteName( value ) {
	const normalized = String( value ?? "" ).trim();
	return normalized ? normalized.split( "__" )[ 0 ] || "" : "";
}

function resolveRouteMetaObject( routeOrMeta ) {
	if ( !routeOrMeta || typeof routeOrMeta !== "object" ) {
		return {};
	}

	return "meta" in routeOrMeta ? routeOrMeta.meta ?? {} : routeOrMeta;
}

export function resolveRouteTranslationNamespace( routeOrMeta,
	routeName = "" ) {
	const meta = resolveRouteMetaObject( routeOrMeta );
	const baseRouteName = resolveBaseRouteName( routeOrMeta && typeof routeOrMeta === "object" && "name" in routeOrMeta ?
		routeOrMeta.name :
		routeName );
	const book = Number( meta?.book );

	if ( !Number.isInteger( book ) || book < 1 || !baseRouteName ) {
		return "";
	}

	return `book${book}/${baseRouteName}`;
}

export function getRouteSupportedLocales( route ) {
	const routeLocales = Array.isArray( route?.meta?.languages ) ? route.meta.languages : DEFAULT_ROUTE_LOCALES;
	const normalizedLocales = routeLocales
		.map( normalizeSupportedLocale )
		.filter( (
			value, index, values
		) => value && values.indexOf( value ) === index );

	return normalizedLocales.length > 0 ? normalizedLocales : [ FALLBACK_LOCALE ];
}

export function findContentRouteForBasePath( pathValue ) {
	const normalizedPath = normalizeConcretePath( stripLocalePrefix( pathValue ) );
	const catchAllRoute = contentRoutes.find( ( route ) => route.path === "/:pathMatch(.*)*" ) ?? null;
	const matchedRoute = contentRoutes.find( ( route ) =>
		route.path !== "/:pathMatch(.*)*" && normalizeConcretePath( route.path ) === normalizedPath );

	return matchedRoute ?? catchAllRoute;
}

export function resolveRouteLocaleForPath( pathValue,
	requestedLocale ) {
	const matchedRoute = findContentRouteForBasePath( pathValue );
	const supportedRouteLocales = getRouteSupportedLocales( matchedRoute );
	const normalizedRequestedLocale = normalizeSupportedLocale( requestedLocale );

	return supportedRouteLocales.includes( normalizedRequestedLocale ) ?
		normalizedRequestedLocale :
		supportedRouteLocales.includes( FALLBACK_LOCALE ) ?
			FALLBACK_LOCALE :
			supportedRouteLocales[ 0 ];
}

export function normalizeSeoText( value ) {
	if ( typeof value !== "string" ) {
		return "";
	}

	return value
		.replace( /&shy;/gi, "" )
		.replace( /\u00ad/g, "" )
		.trim();
}

export function resolveLocalizedMetaText( value,
	locale = FALLBACK_LOCALE ) {
	if ( typeof value === "string" ) {
		return value;
	}

	if ( !value || typeof value !== "object" ) {
		return "";
	}

	const nextLocale = normalizeMetaLocale( locale );
	const localized = value[ nextLocale ];

	if ( typeof localized === "string" && localized.trim() ) {
		return localized;
	}

	const fallback = value[ FALLBACK_LOCALE ];

	if ( typeof fallback === "string" && fallback.trim() ) {
		return fallback;
	}

	return "";
}

export function resolveRouteMetaTitle(
	routeOrMeta,
	locale = FALLBACK_LOCALE,
	routeName = ""
) {
	const namespace = resolveRouteTranslationNamespace( routeOrMeta, routeName );

	if ( namespace ) {
		const titles = chapterTitles[ namespace ];
		const nextLocale = normalizeSupportedLocale( locale );
		const localizedTitle = titles && Object.hasOwn( titles, nextLocale ) ? titles[ nextLocale ] : titles?.[ FALLBACK_LOCALE ];

		if ( typeof localizedTitle === "string" && localizedTitle.trim() ) {
			return localizedTitle;
		}
	}

	const meta = resolveRouteMetaObject( routeOrMeta );
	return resolveLocalizedMetaText( meta?.title, locale );
}

export function resolveRouteMetaDescription(
	routeOrMeta,
	locale = FALLBACK_LOCALE,
	routeName = ""
) {
	const meta = resolveRouteMetaObject( routeOrMeta );
	const nextLocale = normalizeSupportedLocale( locale );
	const fromMeta = normalizeSeoText( resolveLocalizedMetaText( meta?.description, nextLocale ) );

	if ( fromMeta ) {
		return fromMeta;
	}

	const title = normalizeSeoText( resolveRouteMetaTitle(
		routeOrMeta, nextLocale, routeName
	) );

	return title ? chapterDescription[ nextLocale ]( title ) : fallbackDescription[ nextLocale ];
}

export const contentRoutes = [
	{
		path: "/",
		name: "ER",
		meta: { languages: SUPPORTED_LOCALES }
	},
	{
		path: "/ST",
		name: "ST",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      10
		}
	},
	{
		path: "/DG",
		name: "DG",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      20
		}
	},
	{
		path: "/MO",
		name: "MO",
		meta: {
			difficulty: 3,
			book:       1,
			index:      false
		}
	},
	{
		path: "/O1",
		name: "O1",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      30
		}
	},
	{
		path: "/O2",
		name: "O2",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      40
		}
	},
	{
		path: "/O3",
		name: "O3",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      50
		}
	},
	{
		path: "/O4",
		name: "O4",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      60
		}
	},
	{
		path: "/O5",
		name: "O5",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      70
		}
	},
	{
		path: "/O6",
		name: "O6",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      80
		}
	},
	{
		path: "/FI",
		name: "FI",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      90
		}
	},
	{
		path: "/PG",
		name: "PG",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      100
		}
	},
	{
		path: "/NV",
		name: "NV",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      120
		}
	},
	{
		path: "/SE",
		name: "SE",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      125
		}
	},
	{
		path: "/FS",
		name: "FS",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      130
		}
	},
	{
		path: "/RD",
		name: "RD",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      140
		}
	},
	{
		path: "/UD",
		name: "UD",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      150
		}
	},
	{
		path: "/BA",
		name: "BA",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      160
		}
	},
	{
		path: "/SD",
		name: "SD",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      170
		}
	},
	{
		path: "/BS",
		name: "BS",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      180
		}
	},
	{
		path: "/GZ",
		name: "GZ",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      185
		}
	},
	{
		path: "/AL",
		name: "AL",
		meta: {
			difficulty: 2,
			languages:  [ "de", "en", "sv" ],
			index:      true,
			book:       1,
			order:      190
		}
	},
	{
		path: "/WO",
		name: "WO",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      200
		}
	},
	{
		path: "/BD",
		name: "BD",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      205
		}
	},
	{
		path: "/FX",
		name: "FX",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      210
		}
	},
	{
		path: "/HA",
		name: "HA",
		meta: {
			difficulty: 1,
			languages:  [ "de", "en", "sv" ],
			index:      true,
			book:       1,
			order:      215
		}
	},
	{
		path: "/VA",
		name: "VA",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      220
		}
	},
	{
		path: "/BZ",
		name: "BZ",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      230
		}
	},
	{
		path: "/IP",
		name: "IP",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      235
		}
	},
	{
		path: "/GD",
		name: "GD",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      240
		}
	},
	{
		path: "/QH",
		name: "QH",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      250
		}
	},{
		path: "/QC",
		name: "QC",
		meta: {
			difficulty: 2,
			index:      true,
			book:       1,
			order:      251
		}
	},
	{
		path: "/RC",
		name: "RC",
		meta: {
			difficulty: 1,
			index:      true,
			book:       1,
			order:      255
		}
	},
	{
		path: "/LT",
		name: "LT",
		meta: {
			difficulty: 3,
			index:      true,
			book:       1,
			order:      260
		}
	},
	{
		path: "/MH",
		name: "MH",
		meta: {
			difficulty: 2,
			index:      true,
			book:       2,
			order:      10,
			wip
		}
	},
	{
		path: "/ZR",
		name: "ZR",
		meta: {
			difficulty: 2,
			index:      true,
			book:       2,
			order:      10,
			wip
		}
	},
	{
		path: "/AW",
		name: "AW",
		meta: {
			difficulty: 2,
			index:      true,
			book:       2,
			order:      20,
			wip
		}
	},{
		path: "/KK",
		name: "KK",
		meta: {
			difficulty: 2,
			index:      true,
			book:       2,
			order:      20,
			wip
		}
	},
	{
		path: "/O7",
		name: "O7",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/O8",
		name: "O8",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/O9",
		name: "O9",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/OA",
		name: "OA",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/OB",
		name: "OB",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/OC",
		name: "OC",
		meta: {
			wip,
			difficulty: 3,
			index:      true,
			book:       2,
			order:      30
		}
	},
	{
		path: "/DD",
		name: "DD",
		meta: {
			difficulty: 2,
			index:      true,
			book:       2,
			order:      20,
			wip
		}
	},
	{
		path: "/:pathMatch(.*)*",
		name: "CatchAll",
		meta: {
			title: {
				de: "Thema in Arbeit",
				en: "Topic in Progress"
			}
		}
	}
];
