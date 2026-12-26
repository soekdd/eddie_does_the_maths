import { fileURLToPath, URL } from "node:url";
import path from "node:path";

import vue from "@vitejs/plugin-vue";
import fg from "fast-glob";
import sharp from "sharp";
import { defineConfig } from "vite";
import vuetify from "vite-plugin-vuetify";
import { localizedExplicitDynamicRoutes } from "./src/utils/ssg-routes.js";
import { translationCatalogs } from "./scripts/vite-translation-catalogs.mjs";
import fs from "node:fs";

const buildDate = String( process.env.VITE_BUILD_DATE || "" ).trim();
const projectRoot = fileURLToPath( new URL( ".", import.meta.url ) );
const thumbnailVirtualModuleId = "virtual:eddie-image-thumbnails";
const resolvedThumbnailVirtualModuleId = `\0${thumbnailVirtualModuleId}`;
const sourceImagesDirectory = path.join( projectRoot, "src" );
const glossaryImageDirectory = path.join(
	sourceImagesDirectory, "images", "glossary"
) + path.sep;
const thumbnailPublicDirectory = path.join(
	projectRoot, "public", "thumbnails"
);
const THUMBNAIL_WIDTH_PX = 360;
const THUMBNAIL_QUALITY = 70;
const ICON_WIDTH_PX = 64;
const TONE_SAMPLE_SIZE_PX = 24;
const LIGHT_TILE_MIN_LUMINANCE = 145;

// vite.config.js

function sfcMtimePlugin( opts = {} ) {
	const ISO = opts.isoName ?? "__VITE_SFC_MTIME_ISO__";
	const MS = opts.msName ?? "__VITE_SFC_MTIME_MS__";

	const hasScriptSetup = /<script\b[^>]*\bsetup\b[^>]*>/i;
	const hasInjectedConst = ( code ) =>
		new RegExp( `\\bconst\\s+${ISO}\\s*=` ).test( code ) ||
		new RegExp( `\\bconst\\s+${MS}\\s*=` ).test( code );

	return {
		name:    "sfc-mtime-inject",
		enforce: "pre", // vor @vitejs/plugin-vue laufen lassen
		transform( code, id ) {
			const [ file, query = "" ] = id.split( "?", 2 );

			// nur "echte" .vue Dateien, nicht die internen ?vue&type=... Requests
			if ( !file.endsWith( ".vue" ) ) {
				return null;
			}

			if ( query.includes( "vue" ) ) {
				return null;
			}

			// doppelte Injektion vermeiden (nur wenn echte const-Definition bereits existiert)
			if ( hasInjectedConst( code ) ) {
				return null;
			}

			let stat;

			try {
				stat = fs.statSync( file );
			} catch {
				return null;
			}

			const iso = stat.mtime.toISOString();
			const ms = Math.floor( stat.mtimeMs );

			const injected = `\nconst ${ISO} = ${JSON.stringify( iso )};\nconst ${MS} = ${ms};\n`;

			if ( hasScriptSetup.test( code ) ) {
				// in vorhandenes <script setup> direkt rein
				return code.replace( hasScriptSetup, ( m ) => `${m}${injected}` );
			}

			// sonst ein neues <script setup> vor <template> einfügen (oder an den Anfang)
			if ( /<template\b/i.test( code ) ) {
				return code.replace( /<template\b/i,
					`<script setup>${injected}</script>\n\n<template` );
			}

			return `<script setup>${injected}</script>\n\n${code}`;
		}
	};
}

function toPosixPath( value ) {
	return value.split( path.sep ).join( "/" );
}

async function thumbnailNeedsUpdate( sourcePath, thumbnailPath ) {
	try {
		const [ sourceStat, thumbnailStat ] = await Promise.all( [
			fs.promises.stat( sourcePath ),
			fs.promises.stat( thumbnailPath )
		] );

		return sourceStat.mtimeMs > thumbnailStat.mtimeMs;
	} catch {
		return true;
	}
}

async function thumbnailTone( file ) {
	const pixels = await sharp( file )
		.resize(
			TONE_SAMPLE_SIZE_PX, TONE_SAMPLE_SIZE_PX, { fit: "fill" }
		)
		.flatten( { background: "#000" } )
		.toColourspace( "srgb" )
		.raw()
		.toBuffer();
	let luminance = 0;

	for ( let index = 0; index < pixels.length; index += 3 ) {
		luminance += 0.2126 * pixels[ index ] + 0.7152 * pixels[ index + 1 ] + 0.0722 * pixels[ index + 2 ];
	}

	return luminance / ( pixels.length / 3 ) >= LIGHT_TILE_MIN_LUMINANCE ? "light" : "dark";
}

