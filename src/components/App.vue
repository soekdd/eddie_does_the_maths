<!-- i18n-ally-scope: useI18n("components.lang") -->
<template>
<div ref="frame" class="frame">
	<header class="topBar">
		<div aria-hidden="true" class="topBarBackdrop">
			<EinsteinHatFill
				class="topBarBackdropFill"
				:fill-opacity="0.5"
				:generation-steps="3"
				instant-fill
				:stroke-width="1.1"
				:world-scale="34"
			/>
		</div>
		<v-container class="wrap pa-0 topBarContent">
			<div class="brand">
				<div
					v-if="showLanguageSwitch"
					:aria-label="t( 'app.languageAria' )"
					class="lang-switch"
					role="group"
				>
					<button
						class="lang-btn"
						:class="`lang-btn--${resolvedLanguage}`"
						:data-lang="resolvedLanguage"
						type="button"
						@click="toggleLanguage"
					>
						{{ currentLanguageLabel }}
					</button>
				</div>
				<router-link
					:aria-label="t( 'app.home' )"
					class="homeBadgeLink badge"
					:title="t( 'app.home' )"
					:to="homeLinkTarget"
				>
					<img alt=""
						class="homeBadgeIcon"
						height="32"
						:src="homeIcon"
						width="32"
					/>
				</router-link>
				<!-- <div v-else-if="shortText" class="badge">{{ shortText }}</div> -->
				<template v-if="showFormalTitle">
					<div>
						<h1 v-if="titleText" class="titleRow">
							<span class="titleTextWrap">
								<router-link
									:aria-label="t( 'app.home' )"
									:to="homeLinkTarget"
								>{{ t( "welcome.title" ) }}:</router-link>
								<span class="titleTextValue">{{ titleText }}
									<template v-if="difficultyIcon">
										<v-tooltip
											v-if="hasMounted"
											:aria-label="difficultyLabel"
											location="bottom"
											:text="difficultyLabel"
										>
											<template #activator="{ props: tooltipProps }">
												<span class="difficultyStars" :class="{ 'is-wip': routeIsWip }" v-bind="tooltipProps">
													<v-icon :icon="difficultyIcon" size="18" />
												</span>
											</template>
										</v-tooltip>
										<span v-else class="difficultyStars" :class="{ 'is-wip': routeIsWip }">
											<v-icon :icon="difficultyIcon" size="18" />
										</span>
									</template>
								</span>
							</span>
						</h1>
						<h1 v-else>{{t('welcome.title')}}</h1>
						<p v-if="subChapterEntries.length" class="sub">
							<template v-for="( chapter ) in subChapterEntries" :key="chapter.id">
								<router-link
									:to="{ path: routePathForHashLinks, hash: `#${chapter.id}` }"
									@click="handleHashLinkClick( `#${chapter.id}` )"
								>
									{{ chapter.label }}
								</router-link>
								<span> • </span>
							</template>
							<router-link
								:to="{ path: routePathForHashLinks, hash: '#forum' }"
								@click="handleHashLinkClick( '#forum' )"
							>
								{{ t( "app.forum" ) }}
							</router-link>
						</p>
					</div>
				</template>
				<slot v-else name="title" />
			</div>
		</v-container>
	</header>

	<v-main class="mainArea">
		<div aria-hidden="true" class="mainBackdrop">
			<EinsteinHatFill
				class="mainBackdropFill"
				:fill-opacity="0.05"
				:generation-steps="3"
				:stroke-width="1.35"
				:world-scale="34"
			/>
		</div>
		<v-container class="wrap mainContent mainWrap">
			<v-alert
				v-if="showError"
				border="start"
				class="wipAlert"
				density="comfortable"
				type="error"
				variant="tonal"
			>
				{{ errorMessage }}
			</v-alert>

			<v-alert
				v-if="showWarning"
				border="start"
				class="wipAlert"
				density="comfortable"
				icon="mdi-alert-outline"
				type="warning"
				variant="tonal"
			>
				{{ warningMessage }}
			</v-alert>

			<v-alert
				v-if="showCorrectorAlert"
				border="start"
				class="wipAlert"
				density="comfortable"
				icon="mdi-file-edit-outline"
				type="success"
				variant="tonal"
			>
				{{ t( "app.reviewInProgress", { name: correctorName } ) }}
			</v-alert>

			<nav v-if="showBookCard && showChapterPager" class="chapterPager chapterPager--beforeBook">
				<div class="chapterPagerSlot">
					<v-btn
						v-if="previousChapter"
						:aria-label="chapterButtonLabel( 'previous', previousChapter )"
						class="chapterPagerBtn glassSection"
						density="comfortable"
						:title="chapterButtonLabel( 'previous', previousChapter )"
						:to="previousChapter.to"
						variant="outlined"
					>
						&larr;
					</v-btn>
				</div>
				<div class="chapterPagerSlot chapterPagerSlot--end">
					<v-btn
						v-if="nextChapter"
						:aria-label="chapterButtonLabel( 'next', nextChapter )"
						class="chapterPagerBtn glassSection"
						density="comfortable"
						:title="chapterButtonLabel( 'next', nextChapter )"
						:to="nextChapter.to"
						variant="outlined"
					>
						&rarr;
					</v-btn>
				</div>
			</nav>
			<Page v-if="showBookCard" data-glossary>
				<slot name="bookPart" />
			</Page>
			<section id="description" class="card glassSection">
				<div v-if="!nomd" class="descriptionPartHeader">
					<v-btn
						:append-icon="mdiDownload"
						density="comfortable"
						size="small"
						style="margin: -1em 0"
						variant="text"
						@click="downloadPDF"
					>
						{{ t( "app.pdf" ) }}
					</v-btn>
					<MarkdownDownload
						:file-name="descriptionMarkdownFileName"
						target-id="descriptionPartMarkdownSource"
					/>
				</div>
				<div id="descriptionPartMarkdownSource" data-glossary>
					<slot name="descriptionPart" />
				</div>
				<div class="lastUpdate">{{ t( "app.lastUpdate" ) }}: {{fileDate}}</div>
			</section>

			<section v-if="showPartsCard" id="interactiv" class="card glassSection">
				<v-row class="gridRow" dense>
					<v-col
						v-if="hasInteractivePart"
						cols="12"
						:md="hasCalculationPart ? 5 : 12"
					>
						<slot name="interactivePart" />
					</v-col>
					<v-col
						v-if="hasCalculationPart"
						cols="12"
						:md="hasInteractivePart ? 7 : 12"
					>
						<slot name="calculationPart" />
					</v-col>
				</v-row>
				<v-row class="gridRow" dense>
					<v-col
						v-if="hasSummaryPart"
						cols="12"
						:md="12"
					>
						<slot name="summaryPart" />
					</v-col>
				</v-row>
			</section>
			<nav v-if="showChapterPager" class="chapterPager">
				<div class="chapterPagerSlot">
					<v-btn
						v-if="previousChapter"
						:aria-label="chapterButtonLabel( 'previous', previousChapter )"
						class="chapterPagerBtn glassSection"
						density="comfortable"
						:title="chapterButtonLabel( 'previous', previousChapter )"
						:to="previousChapter.to"
						variant="outlined"
					>
						&larr;
					</v-btn>
				</div>
				<div class="chapterPagerSlot chapterPagerSlot--end">
					<v-btn
						v-if="nextChapter"
						:aria-label="chapterButtonLabel( 'next', nextChapter )"
						class="chapterPagerBtn glassSection"
						density="comfortable"
						:title="chapterButtonLabel( 'next', nextChapter )"
						:to="nextChapter.to"
						variant="outlined"
					>
						&rarr;
					</v-btn>
				</div>
			</nav>
			<section id="forum" ref="forumSection" class="card glassSection">
				<ForumThreadPocketBase
					v-if="showForum"
					:forum-key="shortText"
				/>
				<div v-else>
					<div class="text-h6">{{ t( "forumThread.title" ) }}</div>
					<div class="text-caption text-medium-emphasis">
						{{ t( "forumThread.thread" ) }}: <code>{{ shortText }}</code>
					</div>
				</div>
			</section>

			<footer class="foot">
				<slot name="footer" />
				<div v-if="showCorrectedCredit" class="correctedCredit">
					{{ t( "app.correctedCredit", { name: correctedName } ) }}
				</div>
				<div class="legalRow">
					<span class="legalNotice">{{ t( "app.aiAssistanceNotice" ) }}</span>
					<span class="legalSep">·</span>
					<a class="legalLink" href="https://github.com/soekdd/eddie_does_the_maths">{{ t( "app.github" ) }}</a>
					<span class="legalSep">·</span>
					<button
						class="legalLink"
						type="button"
						@click="showReportErrorDialog = true"
					>
						{{ t( "app.reportError" ) }}
					</button>
					<span class="legalSep">·</span>
					<button
						class="legalLink"
						type="button"
						@click="showImpressumDialog = true"
					>
						{{ t( "app.impressum" ) }}
					</button>
					<button
						:aria-disabled="matomoOptedOut"
						aria-label=""
						class="legalSep trackingOptOut"
						type="button"
						@click="disableTracking"
					>·</button>
					<button
						class="legalLink"
						type="button"
						@click="showPrivacyDialog = true"
					>
						{{ t( "app.privacyPolicy" ) }}
					</button>
					<span v-if="buildDateText" class="legalSep">·</span>
					<time
						v-if="buildDateText"
						class="legalBuild"
						:datetime="buildDateRaw"
					>
						{{ t( "app.build" ) }}: {{ buildDateText }}
					</time>
				</div>
			</footer>
		</v-container>
	</v-main>

	<Glossary v-if="hasMounted" :root="frame" />

	<v-dialog
		v-if="hasMounted"
		v-model="showReportErrorDialog"
		content-class="legalDialogContent"
		max-width="900"
		scrollable
	>
		<v-card>
			<v-card-title class="text-h6">{{ t( "app.reportError" ) }}</v-card-title>
			<v-card-text class="legalContent" v-html="reportErrorHTML" />
			<v-card-actions>
				<v-spacer />
				<v-btn variant="text" @click="showReportErrorDialog = false">
					{{ t( "app.close" ) }}
				</v-btn>
			</v-card-actions>
		</v-card>
	</v-dialog>

	<v-dialog
		v-if="hasMounted"
		v-model="showImpressumDialog"
		content-class="legalDialogContent"
		max-width="900"
		scrollable
	>
		<v-card>
			<v-card-title class="text-h6">{{ t( "app.impressum" ) }}</v-card-title>
			<v-card-text class="legalContent" v-html="impressumHtml" />
			<v-card-actions>
				<v-spacer />
				<v-btn variant="text" @click="showImpressumDialog = false">
					{{ t( "app.close" ) }}
				</v-btn>
			</v-card-actions>
		</v-card>
	</v-dialog>

	<v-dialog
		v-if="hasMounted"
		v-model="showPrivacyDialog"
		content-class="legalDialogContent"
		max-width="900"
		scrollable
	>
		<v-card>
			<v-card-title class="text-h6">{{ t( "app.privacyPolicy" ) }}</v-card-title>
			<v-card-text class="legalContent" v-html="privacyPolicyHtml" />
			<v-card-actions>
				<v-spacer />
				<v-btn variant="text" @click="showPrivacyDialog = false">
					{{ t( "app.close" ) }}
				</v-btn>
			</v-card-actions>
		</v-card>
	</v-dialog>
