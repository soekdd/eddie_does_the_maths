import { katexHTML } from "./katex.js";

const KATEX_MARKER_RE = /<katex\b((?:[^"'/>]|"[^"]*"|'[^']*')*)\s*\/?>/gi;

function escapeHtmlAttribute( value ) {
	return String( value ?? "" )
		.replaceAll( "&", "&amp;" )
		.replaceAll( "\"", "&quot;" )
		.replaceAll( "<", "&lt;" )
		.replaceAll( ">", "&gt;" );
}

function encodeBase64Utf8( value ) {
	if ( typeof value !== "string" ) {
		return "";
	}

	if ( typeof Buffer !== "undefined" ) {
		return Buffer.from( value, "utf8" )
			.toString( "base64" );
	}

	if ( typeof TextEncoder !== "undefined" && typeof btoa === "function" ) {
		let binary = "";

		for ( const byte of new TextEncoder().encode( value ) ) {
			binary += String.fromCharCode( byte );
		}

		return btoa( binary );
	}

	return "";
}

function parseMarkerAttributes( source = "" ) {
	const attrs = {};
	const attrRe = /([:@\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
	let match = null;

	while ( match = attrRe.exec( source ) ) {
		const name = String( match[ 1 ] ?? "" )
			.trim()
			.toLowerCase();

		if ( !name ) {
			continue;
		}

		attrs[ name ] = match[ 2 ] ?? match[ 3 ] ?? match[ 4 ] ?? true;
	}

	return attrs;
}

function parseBooleanAttribute(
	attrs,
	name,
	defaultValue = false
) {
	if ( !( name in attrs ) ) {
		return defaultValue;
	}

	if ( attrs[ name ] === true ) {
		return true;
	}

	const normalized = String( attrs[ name ] ?? "" )
		.trim()
		.toLowerCase();

	return ![ "0", "false", "no", "off" ].includes( normalized );
}

function renderKatexMarker( attrSource = "" ) {
	const attrs = parseMarkerAttributes( attrSource );
	const sourceTex = typeof attrs.tex === "string" ? attrs.tex : "";

	if ( !sourceTex ) {
		return "";
	}

	const aligned = parseBooleanAttribute( attrs, "aligned" );
	const display = parseBooleanAttribute( attrs, "inline" ) ?
		false :
		parseBooleanAttribute( attrs, "display" );
	const tagName = attrs.as === "div" || display ? "div" : "span";
	const renderTex = aligned ?
		`\\begin{aligned}${sourceTex}\\end{aligned}` :
		sourceTex;
	const html = katexHTML( renderTex, display );
	const sourceTexB64 = encodeBase64Utf8( sourceTex );
	const renderTexB64 = encodeBase64Utf8( renderTex );

	return `<${tagName} data-katex-aligned="${aligned ? "1" : "0"}" data-katex-display="${display ? "1" : "0"}" data-katex-render-tex="${escapeHtmlAttribute( renderTex )}" data-katex-render-tex-b64="${escapeHtmlAttribute( renderTexB64 )}" data-katex-tex="${escapeHtmlAttribute( sourceTex )}" data-katex-tex-b64="${escapeHtmlAttribute( sourceTexB64 )}">${html}</${tagName}>`;
}

export function renderRichMessage( message ) {
	if ( typeof message !== "string" || !message.toLowerCase().includes( "<katex" ) ) {
		return message;
	}

	return message.replace( KATEX_MARKER_RE, ( _match,
		attrSource = "" ) => renderKatexMarker( attrSource ) );
}
