import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import sirv from "sirv";
import fg from "fast-glob";
import puppeteer from "puppeteer";

const projectRoot = process.cwd();
const distRootDir = path.join( projectRoot, "dist" );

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

const appBase = normalizeBasePath( process.env.VITE_PUBLIC_BASE || "/math/" );
const baseSegments = appBase.split( "/" ).filter( Boolean );
const buildOutDir = baseSegments.length > 0 ? path.join( distRootDir, ...baseSegments ) : distRootDir;
const pdfDirectory = "pdf";
const outDir = path.join( buildOutDir, pdfDirectory );
const cacheDir = path.join(
	distRootDir, ".pdf-cache", ...baseSegments
);
const navigationTimeoutMs = Number.parseInt( process.env.PDF_NAV_TIMEOUT_MS || "120000", 10 );
const supportedLocales = [ "de", "en", "sv", "fi" ];
const pdfSourceDependencyExts = new Set( [
	".css",
	".jpeg",
	".jpg",
	".json",
	".png",
	".svg",
	".ts",
	".vue",
	".webp",
	".yaml",
	".yml"
] );

function parseLocalizedRoute( route ) {
	const segments = String( route || "/" )
		.split( "/" )
		.filter( Boolean );
	const firstSegment = segments[ 0 ] || "";
	const routeLocale = supportedLocales.includes( firstSegment ) ? firstSegment : "";
	const routeSlug = routeLocale ? segments[ 1 ] || "index" : segments[ 0 ] || "index";

	return {
		routeLocale,
		routeSlug
	};
}

function routeSlugFromRoute( route ) {
	return parseLocalizedRoute( route ).routeSlug;
}

function pdfFileNameFromRouteAndLocale( route,
	locale ) {
	return `${routeSlugFromRoute( route )}_${locale}.pdf`;
}

function collectPdfSourceDependencyPaths( sourceDirectories ) {
	const dependencyPaths = [];

	for ( const sourceDirectory of sourceDirectories ) {
		const files = fg.sync( "**/*", {
			cwd:       sourceDirectory,
			absolute:  true,
			onlyFiles: true
		} );

		for ( const filePath of files ) {
			const ext = path.extname( filePath )
				.toLowerCase();

			if ( pdfSourceDependencyExts.has( ext ) ) {
				dependencyPaths.push( filePath );
			}
		}
	}

	return Array.from( new Set( dependencyPaths ) );
}

function resolvePdfSourcePaths( route,
	locale ) {
	const slug = routeSlugFromRoute( route );

	if ( !slug || slug === "index" || slug.includes( "__" ) || slug.includes( "/" ) || slug.includes( "\\" ) ) {
		return null;
	}

	const sourceDirectories = fg.sync( `src/book*/${slug}`, {
		cwd:             projectRoot,
		absolute:        true,
		onlyDirectories: true
	} );
	const vueSourceDir = sourceDirectories.find( ( dirPath ) => fs.existsSync( path.join( dirPath, `${slug}.vue` ) ) );
	const localeSourceDir = sourceDirectories.find( ( dirPath ) => fs.existsSync( path.join( dirPath, `${locale}.yaml` ) ) );

	const sourceVuePath = vueSourceDir ? path.join( vueSourceDir, `${slug}.vue` ) : null;
	const sourceLocaleYamlPath = localeSourceDir ? path.join( localeSourceDir, `${locale}.yaml` ) : null;
	const dependencyPaths = collectPdfSourceDependencyPaths( sourceDirectories );

	return {
		dependencyPaths,
		localeSupported: Boolean( sourceLocaleYamlPath ),
		sourceLocaleYamlPath,
		sourceVuePath
	};
}

async function removeFileIfPresent( filePath ) {
	try {
		await fsp.unlink( filePath );
	} catch ( error ) {
		if ( error?.code !== "ENOENT" ) {
			throw error;
		}
	}
}

async function statIfFile( filePath ) {
	try {
		const stat = await fsp.stat( filePath );

		return stat.isFile() ? stat : null;
	} catch {
		return null;
	}
}