</div>
</template>
<script setup>
import {
	computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, useSlots, watch
} from "vue";
import { useRoute, useRouter } from "vue-router";
import {
	mdiDownload, mdiHexagonSlice2, mdiHexagonSlice4, mdiHexagonSlice6
} from "@mdi/js";
import { useI18n } from "@/utils/i18n.mjs";
import {
	contentRoutes, localizePath, resolveLocaleFromPath, resolveRouteMetaTitle, stripLocalePrefix
} from "@/route-meta.js";
import favicon from "../images/favicon.webp";
import { thumbnailByOriginal } from "virtual:eddie-image-thumbnails";
import EinsteinHatFill from "./EinsteinHatFill.vue";
import Glossary from "./Glossary.vue";
import MarkdownDownload from "./MarkdownDownload.vue";
import Page from "./Page.vue";

const ForumThreadPocketBase = defineAsyncComponent( () => import( "./ForumThreadPocketBase.vue" ) );

const disclaimerModules = import.meta.glob( "../utils/disclaimer/*_{de,en}.html", {
	eager:  true,
	import: "default",
	query:  "?raw"
} );

const props = defineProps( {
	title:      { type: String, default: "" },
	nomd:       { type: Boolean, default: false },
	vueDate:    { type: Number || String, default: null },
	subChapter: {
		type:    Object,
		default: () => ( {} )
	}
} );

