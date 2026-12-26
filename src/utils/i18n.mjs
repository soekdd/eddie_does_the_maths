import {
	inject, readonly, ref
} from "vue";

const I18N_KEY = Symbol( "eddie-i18n" );
const STORAGE_KEY = "eddie.locale";
const FALLBACK_LOCALE = "en";
const SUPPORTED_LOCALES = [ "de", "en", "sv", "fi" ];

const catalogLoaders = import.meta.glob( [
	"../book*/*/*.{yaml,yml}",
	"../components/lang/*.{yaml,yml}",
	"../components/glossary/*.{yaml,yml}"
], { query: "?eddie-catalog" } );
const catalog = new Map();
let renderRichMessage;

function catalogFile( namespace, locale ) {
	const stem = `../${namespace}/${locale}`;
	return catalogLoaders[ `${stem}.yml` ] ? `${stem}.yml` : `${stem}.yaml`;
}

async function loadCatalog( file ) {
	if ( catalog.has( file ) ) {
		return;
	}

	const messages = await catalogLoaders[ file ]();

	if ( messages.hasKatex && !renderRichMessage ) {
		( { renderRichMessage } = await import( "./i18n-katex.mjs" ) );
	}

	catalog.set( file, messages );
}

function routeCatalogFiles( locale, chapter ) {
	const normalized = normalizeLocale( locale );
	const namespaces = chapter ? [ "components/lang", normalizeNamespace( chapter ) ] : [ "components/lang" ];
	const locales = normalized === FALLBACK_LOCALE ? [ normalized ] : [ normalized, FALLBACK_LOCALE ];
	const files = namespaces.flatMap( ( namespace ) => locales.map( ( language ) => catalogFile( namespace, language ) ) );

	// tm() reads the entire glossary, so only load English if the localized file is missing.
	const glossary = catalogFile( "components/glossary", normalized );
	files.push( Object.hasOwn( catalogLoaders, glossary ) ? glossary : catalogFile( "components/glossary", FALLBACK_LOCALE ) );
	return files.filter( ( file ) => Object.hasOwn( catalogLoaders, file ) );
}

export async function loadCatalogs( locale, chapter = "" ) {
	await Promise.all( routeCatalogFiles( locale, chapter ).map( loadCatalog ) );
}

export function catalogSsrModules( locale, chapter ) {
	const files = routeCatalogFiles( locale, chapter );
	// Vue tracks SFCs automatically. Register the non-Vue modules for ViteSSG's preload links.
	const modules = files.map( ( file ) => `src/${file.slice( 3 )}?eddie-catalog` );

	if ( files.some( ( file ) => catalog.get( file )?.hasKatex ) ) {
		modules.push( "src/utils/i18n-katex.mjs", "src/utils/katex.css" );
	}

	return modules;
}

function normalizeLocale( value ) {
	const normalized = String( value ?? "" )
		.trim()
		.toLowerCase()
		.split( /[-_]/ )[ 0 ];

	return SUPPORTED_LOCALES.includes( normalized ) ? normalized : FALLBACK_LOCALE;
}

function normalizeNamespace( value ) {
	return String( value ?? "" )
		.trim()
		.replace( /\./g, "/" );
}

function resolveLocaleArgument( value, fallback = FALLBACK_LOCALE ) {
	if ( typeof value === "string" ) {
		return normalizeLocale( value );
	}

	if ( value && typeof value === "object" && "value" in value ) {
		return normalizeLocale( value.value );
	}

	return fallback;
}

function escapeRegExp( value ) {
	return String( value ?? "" ).replace( /[.*+?^${}()|[\]\\]/g, "\\$&" );
}

