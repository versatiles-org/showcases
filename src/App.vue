<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import data from 'virtual:showcases';

const searchQuery = ref('');
const selectedCountry = ref<string | null>(null);
const selectedTags = ref<Set<string>>(new Set());

const tagGroup = ref<HTMLElement | null>(null);

/** How many rows the pills currently occupy, counted by their distinct top offsets. */
function rowCount(el: HTMLElement): number {
	const tops = new Set<number>();
	el.querySelectorAll('.pill').forEach((p) => tops.add(Math.round(p.getBoundingClientRect().top)));
	return tops.size;
}

/**
 * Even out the tag rows by capping the row's width at the narrowest value that still
 * fits the same number of rows — otherwise the last row is left with a few stragglers.
 *
 * This is what `text-wrap: balance` does, and the CSS below asks for it, but Firefox
 * reports support while ignoring it for inline-block content. Doing it here keeps the
 * layout identical in every engine and adapts when tags are added or removed.
 */
function balanceTagRows() {
	const el = tagGroup.value;
	if (!el) return;
	el.style.maxWidth = '';
	const rows = rowCount(el);
	if (rows < 2) return;

	// Binary search the smallest width that does not push a pill onto an extra row.
	let tooNarrow = 0;
	let fits = el.getBoundingClientRect().width;
	while (fits - tooNarrow > 8) {
		const mid = (tooNarrow + fits) / 2;
		el.style.maxWidth = `${mid}px`;
		if (rowCount(el) > rows) tooNarrow = mid;
		else fits = mid;
	}
	el.style.maxWidth = `${fits}px`;
}

let frame = 0;
function scheduleBalance() {
	cancelAnimationFrame(frame);
	frame = requestAnimationFrame(balanceTagRows);
}

let resizeObserver: ResizeObserver | undefined;

onMounted(() => {
	balanceTagRows();
	// Web fonts land after first paint and change every pill's width.
	void document.fonts?.ready.then(balanceTagRows);
	// Observe the parent, not the row itself: capping the row's own width would
	// retrigger the observer and loop.
	const parent = tagGroup.value?.parentElement;
	if (parent) {
		resizeObserver = new ResizeObserver(scheduleBalance);
		resizeObserver.observe(parent);
	}
});

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
	cancelAnimationFrame(frame);
});

function toggleTag(tag: string) {
	const next = new Set(selectedTags.value);
	if (next.has(tag)) next.delete(tag);
	else next.add(tag);
	selectedTags.value = next;
}

function clearFilters() {
	searchQuery.value = '';
	selectedCountry.value = null;
	selectedTags.value = new Set();
}

const hasFilters = computed(
	() => searchQuery.value !== '' || selectedCountry.value !== null || selectedTags.value.size > 0,
);

const filtered = computed(() => {
	const q = searchQuery.value.toLowerCase().trim();
	return data.showcases.filter((s) => {
		if (q) {
			const haystack = [s.title, s.description, s.source, s.url, ...s.tags]
				.join(' ')
				.toLowerCase();
			if (!haystack.includes(q)) return false;
		}
		if (selectedCountry.value && s.country !== selectedCountry.value) return false;
		if (selectedTags.value.size > 0 && !s.tags.some((t) => selectedTags.value.has(t)))
			return false;
		return true;
	});
});

function formatTag(tag: string) {
	return tag.replace(/-/g, ' ');
}

function domain(url: string) {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return url;
	}
}
</script>