const {
	t, locale, availableLocales
} = useI18n( "components.lang" );
const slots = useSlots();
const route = useRoute();
const router = useRouter();
const frame = ref( null );
const hasMounted = ref( false );
const matomoOptedOut = ref( false );
const homeIcon = thumbnailByOriginal[ favicon ] || favicon;

// Use the same time zone during SSG and hydration, regardless of the reader's OS.
const fileDate = computed( () => new Date( props.vueDate )
	.toLocaleString( locale.value, { timeZone: "Europe/Berlin" } ) );
const errorMessage = computed( () => {
	if ( route.meta?.error === true ) {
		return t( "app.knownError" );
	}

	if ( typeof route.meta?.error === "string" ) {
		return route.meta.error.trim();
	}

	return "";
} );

const warningMessage = computed( () => {
	if ( route.meta?.warning === true ) {
		return t( "app.uncheckedWarning" );
	}

	if ( typeof route.meta?.warning === "string" ) {
		return route.meta.warning.trim();
	}

	return "";
} );

function normalizeMetaPersonName( value ) {
	if ( typeof value !== "string" ) {
		return "";
	}

	return value.trim();
}

function normalizeBookIndex( value ) {
	const normalized = Number( value );
	return Number.isFinite( normalized ) ? normalized : null;
}

