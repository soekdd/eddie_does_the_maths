import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import fg from "fast-glob";
import { parse } from "yaml";

const titlesId = "virtual:eddie-chapter-titles";
const resolvedTitlesId = "\0" + titlesId;
const catalogQuery = "?eddie-catalog";
const chapterCatalogPath = /^(book\d+\/[^/]+)\/([a-z]{2})\.ya?ml$/i;

async function readCatalog( file ) {
	return parse( await readFile( file, "utf8" ) ) ?? {};
}

export function translationCatalogs( sourceDirectory ) {
	return {
		name: "eddie-translation-catalogs",
		resolveId( id ) {
			return id === titlesId ? resolvedTitlesId : null;
		},
		async load( id ) {
			if ( id.endsWith( catalogQuery ) ) {
				const file = id.slice( 0, -catalogQuery.length );
				this.addWatchFile( file );
				const messages = JSON.stringify( await readCatalog( file ) );
				return `export default ${messages}; export const hasKatex = ${/<katex\b/i.test( messages )};`;
			}

			if ( id !== resolvedTitlesId ) {
				return null;
			}

			const paths = await fg( "book*/*/*.{yaml,yml}", { cwd: sourceDirectory } );
			const titles = Object.create( null );

			for ( const path of paths.sort() ) {
				const match = path.match( chapterCatalogPath );

				if ( !match ) {
					continue;
				}

				const [ , namespace, locale ] = match;
				const file = resolve( sourceDirectory, path );
				this.addWatchFile( file );
				const { title } = await readCatalog( file );
				( titles[ namespace ] ??= {} )[ locale.toLowerCase() ] = typeof title === "string" ? title : null;
			}

			return `export default ${JSON.stringify( titles )};`;
		},
		handleHotUpdate( {
			file, modules, server
		} ) {
			if ( !/\.ya?ml$/i.test( file ) ) {
				return;
			}

			const titles = server.moduleGraph.getModuleById( resolvedTitlesId );
			return titles ? [ ...modules, titles ] : modules;
		}
	};
}