<template>
	<div class="showcases">
		<h1>Showcases</h1>
		<p class="intro">Here is a collection of projects and applications using VersaTiles:</p>

		<div class="filters-bar">
			<input
				v-model="searchQuery"
				type="text"
				class="search-input"
				placeholder="Search showcases…"
			/>
			<select v-if="data.countries.length > 1" v-model="selectedCountry" class="filter-select">
				<option :value="null">All countries</option>
				<option v-for="c in data.countries" :key="c" :value="c">{{ c }}</option>
			</select>
			<button v-if="hasFilters" class="clear-btn" @click="clearFilters">Clear filters</button>
		</div>
		<div ref="tagGroup" class="filter-group">
			<span class="filter-label">Tags</span>
			<button
				v-for="tag in data.tags"
				:key="tag"
				:class="['pill', { active: selectedTags.has(tag) }]"
				@click="toggleTag(tag)"
			>
				{{ formatTag(tag) }}
			</button>
		</div>

		<p class="result-count">
			{{ filtered.length }} showcase{{ filtered.length !== 1 ? 's' : '' }}
		</p>

		<div class="card-grid">
			<a
				v-for="item in filtered"
				:key="item.url"
				:href="item.url"
				target="_blank"
				rel="noopener noreferrer"
				class="card"
			>
				<div v-if="item.image" class="card-thumb">
					<img :src="item.image" :alt="item.title" loading="lazy" />
				</div>
				<div v-else class="card-thumb placeholder">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<path
							d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
						/>
					</svg>
				</div>
				<div class="card-body">
					<div class="card-title">{{ item.title }}</div>
					<div class="card-meta">
						<span class="card-source">{{ item.source }}</span>
					</div>
					<div class="card-desc">{{ item.description }}</div>
					<div class="card-tags">
						<span v-for="tag in item.tags" :key="tag" class="card-tag">{{
							formatTag(tag)
						}}</span>
					</div>
					<div class="card-url">{{ domain(item.url) }}</div>
				</div>
			</a>
		</div>
	</div>
</template>

<style scoped>
.showcases h1 {
	margin: 3rem auto 0.75rem;
}

/* The site styles every `main p` justified, which suits neither of these short lines. */
.intro {
	text-align: center;
	margin-bottom: 2rem;
}

/* Filters */
.filters-bar {
	display: flex;
	gap: 8px;
	align-items: center;
	flex-wrap: wrap;
	margin-bottom: 8px;
}

/* Block rather than flex so the browser can even out the rows: `text-wrap: balance`
   works on line boxes, and flex items don't produce any. Spacing therefore comes from
   margins on the pills, and the negative margins below let the trailing ones hang the
   way flex `gap` did — without that, a row loses 6px of usable width and drops a pill. */
.filter-group {
	display: block;
	text-wrap: balance;
	margin-right: -6px;
	margin-bottom: -6px;
}

.filter-label {
	font-size: 13px;
	font-weight: 600;
	color: var(--text-2);
	margin-right: 8px;
}

.pill {
	display: inline-block;
	margin: 0 6px 6px 0;
	padding: 4px 12px;
	border-radius: 16px;
	font-size: 13px;
	font-weight: 500;
	border: 1px solid var(--divider);
	background: var(--bg-soft);
	color: var(--text-2);
	font-family: inherit;
	cursor: pointer;
	transition: all 0.2s;
	line-height: 1.4;
}

.pill:hover {
	border-color: var(--accent);
	color: var(--accent-text);
}

.pill.active {
	background: var(--accent);
	color: var(--on-accent);
	border-color: var(--accent);
}

.search-input {
	padding: 4px 12px;
	border-radius: 16px;
	font-size: 13px;
	border: 1px solid var(--divider);
	background: var(--bg-soft);
	color: var(--text-1);
	font-family: inherit;
	outline: none;
	line-height: 1.4;
	flex: 1;
	min-width: 150px;
}

.search-input::placeholder {
	color: var(--text-3);
}

.search-input:focus {
	border-color: var(--accent);
}

/* Without `appearance: none` every browser draws its own arrow, height and corners (Safari
   ignores the radius and padding). The arrow is ours instead; its stroke repeats --text-2,
   because custom properties don't reach into a data URI. */
.filter-select {
	appearance: none;
	padding: 4px 32px 4px 12px;
	border-radius: 16px;
	font-size: 13px;
	border: 1px solid var(--divider);
	background: var(--bg-soft)
		url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6' fill='none' stroke='%23bbb' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E")
		no-repeat right 12px center / 10px 6px;
	color: var(--text-2);
	font-family: inherit;
	outline: none;
	line-height: 1.4;
	cursor: pointer;
}