function normalizeChapterPath( pathValue ) {
	const normalizedPath = String( pathValue || "/" ).trim() || "/";
	return normalizedPath === "/" ? "/" : normalizedPath.endsWith( "/" ) ?
		normalizedPath.slice( 0, -1 ) : normalizedPath;
}

function compareChapterEntries( a,
	b ) {
	if ( a.order !== null && b.order !== null ) {
		if ( a.order !== b.order ) {
			return a.order - b.order;
		}

		return a.path.localeCompare( b.path, "en" );
	}

	if ( a.order !== null ) {
		return -1;
	}

	if ( b.order !== null ) {
		return 1;
	}

	const byTitle = a.title.localeCompare( b.title, locale.value );
	return byTitle !== 0 ? byTitle : a.path.localeCompare( b.path, "en" );
}

const correctorName = computed( () => normalizeMetaPersonName( route.meta?.corrector ) );
const correctedName = computed( () => normalizeMetaPersonName( route.meta?.corrected ) );
const showCorrectorAlert = computed( () => Boolean( correctorName.value ) );
const showCorrectedCredit = computed( () => Boolean( correctedName.value ) );

const routeIsWip = computed( () => route.meta?.wip === true );
const showError = computed( () => !routeIsWip.value && Boolean( errorMessage.value ) );
const showWarning = computed( () => !routeIsWip.value && Boolean( warningMessage.value ) );
const hasInteractivePart = computed( () => Boolean( slots.interactivePart ) );
const hasBookPart = computed( () => Boolean( slots.bookPart ) );
const hasCalculationPart = computed( () => Boolean( slots.calculationPart ) );
const hasSummaryPart = computed( () => Boolean( slots.summaryPart ) );
const showBookCard = computed( () => hasBookPart.value );
const showPartsCard = computed( () => hasInteractivePart.value || hasCalculationPart.value || hasSummaryPart.value );
const showReportErrorDialog = ref( false );
const showImpressumDialog = ref( false );
const showPrivacyDialog = ref( false );
const forumSection = ref( null );
const showForum = ref( false );
let forumObserver;
const DEFAULT_ROUTE_LANGUAGES = [ "de", "en" ];

function normalizePathForHashLinks( pathValue ) {
	const asString = String( pathValue || "/" ).trim();

	if ( asString === "/" ) {
		return "/";
	}

	return asString.endsWith( "/" ) ? asString : `${asString}/`;
}

const routePathForHashLinks = computed( () => normalizePathForHashLinks( route.path ) );
const supportedLanguages = computed( () =>
	( Array.isArray( route.meta?.languages ) ? route.meta.languages : DEFAULT_ROUTE_LANGUAGES )
		.map( ( value ) => String( value ?? "" ).trim()
			.toLowerCase() )
		.filter( ( value ) => availableLocales.includes( value ) )
		.filter( (
			value, index, values
		) => value && values.indexOf( value ) === index ) );
const currentLanguage = computed( () => String( locale.value || "en" ).trim()
	.toLowerCase() );
const disclaimerLanguage = computed( () => currentLanguage.value === "en" ? "en" : "de" );
const activeLanguages = computed( () =>
	supportedLanguages.value.length > 0 ? supportedLanguages.value : [ currentLanguage.value ] );
const resolvedLanguage = computed( () =>
	activeLanguages.value.includes( currentLanguage.value ) ?
		currentLanguage.value :
		activeLanguages.value[ 0 ] || "en" );
