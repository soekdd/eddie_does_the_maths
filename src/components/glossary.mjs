const ignored = [
	"a", "button", "label", "input", "select", "textarea", "[role=button]", "[tabindex]",
	"[contenteditable]", "[aria-hidden=true]", "script", "style", "pre", "code", "kbd",
	"svg", "math", ".katex", "[data-katex-tex]", ".exampleFigure", "[data-no-glossary]"
].join( "," );

function hasText( value ) {
	return typeof value === "string" && value.trim().length > 0;
}

function normalize( text ) {
	return text.trim().replace( /\s+/gu, " " )
		.toLowerCase();
}

export function createGlossaryMatcher( entries ) {
	const terms = new Map();

	for ( const entry of Object.values( entries ?? {} ) ) {
		if ( !hasText( entry?.term ) || !hasText( entry.text ) ) {
			continue;
		}

		for ( const name of [ entry.term ].concat( entry.aliases ?? [] ) ) {
			if ( hasText( name ) ) {
				terms.set( normalize( name ), entry );
			}
		}
	}

	const pattern = [ ...terms.keys() ]
		.sort( ( a, b ) => b.length - a.length )
		.map( ( name ) => name.replace( /[.*+?^${}()|[\]\\]/g, "\\$&" ).replaceAll( " ", "\\s+" ) )
		.join( "|" );

	if ( !pattern ) {
		return null;
	}

	// Unlike \b, these boundaries also work next to accented letters and combining marks.
	const word = "[\\p{L}\\p{M}\\p{N}_]";
	const expression = new RegExp( `(?<!${word})(?:${pattern})(?!${word})`, "giu" );

	return function* matchTerms( text ) {
		for ( const match of text.matchAll( expression ) ) {
			const label = match[ 0 ];
			const entry = terms.get( normalize( label ) );

			if ( entry ) {
				yield {
					index: match.index, label, entry
				};
			}
		}
	};
}

// Vue retains a reference to interpolated text nodes, e.g. next to a <Katex> component.
// Keep that node in place so a later patch still reaches it, even when the term changes.
export function observeGlossary(
	root, matchTerms, bindTerm
) {
	const decorations = new Map();

	function decorate( node ) {
		const text = node.data;
		let start = 0;
		let wrapper;

		for ( const match of matchTerms( text ) ) {
			wrapper ??= document.createElement( "span" );
			const term = document.createElement( "span" );
			term.className = "glossary-term";
			term.textContent = match.label;
			bindTerm( term, match.entry );
			wrapper.append( text.slice( start, match.index ), term );
			start = match.index + match.label.length;
		}

		if ( wrapper ) {
			wrapper.append( text.slice( start ) );
			node.data = "";
			node.after( wrapper );
			decorations.set( node, wrapper );
		}
	}

	function scan( node ) {
		if ( node.nodeType === Node.TEXT_NODE ) {
			decorate( node );
		} else if ( node.nodeType === Node.ELEMENT_NODE && !node.matches( ignored ) ) {
			// Walk backwards so we skip the siblings inserted by decorate().
			for ( let child = node.lastChild; child; child = child.previousSibling ) {
				scan( child );
			}
		}
	}

	function observe() {
		observer.observe( root, {
			childList: true, characterData: true, subtree: true
		} );
	}

	function removeDecorations( records, all = false ) {
		// If Vue wrote new text, discard the previous display without restoring it.
		for ( const { type, target } of records ) {
			if ( type === "characterData" ) {
				decorations.get( target )?.remove();
				decorations.delete( target );
			}
		}

		for ( const [ node, wrapper ] of decorations ) {
			if ( all || !root.contains( node ) || node.nextSibling !== wrapper ) {
				node.data = wrapper.textContent;
				wrapper.remove();
				decorations.delete( node );
			}
		}
	}

	const observer = new MutationObserver( ( records ) => {
		observer.disconnect();
		removeDecorations( records );

		for ( const {
			type, target, addedNodes
		} of records ) {
			const changed = type === "characterData" ? [ target ] : addedNodes;

			for ( const node of changed ) {
				if ( root.contains( node ) && !node.parentElement?.closest( ignored ) ) {
					scan( node );
				}
			}
		}

		observe();
	} );

	scan( root );
	observe();

	return () => {
		const pending = observer.takeRecords();
		observer.disconnect();
		removeDecorations( pending, true );
	};
}
