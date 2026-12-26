<!-- i18n-ally-scope: useI18n("components.glossary") -->
<template>
<div
	v-if="active"
	:id="tooltipId"
	ref="popup"
	class="glossary-popup"
	role="tooltip"
	@pointerenter="cancelClose"
	@pointerleave="scheduleClose"
>
	<img
		v-if="active.entry.image"
		:alt="active.entry.alt ?? ''"
		:src="base + active.entry.image"
	/>
	<strong>{{ active.entry.term }}</strong>
	{{ active.entry.text }}
</div>
</template>

<script setup>
import {
	autoUpdate, computePosition, flip, hide, inline, offset, shift, size
} from "@floating-ui/dom";
import {
	ref, shallowRef, useId, watchPostEffect
} from "vue";
import { useI18n } from "@/utils/i18n.mjs";
import { createGlossaryMatcher, observeGlossary } from "./glossary.mjs";

const props = defineProps( { root: { type: Object, required: true } } );
const { tm } = useI18n( "components.glossary" );
const base = import.meta.env.BASE_URL;
const tooltipId = useId();
const popup = ref( null );
const active = shallowRef( null );
let closeTimer;

function cancelClose() {
	clearTimeout( closeTimer );
}

function close() {
	cancelClose();
	active.value = null;
}

function scheduleClose() {
	cancelClose();

	if ( !active.value?.pinned && !active.value?.term.matches( ":focus-visible" ) ) {
		closeTimer = setTimeout( close, 150 );
	}
}

function bindTerm( term, entry ) {
	function open() {
		cancelClose();

		if ( active.value?.term !== term ) {
			active.value = { term, entry };
		}
	}

	term.tabIndex = 0;
	term.setAttribute( "role", "button" );
	term.setAttribute( "aria-expanded", "false" );

	term.onpointerenter = ( event ) => {
		if ( event.pointerType !== "touch" && !active.value?.pinned ) {
			open();
		}
	};

	term.onpointerleave = scheduleClose;

	term.onfocus = () => {
		if ( term.matches( ":focus-visible" ) ) {
			open();
		}
	};

	term.onblur = () => {
		if ( active.value?.term === term ) {
			close();
		}
	};

	term.onclick = () => {
		if ( active.value?.term === term && active.value.pinned ) {
			close();
		} else {
			open();
			active.value.pinned = true;
		}
	};

	term.onkeydown = ( event ) => {
		if ( event.key === "Enter" || event.key === " " ) {
			event.preventDefault();
			term.click();
		}
	};
}

watchPostEffect( ( onCleanup ) => {
	const matchTerms = createGlossaryMatcher( tm() );

	if ( !matchTerms ) {
		return;
	}

	const roots = props.root.querySelectorAll( "[data-glossary]" );
	const stops = Array.from( roots, ( root ) => observeGlossary(
		root, matchTerms, bindTerm
	) );

	onCleanup( () => {
		close();
		stops.forEach( ( stop ) => stop() );
	} );
} );

watchPostEffect( ( onCleanup ) => {
	const term = active.value?.term;
	const panel = popup.value;

	if ( !term || !panel ) {
		return;
	}

	term.setAttribute( "aria-expanded", "true" );
	term.setAttribute( "aria-describedby", tooltipId );

	function onPointerDown( { target } ) {
		if ( !term.contains( target ) && !panel.contains( target ) ) {
			close();
		}
	}

	function onKeyDown( event ) {
		if ( event.key === "Escape" ) {
			close();
		}
	}

	document.addEventListener(
		"pointerdown", onPointerDown, true
	);
	document.addEventListener( "keydown", onKeyDown );

	const stop = autoUpdate(
		term, panel, async() => {
			const header = parseFloat( getComputedStyle( panel ).getPropertyValue( "--app-header-height" ) ) || 0;
			const padding = {
				top: header + 8, right: 8, bottom: 8, left: 8
			};
			const {
				x, y, middlewareData
			} = await computePosition(
				term, panel, {
					strategy:   "fixed",
					placement:  "top",
					middleware: [
						inline(), offset( 8 ), flip( { padding } ), shift( { padding } ),
						size( {
							padding,
							apply( { availableHeight } ) {
								panel.style.maxHeight = `${availableHeight}px`;
							}
						} ),
						// Only the viewport has a fixed header, not each overflow-hidden card.
						hide( { boundary: [], padding: { top: header } } )
					]
				}
			);

			if ( active.value?.term !== term ) {
				return;
			}

			if ( !term.isConnected || middlewareData.hide.referenceHidden ) {
				close();
				return;
			}

			panel.style.left = `${x}px`;
			panel.style.top = `${y}px`;
			panel.style.visibility = "visible";
		}
	);

	onCleanup( () => {
		stop();
		document.removeEventListener(
			"pointerdown", onPointerDown, true
		);
		document.removeEventListener( "keydown", onKeyDown );
		term.setAttribute( "aria-expanded", "false" );
		term.removeAttribute( "aria-describedby" );
	} );
} );
</script>

<style scoped>
.glossary-popup {
	position: fixed;
	z-index: 1005;
	visibility: hidden;
	inset: 0 auto auto 0;
	width: max-content;
	max-width: min(23rem, 100vw - 16px);
	overflow: auto;
	overflow-wrap: anywhere;
	padding: 0.8rem 1rem;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: rgb(var(--v-theme-surface));
	color: var(--text);
	box-shadow: var(--shadow);
	font-size: 0.925rem;
	line-height: 1.5;
}

.glossary-popup strong {
	display: block;
	margin-bottom: 0.2rem;
	color: var(--heading);
}

.glossary-popup img {
	float: right;
	max-width: min(6rem, 32%);
	max-height: 8rem;
	margin: 0.1rem 0 0.3rem 0.8rem;
	border-radius: 8px;
}

@media screen {
	:global(.glossary-term) {
		cursor: help;
		text-decoration: underline dotted;
		text-underline-offset: 0.2em;
		scroll-margin-top: calc(var(--app-header-height) + 1rem);
	}

	:global(.glossary-term[aria-expanded="true"]) {
		background: rgba(var(--v-theme-primary), 0.14);
		border-radius: 0.2em;
	}

	:global(.glossary-term:focus-visible) {
		outline: 2px solid rgb(var(--v-theme-primary));
		outline-offset: 2px;
	}
}

@media print {
	.glossary-popup {
		display: none;
	}
}
</style>