const routeLanguage = computed( () => resolveLocaleFromPath( route.path ) );
const homeLinkTarget = computed( () => ( { path: localizePath( "/", resolvedLanguage.value ) } ) );
const showLanguageSwitch = computed( () => supportedLanguages.value.length > 1 );
const currentLanguageIndex = computed( () => activeLanguages.value.indexOf( resolvedLanguage.value ) );
const nextLanguage = computed( () => {
	if ( activeLanguages.value.length < 2 ) {
		return "";
	}

	const currentIndex = currentLanguageIndex.value;
	const safeIndex = currentIndex >= 0 ? currentIndex : 0;
	const nextIndex = ( safeIndex + 1 ) % activeLanguages.value.length;
	return activeLanguages.value[ nextIndex ] || "";
} );
const currentLanguageLabel = computed( () => resolvedLanguage.value.toUpperCase() );
const routeBasePath = computed( () => stripLocalePrefix( route.path ) );
const routeBaseName = computed( () => String( route.name ?? "" ).split( "__" )[ 0 ] || "" );
const routeBook = computed( () => normalizeBookIndex( route.meta?.book ) );
const showHomeBadge = computed( () => routeBaseName.value !== "ER" );
const bookChapterRoutes = computed( () => {
	if ( routeBook.value === null ) {
		return [];
	}

	return contentRoutes
		.filter( ( entry ) =>
			entry?.meta?.index === true &&
			entry?.meta?.wip !== true &&
			normalizeBookIndex( entry?.meta?.book ) === routeBook.value )
		.map( ( entry ) => ( {
			key:   String( entry.name ?? entry.path ),
			path:  normalizeChapterPath( entry.path ),
			title: resolveRouteMetaTitle( entry, locale.value ).replace( /&shy;/gi, "\u00AD" )
				.trim(),
			order: Number.isFinite( entry?.meta?.order ) ? Number( entry.meta.order ) : null,
			to:    { path: normalizePathForHashLinks( localizePath( entry.path, routeLanguage.value ) ) }
		} ) )
		.sort( compareChapterEntries );
} );
const currentChapterIndex = computed( () => {
	const currentPath = normalizeChapterPath( routeBasePath.value );

	return bookChapterRoutes.value.findIndex( ( entry ) =>
		entry.path === currentPath || entry.key === routeBaseName.value );
} );
const previousChapter = computed( () =>
	currentChapterIndex.value > 0 ? bookChapterRoutes.value[ currentChapterIndex.value - 1 ] : null );
const nextChapter = computed( () =>
	currentChapterIndex.value >= 0 && currentChapterIndex.value < bookChapterRoutes.value.length - 1 ?
		bookChapterRoutes.value[ currentChapterIndex.value + 1 ] :
		null );
const showChapterPager = computed( () => Boolean( previousChapter.value || nextChapter.value ) );

function resolveDisclaimerHtml( name,
	locale ) {
	const localizedPath = `../utils/disclaimer/${name}_${locale}.html`;
	const fallbackPath = `../utils/disclaimer/${name}_en.html`;
	const localized = disclaimerModules[ localizedPath ];

	if ( typeof localized === "string" ) {
		return localized;
	}

	const fallback = disclaimerModules[ fallbackPath ];
	return typeof fallback === "string" ? fallback : "";
}

const reportErrorHTML = computed( () => resolveDisclaimerHtml( "report_errors", disclaimerLanguage.value ) );
const impressumHtml = computed( () => resolveDisclaimerHtml( "impressum", disclaimerLanguage.value ) );
const privacyPolicyHtml = computed( () => resolveDisclaimerHtml( "privacy_policy", disclaimerLanguage.value ) );

const shortText = computed( () => {
	const routeName = typeof route.name === "string" ? route.name : "";
	const normalizedRouteName = routeName.trim().toUpperCase();
	return normalizedRouteName.slice( 0, 2 );
} );
const difficultyValue = computed( () => {
	const asNumber = Number( route.meta?.difficulty );

	if ( !Number.isInteger( asNumber ) || asNumber < 1 || asNumber > 3 ) {
		return null;
	}

	return asNumber;
} );
const difficultyIcon = computed( () => {
	if ( difficultyValue.value === 1 ) {
		return mdiHexagonSlice2;
	}

	if ( difficultyValue.value === 2 ) {
		return mdiHexagonSlice4;
	}

	if ( difficultyValue.value === 3 ) {
		return mdiHexagonSlice6;
	}

	return "";
} );
const difficultyLabel = computed( () => {
	if ( difficultyValue.value === 1 ) {
		return t( "app.difficulty.easy" );
	}

	if ( difficultyValue.value === 2 ) {
		return t( "app.difficulty.medium" );
	}

	if ( difficultyValue.value === 3 ) {
		return t( "app.difficulty.hard" );
	}

	return "";
} );
const titleText = computed( () => props.title.trim() );
const subChapterEntries = computed( () => Object.entries( props.subChapter ?? {} )
	.map( ( [ id, label ] ) => ( {
		id:    String( id ).trim(),
		label: String( label ?? "" ).trim()
	} ) )
	.filter( ( entry ) => entry.id && entry.label ) );
const showFormalTitle = computed( () =>
	Boolean( shortText.value || titleText.value || subChapterEntries.value.length ) );
const descriptionMarkdownFileName = computed( () => {
	const parts = [ shortText.value, titleText.value ]
		.map( ( value ) => String( value ?? "" ).trim() )
		.filter( Boolean );

	if ( !parts.length ) {
		return t( "app.markdownFallback" );
	}

	return parts.join( "-" );
} );
const buildDateRaw = String( import.meta.env.VITE_BUILD_DATE ?? "" ).trim();
const appBasePath = normalizeBasePath( import.meta.env.BASE_URL || "/" );