async function shouldGeneratePdf(
	sourcePaths, pdfOutPath, pdfCachePath
) {
	if ( !sourcePaths?.sourceVuePath ) {
		return { shouldGenerate: false, reason: "no source Vue mapping" };
	}

	if ( !sourcePaths.localeSupported ) {
		await removeFileIfPresent( pdfOutPath );
		await removeFileIfPresent( pdfCachePath );
		return { shouldGenerate: false, reason: "locale yaml missing" };
	}

	const candidateSourcePaths = sourcePaths.dependencyPaths?.length ?
		sourcePaths.dependencyPaths :
		[ sourcePaths.sourceVuePath ];

	let newestSourcePath = null;
	let newestSourceMtimeMs = Number.NEGATIVE_INFINITY;

	for ( const sourcePath of candidateSourcePaths ) {
		let sourceStat;

		try {
			sourceStat = await fsp.stat( sourcePath );
		} catch {
			return { shouldGenerate: false, reason: `source missing (${path.relative( projectRoot, sourcePath )})` };
		}

		if ( !sourceStat.isFile() ) {
			return { shouldGenerate: false, reason: `source is not a file (${path.relative( projectRoot, sourcePath )})` };
		}

		if ( sourceStat.mtimeMs > newestSourceMtimeMs ) {
			newestSourceMtimeMs = sourceStat.mtimeMs;
			newestSourcePath = sourcePath;
		}
	}

	const outPdfStat = await statIfFile( pdfOutPath );
	const cachePdfStat = await statIfFile( pdfCachePath );

	let freshestPdfPath = null;
	let freshestPdfStat = null;

	if ( outPdfStat ) {
		freshestPdfPath = pdfOutPath;
		freshestPdfStat = outPdfStat;
	}

	if ( cachePdfStat && ( !freshestPdfStat || cachePdfStat.mtimeMs > freshestPdfStat.mtimeMs ) ) {
		freshestPdfPath = pdfCachePath;
		freshestPdfStat = cachePdfStat;
	}

	if ( freshestPdfStat && newestSourceMtimeMs <= freshestPdfStat.mtimeMs ) {
		return {
			shouldGenerate: false,
			reason:         `up-to-date (source <= pdf mtime: ${path.relative( projectRoot, newestSourcePath )})`,
			reusePdfPath:   freshestPdfPath
		};
	}

	return { shouldGenerate: true };
}

function routeFromHtmlFile( rel ) {
	// rel is like: "index.html" or "foo/index.html" or "foo.html"
	if ( rel === "index.html" ) {
		return "/";
	}

	if ( rel.endsWith( "/index.html" ) ) {
		return "/" + rel.replace( /\/index\.html$/, "" );
	}

	if ( rel.endsWith( ".html" ) ) {
		return "/" + rel.replace( /\.html$/, "" );
	}

	return null;
}

function ensureLeadingSlash( p ) {
	return p.startsWith( "/" ) ? p : "/" + p;
}

function routeToBasePath( routePath ) {
	if ( routePath === "/" ) {
		return appBase;
	}

	const baseNoTrailingSlash = appBase.endsWith( "/" ) ? appBase.slice( 0, -1 ) : appBase;

	return `${baseNoTrailingSlash}${ensureLeadingSlash( routePath )}`;
}

function buildPdfUrl( baseUrl,
	route ) {
	const routeUrl = new URL( routeToBasePath( route ), baseUrl );
	return routeUrl.toString();
}

async function waitForRenderableAssets( page,
	route ) {
	await page.evaluate( () => {
		for ( const image of Array.from( document.images ) ) {
			image.loading = "eager";
			image.setAttribute( "loading", "eager" );
		}
	} );

	try {
		await page.waitForFunction( () => Array.from( document.images )
			.every( ( image ) => image.complete ),
		{ timeout: 30000 } );
	} catch {
		console.warn( `PDF WARN: timed out waiting for images on ${route}` );
	}

	await page.evaluate( async() => {
		if ( document.fonts?.ready ) {
			await document.fonts.ready;
		}

		await Promise.all( Array.from( document.images )
			.map( async( image ) => {
				if ( typeof image.decode === "function" ) {
					await image.decode()
						.catch( () => {} );
				}
			} ) );
	} );

	const brokenImages = await page.evaluate( () => Array.from( document.images )
		.filter( ( image ) => image.complete && image.naturalWidth === 0 )
		.map( ( image ) => image.currentSrc || image.src || image.getAttribute( "src" ) || "" )
		.filter( Boolean ) );
	const brokenSvgImages = await page.evaluate( async() => {
		const hrefs = Array.from( document.querySelectorAll( "svg image" ) )
			.map( ( image ) => image.href?.baseVal || image.getAttribute( "href" ) || image.getAttribute( "xlink:href" ) || "" )
			.filter( ( href ) => href && !href.startsWith( "data:" ) );
		const broken = [];

		await Promise.all( hrefs.map( async( href ) => {
			try {
				const response = await fetch( href );

				if ( !response.ok ) {
					broken.push( href );
				}
			} catch {
				broken.push( href );
			}
		} ) );

		return broken;
	} );
	const allBrokenImages = Array.from( new Set( [
		...brokenImages,
		...brokenSvgImages
	] ) );

	if ( allBrokenImages.length ) {
		console.warn( `PDF WARN: broken image references on ${route}: ${allBrokenImages.join( ", " )}` );
	}
}

// Optional: rewrite /foo -> /foo.html or /foo/index.html (hilft, wenn du dirStyle=flat nutzt)
function rewriteToExisting( reqUrl ) {
	const u = new URL( reqUrl, "http://localhost" );
	const pathname = decodeURIComponent( u.pathname );
	const candidates = [];

	if ( pathname.endsWith( "/" ) ) {
		candidates.push( pathname + "index.html" );
	} else {
		const hasExt = /\.[a-z0-9]+$/i.test( pathname );

		if ( !hasExt ) {
			candidates.push( pathname + ".html" );
			candidates.push( pathname + "/index.html" );
		}
	}

	candidates.push( pathname );

	for ( const c of candidates ) {
		const fsPath = path.join( distRootDir, c.replace( /^\/+/, "" ) );

		if ( fs.existsSync( fsPath ) && fs.statSync( fsPath ).isFile() ) {
			return c + u.search;
		}
	}

	return pathname + u.search;
}

