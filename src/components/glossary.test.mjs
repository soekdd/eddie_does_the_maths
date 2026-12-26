import { expect, test } from "@jest/globals";
import { createGlossaryMatcher } from "./glossary.mjs";

test( "prefers the longest term and preserves spelling and whitespace", () => {
	const ada = { term: "Ada", text: "Short" };
	const lovelace = {
		term: "Ada Lovelace", text: "Long", aliases: [ "Lovelace" ]
	};
	const match = createGlossaryMatcher( { ada, lovelace } );
	const labels = [ ...match( "ADA\u00a0Lovelace, Ada, Lovelace." ) ];

	expect( labels.map( ( item ) => item.label ) ).toEqual( [ "ADA\u00a0Lovelace", "Ada", "Lovelace" ] );
	expect( labels.map( ( item ) => item.entry ) ).toEqual( [ lovelace, ada, lovelace ] );
} );

test( "respects Unicode word boundaries and treats punctuation literally", () => {
	const match = createGlossaryMatcher( {
		sum:  { term: "Summe", text: "Addition" },
		call: { term: "f(x)", text: "Funktionswert" }
	} );
	const hits = [ ...match( "Summen, äSumme, Summeö, Summe2, Summe, fx, f(x)." ) ];

	expect( hits.map( ( item ) => item.label ) ).toEqual( [ "Summe", "f(x)" ] );
} );

test( "skips absent catalogs and incomplete entries", () => {
	expect( createGlossaryMatcher() ).toBeNull();
	expect( createGlossaryMatcher( { missing: { term: "Ada" }, blank: { term: " ", text: "Ada" } } ) ).toBeNull();
} );

test( "a single alias is a complete term, not a list of letters", () => {
	const entry = {
		term: "Bernoulli-Zahlen", aliases: "Bernoullizahlen", text: "Eine Zahlenfolge"
	};
	const match = createGlossaryMatcher( { entry } );

	expect( [ ...match( "B und n sind keine Bernoullizahlen." ) ].map( ( hit ) => hit.label ) )
		.toEqual( [ "Bernoullizahlen" ] );
} );