function pad2( value ) {
	return String( value ).padStart( 2, "0" );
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

function routePdfSlug( routePath ) {
	const segments = stripLocalePrefix( routePath )
		.split( "/" )
		.filter( Boolean );

	return segments.length > 0 ? segments[ 0 ] : "index";
}

function routePdfFileName( routePath,
	localeValue ) {
	return `${routePdfSlug( routePath )}_${localeValue}.pdf`;
}

function downloadPDF() {
	if ( typeof window === "undefined" ) {
		return;
	}

	const pdfPath = `${appBasePath}pdf/${encodeURIComponent( routePdfFileName( route.path, locale.value ) )}`;
	const opened = window.open(
		pdfPath, "_blank", "noopener,noreferrer"
	);

	if ( opened ) {
		opened.opener = null;
	}
}

let languageNavigationTarget = "";

async function replaceLanguageInUrl( nextLanguage ) {
	const normalizedLanguage = String( nextLanguage ?? "" ).trim()
		.toLowerCase();

	if ( !normalizedLanguage || routeLanguage.value === normalizedLanguage ||
		languageNavigationTarget === normalizedLanguage ) {
		return;
	}

	languageNavigationTarget = normalizedLanguage;

	try {
		await router.replace( {
			path: localizePath( routeBasePath.value, normalizedLanguage ),
			hash: route.hash
		} );
	} finally {
		if ( languageNavigationTarget === normalizedLanguage ) {
			languageNavigationTarget = "";
		}
	}
}

function toggleLanguage() {
	if ( !nextLanguage.value ) {
		return;
	}

	void replaceLanguageInUrl( nextLanguage.value );
}

function formatUtcBuildDate( date ) {
	const day = pad2( date.getUTCDate() );
	const month = pad2( date.getUTCMonth() + 1 );
	const year = date.getUTCFullYear();
	const hours = pad2( date.getUTCHours() );
	const minutes = pad2( date.getUTCMinutes() );
	return `${day}.${month}.${year}, ${hours}:${minutes} GMT`;
}

const buildDateText = computed( () => {
	if ( !buildDateRaw ) {
		return "";
	}

	const parsedDate = new Date( buildDateRaw );

	if ( Number.isNaN( parsedDate.getTime() ) ) {
		return buildDateRaw;
	}

	return formatUtcBuildDate( parsedDate );
} );

function getHashId( hash ) {
	if ( typeof hash !== "string" || !hash.startsWith( "#" ) ) {
		return "";
	}

	const raw = hash.slice( 1 );

	if ( !raw ) {
		return "";
	}

	try {
		return decodeURIComponent( raw );
	} catch {
		return raw;
	}
}

function scrollToHashId( hash, behavior = "smooth" ) {
	if ( typeof window === "undefined" || typeof document === "undefined" ) {
		return false;
	}

	const targetId = getHashId( hash );

	if ( !targetId ) {
		return false;
	}

	const target = document.getElementById( targetId );

	if ( !target ) {
		return false;
	}

	target.scrollIntoView( {
		block:  "start",
		inline: "nearest",
		behavior
	} );
	return true;
}

function handleHashLinkClick( hash ) {
	if ( hash === route.hash ) {
		scrollToHashId( hash, "smooth" );
	}
}

function chapterButtonLabel( direction,
	chapter ) {
	const baseLabel = direction === "previous" ? t( "app.previousChapter" ) : t( "app.nextChapter" );
	const chapterTitle = String( chapter?.title ?? "" ).trim();
	return chapterTitle ? `${baseLabel}: ${chapterTitle}` : baseLabel;
}

function activateForum() {
	showForum.value = true;
	forumObserver?.disconnect();
}

watch(
	() => route.hash,
	async( hash ) => {
		if ( !hasMounted.value || !hash ) {
			return;
		}

		if ( hash === "#forum" ) {
			activateForum();
		}

		await nextTick();
		scrollToHashId( hash, "smooth" );
	},
	{ flush: "post" }
);

function disableTracking() {
	window.disableMatomoTracking();
	matomoOptedOut.value = window.matomoOptedOut;
}

onMounted( () => {
	hasMounted.value = true;
	matomoOptedOut.value = window.matomoOptedOut;

	if ( route.hash === "#forum" || typeof IntersectionObserver === "undefined" ) {
		activateForum();
	} else {
		forumObserver = new IntersectionObserver( ( entries ) => {
			if ( entries.some( ( entry ) => entry.isIntersecting ) ) {
				activateForum();
			}
		}, { rootMargin: "320px 0px" } );
		forumObserver.observe( forumSection.value );
	}

	if ( route.hash ) {
		nextTick( () => {
			scrollToHashId( route.hash, "auto" );
		} );
		return;
	}

	window.scrollTo( {
		top:      0,
		left:     0,
		behavior: "auto"
	} );
} );

onBeforeUnmount( () => forumObserver?.disconnect() );
</script>
<style scoped>
.lang-switch {
	position: absolute;
	top: 8px;
	right: 0;
	display: flex;
	align-items: center;
}

.lang-btn {
	/*border: 1px solid rgba(var(--v-theme-on-surface), 0.18);*/
	background: transparent;
	color: #fff;
	text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
	box-shadow: 0 1px 2px rgba(15, 23, 42, 0.18);
	border-radius: 999px;
	padding: 2px;
	min-width: 2.6rem;
	font: inherit;
	font-size: 0.78rem;
	font-weight: 700;
	text-align: center;
	letter-spacing: 0.06em;
	cursor: pointer;
	position: relative;
	isolation: isolate;
	overflow: hidden;
	transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.lang-btn::before {
	content: "";
	position: absolute;
	inset: 0;
	border-radius: inherit;
	background-position: center;
	background-repeat: no-repeat;
	background-size: cover;
	opacity: 0.5;
	z-index: -1;
}

.lang-btn:hover {
	border-color: rgba(var(--v-theme-primary), 0.38);
	box-shadow: 0 4px 12px rgba(15, 23, 42, 0.18);
	transform: translateY( -1px );
}

.lang-btn--de {
	--lang-flag:
		linear-gradient(180deg, #111 0 33.333%, #d00 33.333% 66.666%, #ffce00 66.666% 100%);
}

.lang-btn--fi {
	--lang-flag:
		linear-gradient(
			90deg,
			#fff0 0 24%,
			#003580 24% 38%,
			#fff0 38% 100%
		),
		linear-gradient(
			180deg,
			#fff 0 38%,
			#003580 38% 62%,
			#fff 62% 100%
		);
}

.lang-btn--sv {
	--lang-flag:
		linear-gradient(
			90deg,
			#006aa700 0 28%,
			#fecc00 28% 40%,
			#006aa700 40% 100%
		),
		linear-gradient(
			180deg,
			#006aa7 0 42%,
			#fecc00 42% 58%,
			#006aa7 58% 100%
		);
}

.lang-btn--en {
	--lang-flag:
		linear-gradient(33deg, transparent 45.8%, #c8102e 45.8%, #c8102e 54.2%, transparent 54.2%),
		linear-gradient(-33deg, transparent 45.8%, #c8102e 45.8%, #c8102e 54.2%, transparent 54.2%),
		linear-gradient(90deg, transparent 0 43%, #c8102e 43% 57%, transparent 57% 100%),
		linear-gradient(180deg, transparent 0 41.3%, #c8102e 41.3% 58.7%, transparent 58.7% 100%),
		linear-gradient(33deg, transparent 43%, #fff 43%, #fff 57%, transparent 57%),
		linear-gradient(-33deg, transparent 43%, #fff 43%, #fff 57%, transparent 57%),
		linear-gradient(90deg, transparent 0 38.6%, #fff 38.6% 61.4%, transparent 61.4% 100%),
		linear-gradient(180deg, transparent 0 36%, #fff 36% 64%, transparent 64% 100%),
		linear-gradient(180deg, #012169 0 100%);
}

.lang-btn--de::before,
.lang-btn--fi::before,
.lang-btn--sv::before,
.lang-btn--en::before {
	background-image: var(--lang-flag);
}

.brand {
	position: relative;
}

.brand, .wrap {
	height: 100%;
}

.frame {
	--app-header-height: 72px;
	padding-top: var(--app-header-height);
}

.topBar {
	position: fixed;
	inset: 0 0 auto;
	z-index: 1004;
	height: var(--app-header-height);
	isolation: isolate;
	overflow: hidden;
}

.topBarBackdrop {
	position: absolute;
	inset: 0;
	z-index: 0;
	pointer-events: none;
	overflow: hidden;
}

.topBarBackdropFill {
	--hat-fill-background: transparent;
	--hat-fill-stroke: var(--theme-hat-fill-backdrop-stroke, rgba(15, 23, 42, 0.18));
	width: 100%;
	height: 100%;
	min-height: 0;
}

.topBarContent {
	position: relative;
	z-index: 1;
}

.mainArea {
	display: flow-root;
	position: relative;
	isolation: isolate;
}

.mainBackdrop {
	position: absolute;
	inset: 0;
	z-index: 0;
	pointer-events: none;
	overflow: hidden;
}

.mainBackdropFill {
	--hat-fill-background: transparent;
	--hat-fill-stroke: var(--theme-hat-fill-backdrop-stroke, rgba(15, 23, 42, 0.18));
	width: 100%;
	height: 100%;
	min-height: 100%;
}

.mainContent {
	position: relative;
	z-index: 1;
}

.glassSection {
	position: relative;
	overflow: hidden;
	background:
		linear-gradient( 180deg, var(--glass-card-top), var(--glass-card-bottom) );
	border-color: var(--glass-card-line);
	backdrop-filter: blur( 8px ) saturate( 145% );
	-webkit-backdrop-filter: blur( 8px ) saturate( 145% );
}

:global(.v-theme--eddieLight) .glassSection {
	--glass-card-top: rgba(255, 255, 255, 0.34);
	--glass-card-bottom: rgba(245, 247, 251, 0.22);
	--glass-card-line: rgba(15, 23, 42, 0.12);
	box-shadow:
		0 18px 34px rgba(15, 23, 42, 0.08),
		inset 0 1px 0 rgba(255, 255, 255, 0.42);
}

:global(.v-theme--eddieDark) .glassSection {
	--glass-card-top: rgba(11, 15, 26, 0.54);
	--glass-card-bottom: rgba(15, 23, 42, 0.38);
	--glass-card-line: rgba(255, 255, 255, 0.1);
	box-shadow:
		0 18px 38px rgba(0, 0, 0, 0.28),
		inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.wipAlert {
  margin-top: 16px;
}

.correctedCredit {
  margin-top: 12px;
  font-size: 0.8rem;
  opacity: 0.82;
  text-align: right;
}

.legalRow {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}

.legalLink {
  border: 0;
  background: transparent;
  padding: 0;
  font: inherit;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.legalSep {
  opacity: 0.6;
}

.trackingOptOut {
  color: inherit;
  font: inherit;
  cursor: default;
}

.trackingOptOut[aria-disabled='true'] {
  color: rgb(var(--v-theme-success));
  opacity: 1;
}

.legalBuild {
  opacity: 0.8;
}

.legalContent {
  max-height: 60vh;
}

.legalContent :deep(h3) {
  margin-top: 1rem;
  margin-bottom: 0.5rem;
}

.legalContent :deep(p),
.legalContent :deep(address),
.legalContent :deep(ul) {
  margin-bottom: 0.75rem;
}

:global(.v-theme--eddieLight .legalDialogContent > .v-card) {
  box-shadow:
    0 18px 42px rgba(15, 23, 42, 0.26),
    0 6px 16px rgba(15, 23, 42, 0.12) !important;
}

:global(.v-theme--eddieDark .legalDialogContent > .v-card) {
  box-shadow:
    0 0 0 1px rgba(var(--v-theme-primary, 125, 211, 252), 0.24),
    0 0 24px rgba(var(--v-theme-primary, 125, 211, 252), 0.42),
    0 0 48px rgba(var(--v-theme-info, 56, 189, 248), 0.28) !important;
}

.homeBadgeLink {
  text-decoration: none;
}

.homeBadgeLink.badge {
  overflow: visible;
  min-width:44px;
}

.homeBadgeIcon {
  display: block;
  width: 32px;
  height: 32px;
  box-sizing: border-box;
  object-fit: contain;
  object-position: center;
  padding: 1.5px;
}

.titleRow {
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.titleTextValue {
  margin-left: 0.25em;
}

.difficultyStars {
  margin-left:0.3em;
  cursor: help;
  color: rgb(var(--v-theme-warning));
  letter-spacing: 0.08em;
  user-select: none;
  line-height: 1;
}

.difficultyStars.is-wip {
  opacity: 0.5;
}

.descriptionPartHeader {
	display: flex;
	justify-content: flex-end;
	margin-bottom: 8px;
}

.chapterPager {
	display: flex;
	align-items: center;
	gap: 12px;
	margin: 24px 0 16px;
}

.chapterPager--beforeBook {
	margin: 8px 0 12px;
}

.chapterPagerSlot {
	flex: 1 1 50%;
	display: flex;
}

.chapterPagerSlot--end {
	justify-content: flex-end;
}

.chapterPagerBtn {
	min-width: 3.25rem;
	font-weight: 700;
	letter-spacing: 0.08em;
}

#forum {
	scroll-margin-top: 96px;
}

@media (max-width: 860px) {
	.frame {
		--app-header-height: 122px;
	}

	.wipAlert.v-alert--density-comfortable {
		padding-block: 8px;
	}

	.lang-btn {
		background-position: center;
		background-repeat: no-repeat;
		background-size: cover;
	}

	.titleTextValue {
		display: block;
		margin-left: 0;
	}

	#forum {
		scroll-margin-top: 132px;
	}

	/* Avoid blur/compositing artifacts when scrolling on mobile. */
	.glassSection {
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
	}
}

@media print {
	.frame {
		padding-top: 0;
	}

	.topBar {
		position: relative;
	}

	.descriptionPartHeader {
		display: none;
	}
}
</style>
