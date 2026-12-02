const maxDimension = 512;
const maxFrameRate = 60;
const maxDepth = 64;
const maxWeight = 20_000;
const maxLayers = 1_000;
const maxShapePoints = 128;

const rootKeys = new Set([
  'v',
  'nm',
  'ddd',
  'w',
  'h',
  'fr',
  'ip',
  'op',
  'layers',
  'assets',
  'markers',
  'meta',
  'tgs',
]);
const assetKeys = new Set(['id', 'layers', 'nm', 'w', 'h']);
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype', 'fonts', 'chars']);
const shapeTypes = new Set([
  'sh',
  'rc',
  'el',
  'sr',
  'gr',
  'tr',
  'fl',
  'st',
  'gf',
  'gs',
  'tm',
  'rd',
  'mm',
  'pb',
  'op',
]);

type JsonObject = Readonly<Record<string, unknown>>;
interface TreeBudget {
  remaining: number;
  readonly weights: WeakMap<JsonObject, number>;
}
interface Composition {
  readonly weight: number;
  readonly references: readonly string[];
}
interface Expansion {
  readonly weight: number;
  readonly depth: number;
}
interface GraphWalk {
  readonly assets: ReadonlyMap<string, Composition>;
  readonly active: Set<string>;
  readonly computed: Map<string, Expansion>;
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function inBounds(value: unknown, max: number): value is number {
  return isFiniteNumber(value) && value > 0 && value <= max;
}

function isPassiveField(key: string, value: unknown): boolean {
  if (forbiddenKeys.has(key)) return false;
  if (key === 'ef') return isArray(value) && value.length === 0;
  return typeof value !== 'string' || (key !== 'x' && key !== 'p' && key !== 'u');
}

function inspectTree(value: unknown, depth: number, budget: TreeBudget): boolean {
  if (depth > maxDepth || budget.remaining < 1) return false;
  const before = budget.remaining;
  budget.remaining -= 1;
  if (isArray(value)) return value.every((item) => inspectTree(item, depth + 1, budget));
  if (isObject(value)) {
    const fields = Object.entries(value);
    if (
      !fields.every(
        ([key, child]) => isPassiveField(key, child) && inspectTree(child, depth + 1, budget),
      )
    )
      return false;
    budget.weights.set(value, before - budget.remaining);
    return true;
  }
  switch (typeof value) {
    case 'string':
      return value.isWellFormed() && !/^\s*(?:[a-z][a-z\d+.-]*:|[/\\]{2})/iu.test(value);
    case 'number':
      return Number.isFinite(value);
    default:
      return value === null || typeof value === 'boolean';
  }
}

function starWeight(points: unknown): number {
  if (!isObject(points)) return Infinity;
  const { a, k } = points;
  return a === 0 && inBounds(k, maxShapePoints) ? Math.ceil(k) * 2 : Infinity;
}

function gradientWeight(gradient: unknown): number {
  if (!isObject(gradient)) return Infinity;
  const { p } = gradient;
  return isInteger(p) && inBounds(p, maxShapePoints) ? 1 : Infinity;
}

function shapeWeight(shape: unknown): number {
  if (!isObject(shape)) return Infinity;
  const { ty, it, pt, g } = shape;
  if (typeof ty !== 'string' || !shapeTypes.has(ty)) return Infinity;
  switch (ty) {
    case 'gr':
      return 1 + shapesWeight(it);
    case 'sr':
      return starWeight(pt);
    case 'gf':
    case 'gs':
      return gradientWeight(g);
    default:
      return 1;
  }
}

function shapesWeight(shapes: unknown): number {
  if (!isArray(shapes)) return Infinity;
  let weight = 0;
  for (const shape of shapes) {
    weight += shapeWeight(shape);
    if (weight > maxWeight) return Infinity;
  }
  return weight;
}

function registerParent(layer: JsonObject, parents: Map<number, number | undefined>): boolean {
  const { ind, parent } = layer;
  if (ind === undefined) return parent === undefined;
  if (!isInteger(ind) || parents.has(ind)) return false;
  if (parent !== undefined && !isInteger(parent)) return false;
  parents.set(ind, parent);
  return true;
}

function checkParents(parents: ReadonlyMap<number, number | undefined>): boolean {
  const resolved = new Set<number>();
  for (const id of parents.keys()) {
    const path = new Set<number>();
    let parent: number | undefined = id;
    while (parent !== undefined && !resolved.has(parent)) {
      if (!parents.has(parent) || path.has(parent)) return false;
      path.add(parent);
      parent = parents.get(parent);
    }
    path.forEach((item) => resolved.add(item));
  }
  return true;
}

function readLayer(
  layer: JsonObject,
  budget: TreeBudget,
): { readonly weight: number; readonly reference?: string } | null {
  const weight = budget.weights.get(layer);
  const { ty, refId, shapes } = layer;
  if (weight === undefined) return null;
  if (ty === 0) return typeof refId === 'string' ? { weight, reference: refId } : null;
  if (refId !== undefined) return null;
  if (ty === 3) return { weight };
  return ty === 4 ? { weight: weight + shapesWeight(shapes) } : null;
}

function readComposition(layers: unknown, budget: TreeBudget): Composition | null {
  if (!isArray(layers) || layers.length > maxLayers) return null;
  const parents = new Map<number, number | undefined>();
  const references: string[] = [];
  let weight = 0;
  for (const value of layers) {
    if (!isObject(value) || !registerParent(value, parents)) return null;
    const layer = readLayer(value, budget);
    if (!layer) return null;
    weight += layer.weight;
    if (weight > maxWeight) return null;
    if (layer.reference !== undefined) references.push(layer.reference);
  }
  return checkParents(parents) ? { weight, references } : null;
}

function readAsset(
  asset: unknown,
  budget: TreeBudget,
): { id: string; composition: Composition } | null {
  if (!isObject(asset) || !Object.keys(asset).every((key) => assetKeys.has(key))) return null;
  const { id, w, h, layers } = asset;
  if (typeof id !== 'string' || forbiddenKeys.has(id)) return null;
  if (w !== undefined && !inBounds(w, maxDimension)) return null;
  if (h !== undefined && !inBounds(h, maxDimension)) return null;
  const composition = readComposition(layers, budget);
  return composition ? { id, composition } : null;
}

function readAssets(value: unknown, budget: TreeBudget): Map<string, Composition> | null {
  const assets = new Map<string, Composition>();
  if (value === undefined) return assets;
  if (!isArray(value)) return null;
  for (const item of value) {
    const asset = readAsset(item, budget);
    if (!asset || assets.has(asset.id)) return null;
    assets.set(asset.id, asset.composition);
  }
  return assets;
}

function expandAsset(id: string, walk: GraphWalk): Expansion | null {
  if (walk.active.has(id) || walk.active.size >= maxDepth) return null;
  const computed = walk.computed.get(id);
  if (computed) return computed;
  const asset = walk.assets.get(id);
  if (!asset) return null;
  walk.active.add(id);
  const expansion = expandComposition(asset, walk);
  walk.active.delete(id);
  if (expansion) walk.computed.set(id, expansion);
  return expansion;
}

function expandComposition(composition: Composition, walk: GraphWalk): Expansion | null {
  let { weight } = composition;
  let depth = 0;
  for (const id of composition.references) {
    const child = expandAsset(id, walk);
    if (!child) return null;
    weight += child.weight;
    depth = Math.max(depth, child.depth + 1);
    if (weight > maxWeight || depth > maxDepth) return null;
  }
  return { weight, depth };
}

function validTiming(animation: JsonObject, maxDurationSeconds: number): boolean {
  const { w, h, fr, ip, op } = animation;
  return (
    inBounds(w, maxDimension) &&
    inBounds(h, maxDimension) &&
    inBounds(fr, maxFrameRate) &&
    isFiniteNumber(ip) &&
    isFiniteNumber(op) &&
    op > ip &&
    (op - ip) / fr <= maxDurationSeconds
  );
}

export function isPassiveStickerAnimation(value: unknown, maxDurationSeconds: number): boolean {
  if (!isObject(value) || !Object.keys(value).every((key) => rootKeys.has(key))) return false;
  if (!validTiming(value, maxDurationSeconds)) return false;
  const budget: TreeBudget = { remaining: maxWeight, weights: new WeakMap() };
  if (!inspectTree(value, 0, budget)) return false;
  const { layers, assets: assetValues } = value;
  const root = readComposition(layers, budget);
  const assets = readAssets(assetValues, budget);
  if (!root || !assets) return false;
  const walk: GraphWalk = { assets, active: new Set(), computed: new Map() };
  if (!expandComposition(root, walk)) return false;
  for (const id of assets.keys()) {
    if (!expandAsset(id, walk)) return false;
  }
  return true;
}