export async function generatePdfs() {
	await fsp.mkdir( outDir, { recursive: true } );

	const pdfPathsByRoute = new Map();

	// Alle HTML-Dateien der gebauten App-Basis sammeln (z.B. dist/math)
	const htmlFiles = await fg( [ "**/*.html", "!pdf/**" ], { cwd: buildOutDir, onlyFiles: true } );
	const routes = htmlFiles
		.map( routeFromHtmlFile )
		.filter( Boolean )
	// typische Sonderfälle
		.filter( r => r !== "/404" && r !== "/200" )
		.sort();

	// Statischen Server auf dist starten (nicht file:// wegen Module/CORS/Assets)
	// Wichtig: Für base=/math wird aus /math/... auf dist/math/... gemappt.
	const serve = sirv( distRootDir, { dev: true, etag: false } );
	const server = http.createServer( ( req, res ) => {
		req.url = rewriteToExisting( req.url || "/" );
		serve( req, res );
	} );

	await new Promise( ( resolve ) => server.listen(
		0, "127.0.0.1", resolve
	) );
	const{ port } = server.address();
	console.log( `running temp server at http://127.0.0.1:${port}` );
	const baseUrl = `http://127.0.0.1:${port}`;

	const browser = await puppeteer.launch( {
		headless: "new",
		args:    process.env.PDF_CHROME_NO_SANDBOX === "1" ? [ "--no-sandbox" ] : []
	} );

	try {
		for ( const route of routes ) {
			const { routeLocale } = parseLocalizedRoute( route );
			const locale = routeLocale || "en";
			const pdfFileName = pdfFileNameFromRouteAndLocale( route, locale );
			const relativePdfPath = `${pdfDirectory}/${pdfFileName}`;
			const filePath = path.join( buildOutDir, relativePdfPath );
			const cachePath = path.join( cacheDir, pdfFileName );
			const sourcePaths = resolvePdfSourcePaths( route, locale );
			const decision = await shouldGeneratePdf(
				sourcePaths, filePath, cachePath
			);

			if ( !decision.shouldGenerate ) {
				if ( decision.reusePdfPath ) {
					if ( decision.reusePdfPath !== filePath ) {
						await fsp.mkdir( path.dirname( filePath ), { recursive: true } );
						await fsp.copyFile( decision.reusePdfPath, filePath );
					}

					const outPdfStat = await statIfFile( filePath );
					const cachePdfStat = await statIfFile( cachePath );

					if ( outPdfStat && ( !cachePdfStat || outPdfStat.mtimeMs > cachePdfStat.mtimeMs ) ) {
						await fsp.mkdir( cacheDir, { recursive: true } );
						await fsp.copyFile( filePath, cachePath );
					}

					if ( outPdfStat ) {
						pdfPathsByRoute.set( route, relativePdfPath );
					}
				}

				console.log(
					"PDF SKIP:", `${route} [${locale}]`, "->", path.relative( projectRoot, filePath ), `(${decision.reason})`
				);
				continue;
			}

			const url = buildPdfUrl( baseUrl, route );
			const page = await browser.newPage();
			console.log( "PDF URL:", url );

			await page.goto( url, {
				timeout:   navigationTimeoutMs,
				waitUntil: "networkidle2"
			} );

			// Wenn du spezielle "PDF-ready" Marker hast, hier warten:
			// await page.waitForSelector('[data-pdf-ready="1"]', { timeout: 30_000 })

			// CSS media type auf print (zulässige Werte: screen/print/null). :contentReference[oaicite:2]{index=2}
			await page.emulateMediaType( "print" );
			await waitForRenderableAssets( page, route );

			// preferCSSPageSize + printBackground sind die beiden wichtigsten Optionen. :contentReference[oaicite:3]{index=3}
			await fsp.mkdir( path.dirname( filePath ), { recursive: true } );
			await page.pdf( {
				path:              filePath,
				printBackground:   false,
				preferCSSPageSize: true,
				margin:            {
					top:    "12mm",
					right:  "12mm",
					bottom: "12mm",
					left:   "12mm"
				}
				// alternativ/zusätzlich:
				// format: 'A4',
				// margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
			} );

			await fsp.mkdir( cacheDir, { recursive: true } );
			await fsp.copyFile( filePath, cachePath );

			await page.close();
			pdfPathsByRoute.set( route, relativePdfPath );
			console.log(
				"PDF OK:", `${route} [${locale}]`, "->", path.relative( projectRoot, filePath )
			);
		}
	} finally {
		await browser.close();
		await new Promise( ( resolve ) => server.close( resolve ) );
	}

	return pdfPathsByRoute;
}
