import type { StageModel } from '../data/schemas/event-config.ts'
import type { ModelParams } from '../data/schemas/model.ts'

/**
 * Model versions per stage. A stage runs on one version (its `model.version`, else the latest
 * params) and may score older versions next to it on the same matches (`model.alongside`).
 * Pure: callers pass every known params file.
 */

export interface StageVersions {
  main: ModelParams
  alongside: ModelParams[]
}

/** The params of one version. Throws when no params file has it. */
export function paramsByVersion(all: readonly ModelParams[], version: string): ModelParams {
  const params = all.find((p) => p.version === version)
  if (!params) {
    const known = all.map((p) => p.version).join(', ')
    throw new Error(`No model params for version ${version} (known: ${known})`)
  }
  return params
}

/** The set name of the default ratings file, data/ratings/current.json. */
export const DEFAULT_RATING_SET = 'default'

/** The rating set a version reads and updates (`ratingSet`, else the default set). */
export function ratingSetOf(params: ModelParams): string {
  return params.ratingSet ?? DEFAULT_RATING_SET
}

/**
 * The versions a stage runs on. `latest` is data/model/params.json, used when the stage names no
 * version. Throws when a version is unknown, listed twice, or runs alongside itself, and when an
 * alongside version in the same rating set rates teams differently (see `assertSharedRatingRules`).
 */
export function stageVersions(
  stage: { id: string; model?: StageModel | undefined },
  latest: ModelParams,
  all: readonly ModelParams[],
): StageVersions {
  const main = stage.model ? paramsByVersion(all, stage.model.version) : latest
  const ids = stage.model?.alongside ?? []
  if (new Set(ids).size !== ids.length) {
    throw new Error(`${stage.id}: an alongside model version is listed twice`)
  }
  if (ids.includes(main.version)) {
    throw new Error(`${stage.id}: version ${main.version} cannot run alongside itself`)
  }
  const alongside = ids.map((id) => paramsByVersion(all, id))
  for (const other of alongside) {
    if (ratingSetOf(other) === ratingSetOf(main)) assertSharedRatingRules(main, other)
  }
  return { main, alongside }
}

/**
 * Checks every known version: versions in the same rating set must rate teams the same way.
 * Throws on the first pair that does not.
 */
export function assertRatingSets(all: readonly ModelParams[]): void {
  const first = new Map<string, ModelParams>()
  for (const params of all) {
    const set = ratingSetOf(params)
    const other = first.get(set)
    if (other) assertSharedRatingRules(other, params)
    else first.set(set, params)
  }
}

/**
 * Every rating set an event uses (each stage's own version and its alongside versions), with one
 * version of each set to update it with (versions in a set share their rating rules). `first`
 * puts that stage's own set first. With `onProblem`, another stage whose `model` is misconfigured
 * is reported and skipped instead of throwing, so it cannot stop results for `first`.
 */
export function eventRatingSets(
  stages: ReadonlyArray<{ id: string; model?: StageModel | undefined }>,
  latest: ModelParams,
  all: readonly ModelParams[],
  first?: string,
  onProblem?: (message: string) => void,
): Map<string, ModelParams> {
  const sets = new Map<string, ModelParams>()
  const ordered = first
    ? [...stages].sort((a, b) => Number(b.id === first) - Number(a.id === first))
    : stages
  for (const stage of ordered) {
    let versions: StageVersions
    try {
      versions = stageVersions(stage, latest, all)
    } catch (error) {
      if (!onProblem || stage.id === first) throw error
      onProblem(`${stage.id}: its rating sets are skipped (${String(error)})`)
      continue
    }
    const { main, alongside } = versions
    for (const params of [main, ...alongside]) {
      const set = ratingSetOf(params)
      if (!sets.has(set)) sets.set(set, params)
    }
  }
  return sets
}

/**
 * Versions in the same rating set share one ratings file, so they must rate teams the same way:
 * same scale, prior, map strength, update rules and rating build. They may differ in how a match is predicted
 * from those ratings (veto, simulation, confidence). A version that rates teams differently needs
 * its own `ratingSet`.
 */
export function assertSharedRatingRules(a: ModelParams, b: ModelParams): void {
  const rules = (p: ModelParams) =>
    JSON.stringify({
      scale: p.scale,
      prior: p.prior,
      maps: p.maps,
      update: p.update,
      ratingBuild: p.ratingBuild,
      ratingStart: p.ratingStart,
    })
  if (rules(a) !== rules(b)) {
    throw new Error(
      `Model ${b.version} cannot share a ratings file with ${a.version}: their rating rules ` +
        'differ (scale, prior, maps, update, ratingBuild or ratingStart); give one of them its own ratingSet',
    )
  }
}