function imageThumbnailPlugin() {
	let sourceImages = [];
	const imageDimensions = new Map();
	const imageTones = new Map();

	return {
		name: "eddie-image-thumbnails",
		async buildStart() {
			const images = await fg( "src/**/*.webp", {
				absolute:  true,
				cwd:       projectRoot,
				onlyFiles: true
			} );
			// Glossary images are already final size. Keep them out of the eager image imports.
			sourceImages = images.filter( ( file ) => !file.startsWith( glossaryImageDirectory ) );

			// Regenerate cached thumbnails when encoder settings change, even if source mtimes do not.
			const settingsPath = path.join( thumbnailPublicDirectory, ".settings.json" );
			const settings = JSON.stringify( {
				width: THUMBNAIL_WIDTH_PX, quality: THUMBNAIL_QUALITY, iconWidth: ICON_WIDTH_PX
			} );
			const previousSettings = await fs.promises.readFile( settingsPath, "utf8" ).catch( () => "" );
			const settingsChanged = previousSettings !== settings;

			await Promise.all( images.map( async( sourcePath ) => {
				const relativePath = toPosixPath( path.relative( sourceImagesDirectory, sourcePath ) );
				const thumbnailPath = path.join( thumbnailPublicDirectory, relativePath );

				if ( sourcePath.startsWith( glossaryImageDirectory ) ) {
					await fs.promises.mkdir( path.dirname( thumbnailPath ), { recursive: true } );
					await fs.promises.copyFile( sourcePath, thumbnailPath );
					return;
				}

				const metadata = await sharp( sourcePath ).metadata();
				const swapAxes = metadata.orientation >= 5 && metadata.orientation <= 8;
				imageDimensions.set( sourcePath, {
					width:  swapAxes ? metadata.height : metadata.width,
					height: swapAxes ? metadata.width : metadata.height
				} );

				if ( settingsChanged || await thumbnailNeedsUpdate( sourcePath, thumbnailPath ) ) {
					await fs.promises.mkdir( path.dirname( thumbnailPath ), { recursive: true } );
					await sharp( sourcePath )
						.rotate()
						.resize( { width: relativePath === "images/favicon.webp" ? ICON_WIDTH_PX : THUMBNAIL_WIDTH_PX, withoutEnlargement: true } )
						.webp( { quality: THUMBNAIL_QUALITY } )
						.toFile( thumbnailPath );
				}

				imageTones.set( sourcePath, await thumbnailTone( thumbnailPath ) );
			} ) );
			await fs.promises.writeFile( settingsPath, settings );
		},
		resolveId( id ) {
			return id === thumbnailVirtualModuleId ? resolvedThumbnailVirtualModuleId : null;
		},
		load( id ) {
			if ( id !== resolvedThumbnailVirtualModuleId ) {
				return null;
			}

			const imports = sourceImages.map( ( sourcePath, index ) =>
				`import image${index} from ${JSON.stringify( sourcePath )};` );
			const entries = sourceImages.map( ( sourcePath, index ) => {
				const relativePath = toPosixPath( path.relative( sourceImagesDirectory, sourcePath ) );

				return `[ image${index} ]: thumbnailBasePath + ${JSON.stringify( relativePath )}`;
			} );
			const dimensions = sourceImages.map( ( sourcePath, index ) =>
				`[ image${index} ]: ${JSON.stringify( imageDimensions.get( sourcePath ) )}` );
			const tones = sourceImages.map( ( sourcePath, index ) =>
				`[ image${index} ]: ${JSON.stringify( imageTones.get( sourcePath ) )}` );

			return [
				...imports,
				"const thumbnailBasePath = import.meta.env.BASE_URL + \"thumbnails/\";",
				`export const thumbnailByOriginal = Object.freeze( { ${entries.join( ", " )} } );`,
				`export const imageDimensionsByOriginal = Object.freeze( { ${dimensions.join( ", " )} } );`,
				`export const imageToneByOriginal = Object.freeze( { ${tones.join( ", " )} } );`
			].join( "\n" );
		}
	};
}

function normalizeBasePath( basePath ) {
	const asString = String( basePath || "/" ).trim();

	if ( !asString || asString === "/" ) {
		return "/";
	}

	let normalized = asString;

	if ( !normalized.startsWith( "/" ) ) {
		normalized = `/${normalized}`;
	}

	if ( !normalized.endsWith( "/" ) ) {
		normalized = `${normalized}/`;
	}

	return normalized;
}

