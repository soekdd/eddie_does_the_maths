import katex from "katex";
import { useSSRContext } from "vue";
import "./katex.css";

export default katex;

export function preloadKatexStyles() {
	if ( import.meta.env.SSR ) {
		const context = useSSRContext();
		( context.modules ??= new Set() ).add( "src/utils/katex.css" );
	}
}

function escapeHTML( s ) {
	return String( s )
		.replaceAll( "&", "&amp;" )
		.replaceAll( "<", "&lt;" )
		.replaceAll( ">", "&gt;" )
		.replaceAll( "\"", "&quot;" )
		.replaceAll( "'", "&#039;" );
}

export function katexHTML( tex, displayMode = false ) {
	try {
		return katex.renderToString( tex, { throwOnError: true, displayMode } );
	} catch(e) {
		console.log("Katex Error",tex,e)
		return `<code>${escapeHTML( tex )}</code>`;
	}
}