function parseWithNumberFormat( raw,
	{
		decimal,
		group
	} ) {
	let normalized = String( raw ?? "" ).trim()
		.replace( /[\s\u00A0\u202F']/g, "" );

	if ( !normalized ) {
		return null;
	}

	if ( group && group !== decimal ) {
		normalized = normalized.replace( new RegExp( escapeRegExp( group ), "g" ), "" );
	}

	if ( decimal && decimal !== "." ) {
		normalized = normalized.replace( new RegExp( escapeRegExp( decimal ), "g" ), "." );
	}

	if ( !/^[-+]?(\d+(\.\d+)?|\.\d+)$/.test( normalized ) ) {
		return null;
	}

	const parsed = Number( normalized );
	return Number.isFinite( parsed ) ? parsed : null;
}

function getNumberFormatsForLocale( targetLocale = FALLBACK_LOCALE ) {
	const parts = new Intl.NumberFormat( resolveLocaleArgument( targetLocale ) ).formatToParts( 12345.6 );
	const decimal = parts.find( ( part ) => part.type === "decimal" )?.value ?? ".";
	const group = parts.find( ( part ) => part.type === "group" )?.value ?? ",";
	const formats = [
		{
			decimal,
			group
		},
		{
			decimal: ",",
			group:   "."
		},
		{
			decimal: ".",
			group:   ","
		},
		{
			decimal: ",",
			group:   ""
		},
		{
			decimal: ".",
			group:   ""
		}
	];

	return formats.filter( (
		format,
		index,
		all
	) => all.findIndex( ( candidate ) => candidate.decimal === format.decimal && candidate.group === format.group ) === index );
}

function chooseClosestNumber( values,
	fallback ) {
	return values.slice()
		.sort( ( a, b ) => Math.abs( a - fallback ) - Math.abs( b - fallback ) )[ 0 ];
}

function parseLocalizedNumber( raw,
	{
		locale: targetLocale = FALLBACK_LOCALE,
		fallback = Number.NaN
	} = {} ) {
	if ( typeof raw === "number" ) {
		return Number.isFinite( raw ) ? raw : null;
	}

	const normalized = String( raw ?? "" ).trim();

	if ( !normalized ) {
		return null;
	}

	const candidates = [];

	for ( const format of getNumberFormatsForLocale( targetLocale ) ) {
		const parsed = parseWithNumberFormat( normalized,
			format );

		if ( parsed !== null && !candidates.some( ( value ) => value === parsed ) ) {
			candidates.push( parsed );
		}
	}

	if ( !candidates.length ) {
		return null;
	}

	return Number.isFinite( fallback ) ?
		chooseClosestNumber( candidates, fallback ) :
		candidates[ 0 ];
}

function setHtmlLanguage( value ) {
	if ( typeof document !== "undefined" ) {
		document.documentElement.lang = value;
	}
}

function getNestedValue( value, key ) {
	if ( !key ) {
		return value;
	}

	return String( key )
		.split( "." )
		.reduce( ( current, part ) => current?.[ part ], value );
}

function formatMessage( message, params = {} ) {
	if ( typeof message !== "string" ) {
		return message;
	}

	return message.replace( /\{(\w+)\}/g, ( _, name ) =>
		params[ name ] == null ? `{${name}}` : String( params[ name ] ) );
}

function resolveScopedCatalog( namespace,
	localeValue ) {
	const scope = normalizeNamespace( namespace );
	return {
		current:  catalog.get( catalogFile( scope, localeValue ) )?.default,
		fallback: catalog.get( catalogFile( scope, FALLBACK_LOCALE ) )?.default
	};
}

function resolveMessage(
	namespace,
	key,
	params,
	localeValue
) {
	const {
		current,
		fallback
	} = resolveScopedCatalog( namespace, localeValue );
	const localized = getNestedValue( current, key );

	if ( localized != null ) {
		return formatMessage( localized, params );
	}

	const fallbackMessage = getNestedValue( fallback, key );

	if ( fallbackMessage != null ) {
		return formatMessage( fallbackMessage, params );
	}

	return null;
}

export function readLocalePreference() {
	try {
		return globalThis.localStorage?.getItem( STORAGE_KEY );
	} catch {
		return null;
	}
}

export function createI18n( initialLocale = FALLBACK_LOCALE ) {
	const locale = ref( normalizeLocale( initialLocale ) );

	function setLocale( value, { persist = true } = {} ) {
		const nextLocale = normalizeLocale( value );
		locale.value = nextLocale;
		setHtmlLanguage( nextLocale );

		if ( persist && typeof window !== "undefined" ) {
			try {
				window.localStorage?.setItem( STORAGE_KEY, nextLocale );
			} catch {
				// The active locale is still available when storage is disabled.
			}
		}
	}

	function t(
		namespace, key, params = {}, localeValue = locale.value
	) {
		const message = resolveMessage(
			namespace, key, params, resolveLocaleArgument( localeValue, locale.value )
		);
		return message == null ? `${namespace}.${key}` : renderRichMessage?.( message ) ?? message;
	}

	function tm(
		namespace, key = "", localeValue = locale.value
	) {
		const { current, fallback } = resolveScopedCatalog( namespace, resolveLocaleArgument( localeValue, locale.value ) );
		return getNestedValue( current ?? fallback ?? {}, key );
	}

	const api = {
		availableLocales:     SUPPORTED_LOCALES,
		locale:               readonly( locale ),
		getLocale:            () => locale.value,
		parseLocalizedNumber: ( raw, { locale: targetLocale = locale.value, ...options } = {} ) =>
			parseLocalizedNumber( raw, { ...options, locale: resolveLocaleArgument( targetLocale, locale.value ) } ),
		setLocale,
		t,
		th: t,
		tm
	};

	return {
		...api,
		install( app ) {
			setHtmlLanguage( locale.value );
			app.provide( I18N_KEY, api );
			app.provide( "i18n", api );
			app.config.globalProperties.$i18n = api;
			app.config.globalProperties.$t = Object.assign( t.bind( null ), { html: t } );
			app.config.globalProperties.$th = t;
		}
	};
}

export function useI18n( namespace ) {
	const api = inject( I18N_KEY );
	const t = ( key, params = {} ) => api.t(
		namespace, key, params
	);
	t.html = t;

	return {
		locale:               api.locale,
		availableLocales:     api.availableLocales,
		parseLocalizedNumber: api.parseLocalizedNumber,
		setLocale:            api.setLocale,
		t,
		th:                   t,
		tm:                   ( key = "" ) => api.tm( namespace, key )
	};
}
