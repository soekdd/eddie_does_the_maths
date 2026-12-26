<template>
<span class="aniImage">
	<img ref="imageRef"
		:alt
		:fetchpriority
		:height="imageDimensions?.height"
		:loading
		:src="imageSource"
		:width="imageDimensions?.width"
		@load="onImageLoad"
	/>
	<video
		v-if="videoUrl"
		:key="videoUrl"
		ref="videoRef"
		aria-hidden="true"
		:class="{ playing: isPlaying }"
		disablepictureinpicture
		disableremoteplayback
		muted
		playsinline
		preload="auto"
		:src="videoUrl"
		tabindex="-1"
		@ended="onVideoEnded"
		@error="onVideoError"
		@playing="onVideoPlaying"
	/>
</span>
</template>

<script setup>
import {
	computed, nextTick, onBeforeUnmount, onMounted, ref, watch
} from "vue";
import { imageDimensionsByOriginal, thumbnailByOriginal } from "virtual:eddie-image-thumbnails";

const props = defineProps( {
	src:                 { type: String, required: true },
	thumbnail:           { type: Boolean, default: false },
	hasAnimation:        { type: Boolean, default: false },
	alt:                 { type: String, default: "" },
	loading:             { type: String, default: "lazy" },
	fetchpriority:       { type: String, default: "auto" },
	minAnimationDelayMs: { type: Number, default: 3000 }
} );

const images = import.meta.glob( [ "../**/*.webp", "!../images/glossary/**" ], { eager: true, import: "default" } );
const animations = import.meta.glob( "../**/*.mp4", { eager: true, import: "default" } );
const animationByImage = Object.fromEntries( Object.entries( images )
	.map( ( [ path, imageUrl ] ) => [ imageUrl, animations[ path.replace( /\.webp$/, ".mp4" ) ] ] )
	.filter( ( [ , animationUrl ] ) => animationUrl ) );
const imageSource = computed( () => props.thumbnail ? thumbnailByOriginal[ props.src ] || props.src : props.src );
const imageDimensions = computed( () => imageDimensionsByOriginal[ props.src ] );

const mounted = ref( false );
const imageRef = ref( null );
const videoRef = ref( null );
const videoUrl = ref( null );
const isPlaying = ref( false );
let activeRun = null;
let observer = null;
let inViewport = false;

function clearStartTimer( run ) {
	clearTimeout( run.timer );
	run.timer = null;
}

function finishVideo( run = activeRun ) {
	if ( !run || run !== activeRun ) {
		return;
	}

	activeRun = null;
	clearStartTimer( run );
	run.controller.abort();
	videoRef.value?.pause();
	isPlaying.value = false;
	videoUrl.value = null;

	if ( run.url ) {
		URL.revokeObjectURL( run.url );
	}
}

function isCurrentVideo( event, run = activeRun ) {
	return run && run.url && event.currentTarget === videoRef.value &&
		event.currentTarget.getAttribute( "src" ) === run.url;
}

function onVideoPlaying( event ) {
	if ( isCurrentVideo( event ) && activeRun.started ) {
		isPlaying.value = true;
	}
}

function onVideoEnded( event ) {
	if ( isCurrentVideo( event ) ) {
		finishVideo();
	}
}

function onVideoError( event ) {
	if ( isCurrentVideo( event ) ) {
		console.warn( "AniImage: Media error", event.currentTarget.error );
		finishVideo();
	}
}

function startVideo( run = activeRun ) {
	if ( !run || run !== activeRun || run.started ) {
		return;
	}

	clearStartTimer( run );

	if ( !inViewport || document.hidden || !run.imageLoaded ) {
		run.visibleSince = null;
		return;
	}

	run.visibleSince ??= performance.now();
	const remainingDelay = props.minAnimationDelayMs - ( performance.now() - run.visibleSince );

	if ( remainingDelay > 0 ) {
		run.timer = setTimeout( () => startVideo( run ), Math.ceil( remainingDelay ) );
		return;
	}

	const video = videoRef.value;

	if ( !run.url || !video || video.getAttribute( "src" ) !== run.url ) {
		return;
	}

	// The complete file is available. Let play() trigger decoding even if
	// the browser has deferred preload and never fired canplay.
	run.started = true;
	const attempt = ++run.attempt;
	video.muted = true;
	video.play().catch( error => {
		if ( activeRun === run && run.started && run.attempt === attempt ) {
			console.warn( "AniImage: Playback failed", error );
			finishVideo( run );
		}
	} );
}

function onImageLoad() {
	const run = activeRun;
	const image = imageRef.value;

	if ( run && image?.complete && image.naturalWidth > 0 ) {
		run.imageLoaded = true;
		startVideo( run );
	}
}

function onVisibilityChange() {
	const run = activeRun;

	if ( !run ) {
		return;
	}

	// Do not consume the one playback while decoding outside the viewport.
	if ( ( !inViewport || document.hidden ) && run.started && !isPlaying.value ) {
		run.started = false;
		run.attempt++;
		videoRef.value?.pause();
	}

	startVideo( run );
}

watch(
	[ () => props.src, () => props.hasAnimation, imageSource, mounted ], async(
		[ src, hasAnimation, , isMounted ], _, onCleanup
	) => {
		finishVideo();

		const animationUrl = animationByImage[ src ];

		if ( !isMounted || !hasAnimation || !animationUrl ) {
			return;
		}

		const run = {
			controller: new AbortController(),
			url: null,
			timer: null,
			visibleSince: null,
			imageLoaded: false,
			started: false,
			attempt: 0
		};

		activeRun = run;
		onCleanup( () => finishVideo( run ) );

		// Also covers cached images and images loaded before hydration.
		onImageLoad();

		try {
			const response = await fetch( animationUrl, { signal: run.controller.signal } );

			if ( !response.ok ) {
				throw new Error( `HTTP ${response.status}` );
			}

			const blob = await response.blob();

			if ( activeRun !== run || run.controller.signal.aborted ) {
				return;
			}

			run.url = URL.createObjectURL( blob );
			videoUrl.value = run.url;
			await nextTick();
			startVideo( run );
		} catch ( error ) {
			if ( activeRun === run && !run.controller.signal.aborted ) {
				console.warn( "AniImage: Animation download failed", error );
				finishVideo( run );
			}
		}
	}, { flush: "post" }
);

watch( () => props.minAnimationDelayMs, () => startVideo() );

onMounted( () => {
	if ( typeof IntersectionObserver === "function" && imageRef.value ) {
		observer = new IntersectionObserver( ( [ entry ] ) => {
			inViewport = entry.isIntersecting && entry.intersectionRatio > 0;
			onVisibilityChange();
		} );
		observer.observe( imageRef.value );
	} else {
		inViewport = true;
	}

	document.addEventListener( "visibilitychange", onVisibilityChange );
	mounted.value = true;
} );

onBeforeUnmount( () => {
	observer?.disconnect();
	document.removeEventListener( "visibilitychange", onVisibilityChange );
	finishVideo();
} );
</script>

<style scoped>
.aniImage {
	position: relative;
	display: block;
	width: 100%;
}

.aniImage img {
	display: block;
	width: 100%;
	height: auto;
	border-radius: inherit;
}

.aniImage video {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	object-fit: contain;
	border-radius: inherit;
	opacity: 0;
	pointer-events: none;
}

.aniImage video.playing {
	opacity: 1;
}
</style>