function resolveBuildOutDir( normalizedBasePath ) {
	const segments = String( normalizedBasePath || "/" )
		.split( "/" )
		.filter( ( segment ) => segment && segment !== "." && segment !== ".." );

	return segments.length > 0 ? `dist/${segments.join( "/" )}` : "dist";
}

function escapeXml( value ) {
	const entities = {
		"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;"
	};
	return value.replace( /[&<>"']/g, ( character ) => entities[ character ] );
}

function renderSitemap(
	chapterPaths, pdfPathsByRoute, basePath
) {
	const baseUrl = new URL( basePath, "https://eddies.world" );
	const chapters = new Map();

	for ( const chapterPath of [ ...chapterPaths ].sort() ) {
		const [ , locale, ...segments ] = chapterPath.split( "/" );
		const chapter = segments.join( "/" );
		const variants = chapters.get( chapter ) ?? { pages: [], pdfs: [] };
		const url = new URL( chapterPath.slice( 1 ), baseUrl );
		const pdfPath = pdfPathsByRoute.get( chapterPath.replace( /\/$/, "" ) );
		const language = escapeXml( locale );

		variants.pages.push( { locale: language, url: escapeXml( url.href ) } );

		if ( pdfPath ) {
			variants.pdfs.push( { locale: language, url: escapeXml( new URL( pdfPath, baseUrl ).href ) } );
		}

		chapters.set( chapter, variants );
	}

	const groups = [ ...chapters.values() ].flatMap( ( { pages, pdfs } ) => [ pages, pdfs ] );
	const entries = groups.flatMap( ( variants ) => {
		const links = variants.map( ( { locale, url } ) =>
			`    <xhtml:link rel="alternate" hreflang="${locale}" href="${url}" />` );

		return variants.flatMap( ( { url } ) => [ "  <url>", `    <loc>${url}</loc>`, ...links, "  </url>" ] );
	} );

	return [
		"<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
		"<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">",
		...entries,
		"</urlset>",
		""
	].join( "\n" );
}

const appBase = normalizeBasePath( process.env.VITE_PUBLIC_BASE || "/" );
const buildOutDir = resolveBuildOutDir( appBase );
const renderedChapterPaths = new Set();
const isDebugNoMinify = [ "1", "true", "yes", "on" ].includes( String( process.env.VITE_DEBUG_NO_MINIFY || "" ).trim()
	.toLowerCase() );
const buildConfig = {
	outDir: buildOutDir,
	... isDebugNoMinify ?
		{
			cssMinify: false,
			minify:    false,
			sourcemap: true
		} :
		{}
};
const isConcretePath = ( path ) =>
	typeof path === "string" &&
	path.startsWith( "/" ) &&
	!path.includes( ":" ) &&
	!path.includes( "*" );

export default defineConfig( {
	base:   appBase,
	build:  buildConfig,
	define: {
		"import.meta.env.VITE_BUILD_DATE":       JSON.stringify( buildDate ),
		__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true
	},
	plugins:    [ imageThumbnailPlugin(), translationCatalogs( sourceImagesDirectory ), sfcMtimePlugin(), vue(), vuetify( { autoImport: true } ) ],
	resolve:    { alias: { "@": fileURLToPath( new URL( "./src", import.meta.url ) ) } },
	ssr:        { noExternal: [ "vuetify" ] },
	ssgOptions: {
		dirStyle: "nested",
		onPageRendered(
			route, _html, { router }
		) {
			const { meta, path: currentPath } = router.currentRoute.value;

			if ( meta.isChapter && meta.wip !== true && currentPath === route ) {
				renderedChapterPaths.add( route );
			}
		},
		async onFinished() {
			const { generatePdfs } = await import( "./src/utils/generate-pdfs.mjs" );
			const pdfPathsByRoute = await generatePdfs();

			await fs.promises.writeFile(
				path.resolve(
					projectRoot, buildOutDir, "sitemap.xml"
				),
				renderSitemap(
					renderedChapterPaths, pdfPathsByRoute, appBase
				),
				"utf8"
			);
		},
		includedRoutes( paths, routeRecords ) {
			const concreteFromRouter = ( routeRecords ?? [] )
				.map( ( route ) => route?.path )
				.filter( isConcretePath );
			const concreteFromDefaults = ( paths ?? [] ).filter( isConcretePath );
			const concreteDynamic = localizedExplicitDynamicRoutes.filter( isConcretePath );

			return Array.from( new Set( [
				...concreteFromDefaults,
				...concreteFromRouter,
				...concreteDynamic
			] ) );
		}
	}
} );
