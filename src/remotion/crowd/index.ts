/** 2D crowds (A1, §1.7.6): pools, faceless cards, the planner and the layer. Surfaces and the nav graph live in stage/. */
export { CrowdLayer, crowdPlans, styleOf, FAR_PX, type CrowdLayerProps } from "./CrowdLayer";
export { planCrowd, crowdAt, readCrowds, readShotSurfaces, crowdCost, MAX_MEMBERS, type CrowdPlan, type CrowdCtx, type Member, type MemberNow, type SupportItem, type ContactLike } from "./plan";
export { CardArt, SilhouetteArt, VehicleArt, skeleton, POSES, FRAMES, VEHICLES, type Pose, type StyleKey, type Vehicle } from "./cards";
export { POOLS, POOL_IDS, BODY, BODY_TYPES, SEATED_POOLS, poolPick, type Pool, type PoolId, type BodyType, type Outfit } from "./pools";
export { SupportArt, SurfaceLayer } from "./supports";
