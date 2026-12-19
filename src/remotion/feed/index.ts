/**
 * Feeds, show-in-show, CCTV grids and comic panels (MASTER item 31, A3). See FeedShot.tsx for the wiring.
 */
export { FeedShot, feedPlanOf, feedPlansOf, feedCtxOf, specsOf } from "./FeedShot";
export { readFeedPlan, readShow, readGrid, readComic, readSplit, readSrc, readInlineShot, gradeFilter, words, FEED_BUDGET, FEED_VIEWS, FEED_KINDS, FEED_SYNCS, SHOW_FORMATS, FEED_SHOT_KEYS, LAYER_STYLES } from "./contract";
export type { FeedPlan, FeedItem, FeedSrc, FeedSync, FeedView, ShowPlan, ShowFormat, GridPlan, GridTile, ComicPlan, ComicPanel, SplitPlan, SplitItem, LowerThird, FeedCtx } from "./contract";
export { InnerView, innerSpecOf, innerTimeline, innerFrame, coverFit, focusOf, firstShotIn, INNER_SLOT, type InnerSpec } from "./inner";
export { pieceScreenRect, findPiece, type Rect } from "./place";
export { ScreenFeed, FRAME_RECT, VIEW_FILTER, feedRect } from "./devices";
export { ShowChrome, StaticNoise, SHOW_LOOK } from "./chrome";
export { CctvGrid, CCTV_FILTER, liveTiles, gridRects, clockText } from "./cctv";
export { ComicPage, SplitPanels, comicLayout, splitRects, revealTimes, bboxOf } from "./comic";
export { showRecipe, type ShowRecipe } from "./show";