.filter-select:focus {
	border-color: var(--accent);
}

.clear-btn {
	font-family: inherit;
	font-size: 13px;
	/* Same line-height as the sibling controls: without it the button inherits the
	   page's 24px and grows the bar, shifting the whole gallery down as it appears. */
	line-height: 1.4;
	color: var(--text-3);
	background: none;
	border: none;
	cursor: pointer;
	text-decoration: underline;
	padding: 4px 0;
}

.clear-btn:hover {
	color: var(--text-1);
}

.result-count {
	font-size: 14px;
	color: var(--text-2);
	text-align: left;
	margin: 16px 0;
}

/* Card grid */
/* --columns and the two custom properties below it come from the page-width rule in
   the unscoped block at the end of this file, which caps the whole column to match. */
.card-grid {
	display: grid;
	grid-template-columns: repeat(var(--columns), minmax(0, var(--card-width)));
	gap: var(--card-gap);
	justify-content: center;
}

/* Card */
.card {
	display: flex;
	flex-direction: column;
	border-radius: 12px;
	border: 1px solid var(--divider);
	background: var(--bg-soft);
	overflow: hidden;
	text-decoration: none;
	color: inherit;
	transition:
		border-color 0.2s,
		box-shadow 0.2s;
}

.card:hover {
	border-color: var(--accent);
	box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.card-thumb {
	aspect-ratio: 16 / 9;
	overflow: hidden;
	background: var(--bg-alt);
}

.card-thumb img {
	width: 100%;
	height: 100%;
	object-fit: cover;
}

.card-thumb.placeholder {
	display: flex;
	align-items: center;
	justify-content: center;
	color: var(--text-3);
}

.card-thumb.placeholder svg {
	width: 40px;
	height: 40px;
}

.card-body {
	padding: 14px 16px;
	display: flex;
	flex-direction: column;
	gap: 4px;
	flex: 1;
}

.card-title {
	font-size: 15px;
	font-weight: 600;
	color: var(--text-1);
	line-height: 1.4;
}

.card-meta {
	display: flex;
	align-items: center;
	gap: 8px;
}

.card-source {
	font-size: 13px;
	font-weight: 500;
	color: var(--accent-text);
}

.card-desc {
	font-size: 13px;
	color: var(--text-2);
	line-height: 1.5;
	flex: 1;
}

.card-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-top: 4px;
}

.card-tag {
	font-size: 11px;
	padding: 2px 8px;
	border-radius: 10px;
	background: var(--bg-tag);
	color: var(--text-2);
}

.card-url {
	font-size: 12px;
	color: var(--text-2);
	margin-top: 4px;
}
</style>

<style>
/**
 * The site's stylesheet limits `main` to a prose width. The gallery is wider, but not
 * unbounded: the card grid stops growing at a whole number of 400px columns, so the page
 * column stops there too. That keeps the heading, the search bar, the tag rows and the
 * cards on one left and right edge.
 *
 * The column count is the single knob — the grid reads it back as --columns.
 */
main.gallery {
	--card-width: 400px;
	--card-gap: 16px;
	--columns: 1;

	/* The site has a fixed dark theme. */
	--accent: #9d35ff;
	--accent-text: #c08bff; /* --accent is too dark for small text on these backgrounds */
	--on-accent: #fff;
	--text-1: #fff;
	--text-2: #bbb;
	--text-3: #999;
	--divider: #444;
	--bg-soft: #24242a;
	--bg-alt: #1b1b1f;
	--bg-tag: #34343c;

	width: min(
		calc(var(--columns) * var(--card-width) + (var(--columns) - 1) * var(--card-gap)),
		90%
	);
}

@media (min-width: 640px) {
	main.gallery {
		--columns: 2;
	}
}

@media (min-width: 960px) {
	main.gallery {
		--columns: 3;
	}
}
</style>
