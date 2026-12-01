import { createApp } from "vue";
import { createI18n, loadCatalogs } from "@/utils/i18n.mjs";
import { vuetify } from "@/utils/vuetify";
import PGCardsPdf from "./PG_CardsPdf.vue";

async function mountCards() {
	const params = new URLSearchParams( window.location.search );
	const locale = params.get( "locale" ) || params.get( "lang" ) ||
		window.localStorage?.getItem( "eddie.locale" ) || window.navigator.language;
	const i18n = createI18n( locale );
	await loadCatalogs( i18n.getLocale(), "book1/PG" );
	i18n.setLocale( locale );

	createApp( PGCardsPdf )
		.use( i18n )
		.use( vuetify )
		.mount( "#app" );
}

void mountCards();
