// Round only at the SVG boundary, where runtime-specific floating-point tails are invisible.
export function svgNumber( value ) {
	return Number( value.toFixed( 5 ) );
}

export function svgCoordinates( value ) {
	return value.replace( /-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi, ( number ) => String( svgNumber( Number( number ) ) ) );
}
